# Publie la version locale sur GitHub Pages.
# Usage : powershell -ExecutionPolicy Bypass -File .\deploy.ps1 "message du commit"
param([string]$msg = "Mise a jour")
git rev-parse --is-inside-work-tree *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR : ce dossier n'est pas un depot git." -ForegroundColor Red; exit 1 }
git add -A
git commit -m $msg
if ($LASTEXITCODE -ne 0) { Write-Host "Rien a commiter (ou erreur ci-dessus)." -ForegroundColor Yellow; exit 1 }
git push origin main
if ($LASTEXITCODE -ne 0) { Write-Host "ERREUR : le push a echoue." -ForegroundColor Red; exit 1 }
Write-Host "Pousse. GitHub Pages se met a jour en ~1 minute : https://jordanprisma.github.io/rideau-sapin/" -ForegroundColor Green
