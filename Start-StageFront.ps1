param(
  [ValidateSet('Web','Backend')][string]$Mode='Web',
  [switch]$EnableLocalTestAccounts,
  [switch]$SkipBuild,
  [ValidateRange(30,900)][int]$TimeoutSeconds=240
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$projectName='stagefront-organized'
$dockerCommand=Get-Command docker -ErrorAction SilentlyContinue
$dockerExe=if($dockerCommand){$dockerCommand.Source}else{$null}
if(!$dockerExe){
  $candidates=@((Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe'),(Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\docker.exe'))
  $dockerExe=$candidates | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1
}
if(!$dockerExe){throw 'Docker Desktop was not found. Install/start Docker Desktop, then run npm run dev again.'}
& $dockerExe info --format '{{.ServerVersion}}' 2>$null | Out-Null
if($LASTEXITCODE -ne 0){throw 'Docker Desktop is installed but its engine is not ready. Start Docker Desktop and wait for Engine running, then retry.'}
$configPath=Join-Path $PSScriptRoot 'backend\.env'
function Read-LocalConfig([string]$Path){
  $values=@{}
  if(Test-Path -LiteralPath $Path){foreach($line in Get-Content -LiteralPath $Path){if($line -match '^\s*([A-Z][A-Z0-9_]*)\s*=(.*)$'){
    $value=$matches[2].Trim()
    if($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))){$value=$value.Substring(1,$value.Length-2)}
    $values[$matches[1]]=$value
  }}}
  return $values
}
function Set-LocalValue([string]$Key,[string]$Value){
  $content=if(Test-Path -LiteralPath $configPath){[IO.File]::ReadAllText($configPath)}else{''}
  $pattern='(?m)^\s*'+[regex]::Escape($Key)+'=.*$';$entry=$Key+'='+$Value
  if([regex]::IsMatch($content,$pattern)){$content=[regex]::Replace($content,$pattern,[Text.RegularExpressions.MatchEvaluator]{param($match) $entry})}
  else{$content=$content.TrimEnd()+[Environment]::NewLine+$entry+[Environment]::NewLine}
  [IO.File]::WriteAllText($configPath,$content,(New-Object Text.UTF8Encoding($false)))
}
function New-LocalSecret([int]$Count){
  $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
  try{$bytes=New-Object byte[] $Count;$rng.GetBytes($bytes);return ([BitConverter]::ToString($bytes)).Replace('-','')}
  finally{$rng.Dispose()}
}
# Stable project identity allows a new extracted folder to reuse existing data.
$postgresId=(& $dockerExe ps -aq --filter "label=com.docker.compose.project=$projectName" --filter 'label=com.docker.compose.service=postgres' | Select-Object -First 1)
$postgresInfo=$null;$persistedPassword=$null
if($postgresId){
  $postgresInfo=(& $dockerExe inspect $postgresId | ConvertFrom-Json)[0]
  $passwordEntry=$postgresInfo.Config.Env | Where-Object {$_ -clike 'POSTGRES_PASSWORD=*'} | Select-Object -First 1
  if($passwordEntry){$persistedPassword=$passwordEntry.Substring('POSTGRES_PASSWORD='.Length)}
  if(!(Test-Path -LiteralPath $configPath)){
    $originalDirectory=$postgresInfo.Config.Labels.'com.docker.compose.project.working_dir'
    if($originalDirectory){
      $originalDirectory=$originalDirectory.Replace('\\','\');$originalConfig=Join-Path $originalDirectory 'backend\.env'
      if(Test-Path -LiteralPath $originalConfig){Copy-Item -LiteralPath $originalConfig -Destination $configPath;Write-Host 'Reused the existing StageFront local configuration from its original folder. Secrets were preserved.'}
    }
  }
}
if(!(Test-Path -LiteralPath $configPath)){
  $existingVolume=& $dockerExe volume ls -q --filter "label=com.docker.compose.project=$projectName" --filter 'label=com.docker.compose.volume=postgres_data'
  if($existingVolume -and !$persistedPassword){throw 'An existing StageFront database volume was found without recoverable configuration. Restore its original backend/.env before starting. Do not delete the volume or generate replacement credentials.'}
  $dbSecret=if($persistedPassword){$persistedPassword}else{New-LocalSecret 24}
  $initial=@(('DB_PASSWORD='+$dbSecret),('JWT_SECRET='+(New-LocalSecret 48)),'DEMO_PASSWORD=','FRONTEND_ORIGIN=http://localhost:3001','RAZORPAY_KEY_ID=','RAZORPAY_KEY_SECRET=','RAZORPAY_WEBHOOK_SECRET=','ALLOW_LIVE_PAYMENTS=false')
  [IO.File]::WriteAllLines($configPath,$initial,(New-Object Text.UTF8Encoding($false)))
  Write-Host 'Created backend/.env for local use. Keep this file with the database and out of Git/ZIP files.'
}
$config=Read-LocalConfig $configPath
if(!$config['DB_PASSWORD'] -or !$config['JWT_SECRET']){throw 'backend/.env must contain DB_PASSWORD and JWT_SECRET. Restore the original file; existing database credentials must not be regenerated.'}
if($postgresInfo){
  if(!$postgresInfo.State.Running){& $dockerExe start $postgresId | Out-Null;if($LASTEXITCODE -ne 0){throw 'The existing StageFront PostgreSQL container could not be started.'}}
  $databaseReady=$false
  for($attempt=0;$attempt -lt 20;$attempt++){
    & $dockerExe exec $postgresId pg_isready -U stagefront 2>$null | Out-Null
    if($LASTEXITCODE -eq 0){$databaseReady=$true;break};Start-Sleep -Seconds 1
  }
  if(!$databaseReady){throw 'The existing StageFront database is not ready. Check its Docker logs before retrying.'}
  function Test-DatabasePassword([string]$Candidate){
    if(!$Candidate){return $false}
    $previousPreference=$ErrorActionPreference;$ErrorActionPreference='Continue'
    try{
      # Loopback is trust-authenticated in the Postgres image. The Docker DNS
      # address exercises actual SCRAM password authentication. Base64 stdin
      # avoids secrets in arguments and PS5 native-command quote rewriting.
      $encoded=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Candidate))
      $encoded | & $dockerExe exec -i $postgresId sh -c 'IFS= read -r encoded; PGPASSWORD=$(printf %s $encoded | tr -d ''\015'' | base64 -d); export PGPASSWORD; psql -h postgres -U stagefront -d postgres -tAc ''SELECT 1''' *> $null
      return $LASTEXITCODE -eq 0
    }finally{$ErrorActionPreference=$previousPreference}
  }
  if(!(Test-DatabasePassword $config['DB_PASSWORD'])){
    $recovered=$null
    if($persistedPassword -and $persistedPassword -cne $config['DB_PASSWORD'] -and (Test-DatabasePassword $persistedPassword)){$recovered=$persistedPassword}
    if(!$recovered){
      $originalDirectory=$postgresInfo.Config.Labels.'com.docker.compose.project.working_dir'
      if($originalDirectory){
        $originalConfig=Join-Path ($originalDirectory.Replace('\\','\')) 'backend\.env'
        $originalValues=Read-LocalConfig $originalConfig
        if($originalValues['DB_PASSWORD'] -and $originalValues['DB_PASSWORD'] -cne $config['DB_PASSWORD'] -and (Test-DatabasePassword $originalValues['DB_PASSWORD'])){$recovered=$originalValues['DB_PASSWORD']}
      }
    }
    if(!$recovered){throw 'The saved DB_PASSWORD does not authenticate against the existing StageFront database. Restore the original backend/.env or have a local database administrator align the role password with that configuration. No password or database data was reset by startup.'}
    Set-LocalValue 'DB_PASSWORD' $recovered;$config=Read-LocalConfig $configPath
    Write-Host 'Reused the verified password for the existing StageFront database. Other local settings and all data were preserved.'
  }
}
if($EnableLocalTestAccounts){Set-LocalValue 'DEMO_PASSWORD' 'StageFront-Test-Only-2026!';$config=Read-LocalConfig $configPath;Write-Host 'Development-only test accounts enabled. Never use this option on a public deployment.'}
# A stale shell environment must not override the verified project config.
foreach($key in $config.Keys){Set-Item -Path ('Env:'+$key) -Value $config[$key]}
$composeArgs=@('compose','--project-name',$projectName,'--env-file',$configPath,'-f',(Join-Path $PSScriptRoot 'compose.yml'))
function Protect-Output([string]$Text){
  foreach($key in @('DB_PASSWORD','JWT_SECRET','DEMO_PASSWORD','RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET')){if($config[$key]){$Text=$Text.Replace($config[$key],'[REDACTED]')}}
  return ($Text -replace '(?im)(password|secret|token)(\s*[=:]\s*)[^\s,;]+','$1$2[REDACTED]')
}
function Show-StartupDiagnostics {
  Write-Host 'StageFront service state:'
  & $dockerExe @composeArgs ps --all --format 'table {{.Service}}\t{{.State}}\t{{.Health}}'
  foreach($service in @('postgres','discovery','user-service','event-service','booking-service','gateway','web')){
    $logs=(& $dockerExe @composeArgs logs --no-color --tail 70 $service 2>&1 | Out-String)
    $important=($logs -split "`r?`n" | Where-Object {$_ -match 'ERROR|FATAL|Caused by:|APPLICATION FAILED|SQL State|Exception:|unhealthy'} | Select-Object -Last 12) -join [Environment]::NewLine
    if($important){Write-Host "[$service]";Write-Host (Protect-Output $important)}
  }
  Write-Host 'No volumes were removed. Correct the reported service error, then rerun the same command.'
}
& $dockerExe @composeArgs config --quiet
if($LASTEXITCODE -ne 0){throw 'StageFront Compose configuration is invalid. Check backend/.env and compose.yml.'}
$upArgs=@('up','-d');if(!$SkipBuild){$upArgs+='--build'}
if($Mode -eq 'Backend'){$upArgs+=@('postgres','redis','discovery','user-service','event-service','booking-service','gateway')}
Write-Host "Starting StageFront ($Mode). The first build can take several minutes..."
& $dockerExe @composeArgs @upArgs
if($LASTEXITCODE -ne 0){Show-StartupDiagnostics;throw 'StageFront did not start. See the service details above.'}
Write-Host 'Checking all services, authentication routing, catalogue and booking availability...'
$deadline=[DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
$baseUrl=if($Mode -eq 'Web'){'http://localhost:3001'}else{'http://localhost:18081'}
$required=@('postgres','redis','discovery','user-service','event-service','booking-service','gateway');if($Mode -eq 'Web'){$required+='web'}
$ready=$false
do{
  $states=@(& $dockerExe @composeArgs ps --all --format '{{.Service}}|{{.State}}|{{.Health}}')
  $failed=@($states | Where-Object {($_ -split '\|')[0] -in $required -and ($_ -split '\|')[1] -in @('exited','dead')})
  if($failed.Count){Show-StartupDiagnostics;throw 'A required StageFront service exited. Startup stopped before reporting a connection.'}
  $healthy=$true
  foreach($service in $required){$line=$states | Where-Object {($_ -split '\|')[0] -eq $service} | Select-Object -First 1;if(!$line -or ($line -split '\|')[2] -ne 'healthy'){$healthy=$false;break}}
  if($healthy){try{
    $catalogue=Invoke-RestMethod -Uri "$baseUrl/api/events" -TimeoutSec 4
    $places=Invoke-RestMethod -Uri "$baseUrl/api/venues" -TimeoutSec 4
    $eventId=if(@($catalogue).Count){@($catalogue)[0].id}else{$null}
    $availability=if($eventId){Invoke-RestMethod -Uri "$baseUrl/api/events/$([Uri]::EscapeDataString([string]$eventId))/availability" -TimeoutSec 4}else{@{emptyCatalogue=$true}}
    $payment=Invoke-RestMethod -Uri "$baseUrl/api/payments/config" -TimeoutSec 4
    # Refresh is public at the gateway, so a missing-cookie 401 proves User
    # Service routing works rather than only proving the gateway rejects JWTs.
    $authStatus=0;try{Invoke-WebRequest -Method Post -Uri "$baseUrl/api/auth/refresh" -ContentType 'application/json' -Body '{}' -UseBasicParsing -TimeoutSec 4 | Out-Null}catch{if($_.Exception.Response){$authStatus=[int]$_.Exception.Response.StatusCode}}
    if($authStatus -eq 401 -and $null -ne $availability -and $null -ne $payment){$ready=$true;break}
  }catch{# Eureka routes can lag healthy services; retry until the deadline.
  }}
  Start-Sleep -Seconds 2
}while([DateTime]::UtcNow -lt $deadline)
if(!$ready){Show-StartupDiagnostics;throw "StageFront was not fully ready after $TimeoutSeconds seconds. No demo fallback was enabled. Correct the service error and retry."}
Write-Host "StageFront backend connected: $baseUrl"
if($Mode -eq 'Web'){Write-Host 'Open http://localhost:3001'}else{Write-Host 'Backend is ready. The development website can now start at http://localhost:5173.'}
if($payment.enabled){Write-Host ("Razorpay "+$payment.mode+" mode is configured. Payment capture is verified by the server before tickets are issued.")}
else{Write-Host 'UPI/card payment submission is disabled until valid Razorpay server-side credentials are configured.'}
Write-Host 'Services stay running when the terminal closes. Use npm run stop to stop this project without deleting its data.'
