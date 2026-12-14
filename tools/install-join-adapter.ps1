param(
  [ValidateSet('Check', 'Install', 'Remove')][string]$Mode = 'Check',
  [Parameter(Mandatory=$true)][string]$FoundryRoot
)
$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'install-adapter.mjs') --mode $Mode.ToLowerInvariant() --foundry-root $FoundryRoot
if ($LASTEXITCODE -ne 0) {throw 'Living Login Screen adapter operation failed.'}
