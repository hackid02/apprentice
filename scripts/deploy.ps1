# Deploys one Apprentice package with gnokey. Run it in your own PowerShell
# window: gnokey asks for your key password, which never leaves your machine.
#
#   .\scripts\deploy.ps1 -Network onyx    -Package renderkit
#   .\scripts\deploy.ps1 -Network onyx    -Package apprentice
#   .\scripts\deploy.ps1 -Network mainnet -Package renderkit
#
# Deploy renderkit first and wait until it is live (approved) before
# deploying apprentice, which imports it.
param(
    [Parameter(Mandatory)][ValidateSet("onyx", "mainnet")][string]$Network,
    [Parameter(Mandatory)][ValidateSet("renderkit", "apprentice")][string]$Package,
    [string]$Key = "apprentice"
)
$ErrorActionPreference = "Stop"
$addr = "g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787"
$root = Split-Path -Parent $PSScriptRoot
$gnokey = "$HOME\tools\bin\gnokey.exe"

$net = @{
    onyx    = @{ chain = "onyx-1";    remote = "https://rpc.onyx.testnets.gno.land:443"; gpas = "https://gpas.onyx.testnets.gno.land" }
    mainnet = @{ chain = "gnoland-1"; remote = "https://rpc.gno.land:443";               gpas = "https://gpas.gno.land" }
}[$Network]
$pkg = @{
    renderkit  = @{ dir = "$root\p\renderkit";  path = "gno.land/p/$addr/renderkit/v0" }
    apprentice = @{ dir = "$root\r\apprentice"; path = "gno.land/r/$addr/apprentice/v0" }
}[$Package]

Write-Host "Deploying $($pkg.path) to $Network ($($net.chain))" -ForegroundColor Cyan
& $gnokey maketx addpkg `
    -pkgpath $pkg.path -pkgdir $pkg.dir `
    -gas-fee 1000000ugnot -gas-wanted 80000000 -max-deposit 20000000ugnot `
    -broadcast -chainid $net.chain -remote $net.remote $Key
if ($LASTEXITCODE -ne 0) { throw "deploy failed" }
Write-Host ""
Write-Host "Submitted. It goes live after the package approver checks it:" -ForegroundColor Green
Write-Host "  $($net.gpas)/?path=$($pkg.path)"
