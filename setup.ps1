# Installs the offline Kokoro voice that the read-aloud mod uses.
# Run once in PowerShell:
#   irm https://raw.githubusercontent.com/RayBhro/read-selection-aloud/main/setup.ps1 | iex
# Puts everything in %USERPROFILE%\.claude\read-aloud (about 155 MB).
$ErrorActionPreference = 'Stop'

$dest = Join-Path $env:USERPROFILE '.claude\read-aloud'
New-Item -ItemType Directory -Force $dest | Out-Null

# kokoro-onnx supports Python 3.10 to 3.13.
$py = $null
# Probing a missing version writes to stderr, which must not stop the script.
$ErrorActionPreference = 'Continue'
foreach ($v in '3.13', '3.12', '3.11', '3.10') {
  try { & py "-$v" -c "import sys" 2>&1 | Out-Null } catch { }
  if ($LASTEXITCODE -eq 0) { $py = $v; break }
}
$ErrorActionPreference = 'Stop'
if (-not $py) { throw 'Python 3.10-3.13 is needed (python.org or the Microsoft Store), with the "py" launcher.' }

Write-Host "Creating a private Python $py environment in $dest ..."
& py "-$py" -m venv (Join-Path $dest 'venv')
& (Join-Path $dest 'venv\Scripts\python.exe') -m pip install --disable-pip-version-check -q kokoro-onnx==0.6.1

$base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0'
foreach ($f in 'kokoro-v1.0.int8.onnx', 'voices-v1.0.bin') {
  $out = Join-Path $dest $f
  if (-not (Test-Path $out)) {
    Write-Host "Downloading $f ..."
    curl.exe -fsSL -o $out "$base/$f"
  }
}

$local = if ($PSScriptRoot) { Join-Path $PSScriptRoot 'kokoro\speak.py' } else { '' }
if ($local -and (Test-Path $local)) {
  Copy-Item $local (Join-Path $dest 'speak.py') -Force
} else {
  curl.exe -fsSL -o (Join-Path $dest 'speak.py') 'https://raw.githubusercontent.com/RayBhro/read-selection-aloud/main/kokoro/speak.py'
}

Write-Host 'Testing the voice ...'
'Read aloud is ready.' | & (Join-Path $dest 'venv\Scripts\python.exe') (Join-Path $dest 'speak.py') af_heart 1.0
Write-Host 'Done.'
