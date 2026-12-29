# Makes dist\OpenLumens.exe with the C# compiler that is part of Windows. Nothing to install.
$root = Split-Path $PSScriptRoot; $out = Join-Path $root 'dist'; New-Item -ItemType Directory -Force $out | Out-Null
$files = Get-ChildItem (Join-Path $root 'app') -File | ForEach-Object { "/resource:$($_.FullName),app/$($_.Name)" }
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:anycpu /optimize+ "/win32icon:$PSScriptRoot\OpenLumens.ico" /reference:System.Windows.Forms.dll "/out:$out\OpenLumens.exe" $files "$PSScriptRoot\OpenLumens.cs"
if ($LASTEXITCODE) { exit $LASTEXITCODE }
Get-Item "$out\OpenLumens.exe" | Select-Object Name, Length
