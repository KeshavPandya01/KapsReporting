# Builds the desktop widget and puts a shortcut on the desktop. Run it again after changing the widget.
#   powershell -ExecutionPolicy Bypass -File widget\setup.ps1
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
if (-not (Test-Path "$here\.venv")) { python -m venv "$here\.venv" }
& "$here\.venv\Scripts\python.exe" -m pip install -q --disable-pip-version-check -r "$here\requirements.txt"
if ($LASTEXITCODE) { throw 'Installing the Python parts failed.' }
Push-Location (Split-Path $here); try { npm run -s widget; if ($LASTEXITCODE) { throw 'Building the screen failed.' } } finally { Pop-Location }

$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Kaps Reporting.lnk'))
$link.TargetPath = "$here\.venv\Scripts\pythonw.exe"
$link.Arguments = "`"$here\app.py`" show"
$link.WorkingDirectory = $here
$link.IconLocation = "$here\icon.ico"
$link.Hotkey = 'CTRL+ALT+N'
$link.Description = 'The most important tech news today'
$link.Save()
Write-Output "Done. Shortcut: $($link.FullName), or press Ctrl+Alt+N."
