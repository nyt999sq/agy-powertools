param(
  [ValidateSet('Install','Uninstall')][string]$Mode='Install',
  [Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments
)
$ErrorActionPreference='Stop'
$agyCandidates=@()
$agyCommand=Get-Command node -CommandType Application -ErrorAction SilentlyContinue
if($agyCommand){$agyCandidates+=$agyCommand.Source}
$agyAppData=$env:APPDATA
if(-not $agyAppData){$agyAppData=Join-Path $env:USERPROFILE 'AppData\Roaming'}
$agyCandidates+=(Join-Path $agyAppData 'Antigravity/bin/agy-node.cmd')
$agyRuntime=$null
foreach($agyCandidate in $agyCandidates){
  if(-not (Test-Path -LiteralPath $agyCandidate)){continue}
  $agyVersion=& $agyCandidate --version 2>$null
  if($LASTEXITCODE -eq 0 -and "$agyVersion".Trim() -match '^v(\d+)\.(\d+)\.\d+'){
    $agyMajor=[int]$Matches[1]
    $agyMinor=[int]$Matches[2]
    if($agyMajor -gt 22 -or ($agyMajor -eq 22 -and $agyMinor -ge 13)){$agyRuntime=$agyCandidate;break}
  }
}
if(-not $agyRuntime){throw '未找到可用的 Node.js。请安装 Node.js 22.13 或更高版本，或先启动 Antigravity。'}
$agyScript=if($Mode -eq 'Uninstall'){'scripts/uninstall.mjs'}else{'scripts/install.mjs'}
& $agyRuntime (Join-Path $PSScriptRoot $agyScript) @Arguments
exit $LASTEXITCODE
