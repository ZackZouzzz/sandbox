param([Parameter(Mandatory=$true)][string]$Creator)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$project=Join-Path $root 'cocos/shudao'
$build=Join-Path $project 'build/shudao'
$proc=Start-Process -FilePath $Creator -ArgumentList @('--project',"`"$project`"",'--build',"`"configPath=$project/web-build.json`"") -WindowStyle Hidden -RedirectStandardOutput (Join-Path $project 'creator.log') -RedirectStandardError (Join-Path $project 'stderr.log') -PassThru
$proc.WaitForExit()
if($proc.ExitCode -notin @(0,36) -or !(Test-Path (Join-Path $build 'index.html'))){throw "Creator build failed (exit $($proc.ExitCode)). See creator.log"}
$dest=Join-Path $root 'public/shudao'
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item (Join-Path $build '*') $dest -Recurse -Force


$engine=Join-Path $dest 'cocos-js/cc.js'
node -e "const f=require('fs'),p=process.argv[1];f.writeFileSync(p+'.gz',require('zlib').gzipSync(f.readFileSync(p),{level:9}));" $engine
if($LASTEXITCODE -ne 0){throw 'Engine compression failed'}
