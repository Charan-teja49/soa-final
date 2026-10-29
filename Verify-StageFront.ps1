param([string]$Maven='mvn.cmd')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
function Assert-Exit([string]$step){if($LASTEXITCODE -ne 0){throw "$step failed. Stop here and fix the reported failure."}}
npm.cmd ci
Assert-Exit 'Dependency installation'
npm.cmd test
Assert-Exit 'Frontend tests'
npm.cmd run build
Assert-Exit 'Frontend build'
docker info --format '{{.ServerVersion}}' | Out-Null
Assert-Exit 'Docker engine check'
& $Maven -B -f backend/pom.xml verify
Assert-Exit 'Backend and real PostgreSQL tests'
Write-Host 'Automated checks passed. Provider checkout/webhooks and device GPS still require separate acceptance tests.'
