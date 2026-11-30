# Publie la version locale sur GitHub Pages.
# Usage : .\deploy.ps1 "message du commit"
param([string]$msg = "Mise à jour")
git add -A
git commit -m $msg
git push origin main
Write-Host "Poussé. GitHub Pages se met à jour en ~1 minute : https://jordanprisma.github.io/rideau-sapin/"
