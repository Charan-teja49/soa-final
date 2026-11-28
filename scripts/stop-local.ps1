$ErrorActionPreference='Stop'
$projectRoot=Split-Path -Parent $PSScriptRoot
$command=Get-Command docker -ErrorAction SilentlyContinue
$dockerExe=if($command){$command.Source}else{Join-Path $env:LOCALAPPDATA 'Programs\DockerDesktop\resources\bin\docker.exe'}
if(!(Test-Path -LiteralPath $dockerExe)){throw 'Docker Desktop was not found.'}
& $dockerExe compose --project-name stagefront-organized --env-file (Join-Path $projectRoot 'backend\.env') -f (Join-Path $projectRoot 'compose.yml') stop
if($LASTEXITCODE -ne 0){throw 'StageFront could not be stopped. Check Docker Desktop.'}
Write-Host 'StageFront stopped. Database data and local configuration were preserved.'
