# Onglet ouvert par l'écoute du QG quand une idée arrive du téléphone.
param([string]$Fichier)
$idees = @(Get-Content $Fichier -Raw -Encoding utf8 | ConvertFrom-Json)
Remove-Item $Fichier -ErrorAction SilentlyContinue
$couleurs = @{ jeu = 'DarkYellow'; projet = 'Cyan'; tache = 'Green' }
$noms = @{ jeu = 'JEU'; projet = 'PROJET'; tache = 'TÂCHE' }

Clear-Host
Write-Host ""
Write-Host ("  ▲ QG · {0} idée(s) reçue(s) du téléphone" -f $idees.Count) -ForegroundColor DarkYellow
Write-Host ""
for ($i = 0; $i -lt $idees.Count; $i++) {
  $x = $idees[$i]
  Write-Host ("  {0}  " -f ($i + 1)) -NoNewline
  Write-Host ("{0,-7}" -f $noms[$x.type]) -ForegroundColor $couleurs[$x.type] -NoNewline
  Write-Host (" {0}" -f $x.titre)
  if ($x.details) { Write-Host ("            {0}" -f $x.details) -ForegroundColor DarkGray }
}
Write-Host ""
Write-Host "  Ajoutée(s) à ton menu du matin." -ForegroundColor DarkGray
Write-Host ""
$invite = if ($idees.Count -gt 1) { '  Numéro = Claude s''y met maintenant · Entrée = fermer' } else { '  1 = Claude s''y met maintenant · Entrée = fermer' }
$choix = Read-Host $invite
if ($choix -match '^\d+$') {
  $n = [int]$choix - 1
  if ($n -ge 0 -and $n -lt $idees.Count) {
    $consigne = ($idees[$n].ligne -split '\|', 2)[1].Trim()
    Set-Location C:\WINDOWS\system32   # dossier habituel : Claude y retrouve sa mémoire
    & "$HOME\.local\bin\claude.exe" $consigne
  }
}
