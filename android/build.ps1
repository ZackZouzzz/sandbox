param(
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME
)
$ErrorActionPreference = 'Stop'
if (!$Sdk -or !$Jdk) { throw 'Provide -Sdk and -Jdk (Android SDK 35 and JDK 17).' }
$tools = Join-Path $Sdk 'build-tools/35.0.0'
$platform = Join-Path $Sdk 'platforms/android-35/android.jar'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$workRoot = Join-Path $PSScriptRoot '.build'
$work = Join-Path $workRoot ([Guid]::NewGuid().ToString('N'))
$assets = Join-Path $work 'assets'
$rhino = Join-Path $PSScriptRoot 'vendor/rhino-1.7.15.jar'
$classes = Join-Path $work 'classes'
$dex = Join-Path $work 'dex'
$output = Join-Path $PSScriptRoot 'release'
$keys = Join-Path $env:LOCALAPPDATA 'SanguoRise/signing'
$keystore = Join-Path $keys 'release.p12'
$protected = Join-Path $keys 'password.dpapi'
$originalJava = $env:JAVA_HOME

function Run([string]$program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program exited with $LASTEXITCODE" }
}
New-Item -ItemType Directory -Force $assets,$classes,$dex,$output,$keys | Out-Null
Push-Location $root
try {
    $env:JAVA_HOME = $Jdk
    if ((Get-FileHash $rhino -Algorithm SHA256).Hash -ne '2427FDCBC149CA0A25CCFBB7C71B01F39AD42708773A47816CD2342861766B63') { throw 'Rhino archive checksum mismatch' }
    Run 'node' @('android/bundle.mjs', (Join-Path $assets 'rules.js'))
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'runtime-polyfills.js') -Destination (Join-Path $assets 'platform.js')
    Run "$Jdk/bin/java.exe" @('-Dfile.encoding=UTF-8','-cp',$rhino,'org.mozilla.javascript.tools.shell.Main','-encoding','UTF-8','-opt','-1','-version','200','-f',"$assets/platform.js",'-f',"$assets/rules.js",'-f',"$PSScriptRoot/test/offline.js")
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'vendor/rhino-notices.txt') -Destination $assets
    Copy-Item -LiteralPath (Join-Path $root 'public/assets/audio') -Destination (Join-Path $assets 'audio') -Recurse
    $regions = New-Item -ItemType Directory -Path (Join-Path $assets 'regions')
    Copy-Item -LiteralPath (Join-Path $root 'public/shudao-art/world-tiles.json') -Destination $regions.FullName
    $res = Join-Path $work 'res'
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'res') -Destination $res -Recurse
    $portraits = New-Item -ItemType Directory -Force -Path (Join-Path $res 'drawable-nodpi')
    Copy-Item -LiteralPath (Join-Path $root 'public/shudao-art/corridor-preview.webp') -Destination (Join-Path $portraits 'regions_corridor_preview.webp')
    $raw = New-Item -ItemType Directory -Force -Path (Join-Path $res 'raw')
    foreach ($clip in Get-ChildItem (Join-Path $root 'public/assets/ultimates') -File) {
        $targetDir = if ($clip.Extension -eq '.mp4') { $raw } elseif ($clip.Extension -eq '.webp') { $portraits } else { continue }
        $filename = 'ultimate_' + $clip.BaseName.Replace('-','_') + $clip.Extension
        Copy-Item -LiteralPath $clip.FullName -Destination (Join-Path $targetDir $filename)
    }
    foreach ($art in Get-ChildItem (Join-Path $root 'public/assets/heroes') -Filter '*.jpg') {
        $name = 'officer_' + $art.BaseName.Replace('-','_') + '.jpg'
        Copy-Item -LiteralPath $art.FullName -Destination (Join-Path $portraits $name)
    }
    Copy-Item -LiteralPath (Join-Path $root 'public/assets/units/engineer.jpg') -Destination (Join-Path $portraits 'units_engineer.jpg')
    foreach ($kind in @('buildings','effects','regions')) {
        $source = if ($kind -eq 'regions') { Join-Path $root 'public/shudao-art' } else { Join-Path $root "public/assets/$kind" }
        $pattern = if ($kind -eq 'regions') { 'region-*.webp' } else { '*.webp' }
        foreach ($art in Get-ChildItem $source -Filter $pattern) {
            $name = $kind + '_' + $art.BaseName.Replace('-','_') + '.webp'
            Copy-Item -LiteralPath $art.FullName -Destination (Join-Path $portraits $name)
        }
    }
    Run "$tools/aapt2.exe" @('compile','--dir',$res,'-o',"$work/resources.zip")
    Run "$tools/aapt2.exe" @('link','-o',"$work/game.apk",'-I',$platform,'--manifest',"$PSScriptRoot/AndroidManifest.xml",'-A',$assets,"$work/resources.zip")
    $sources = @(Get-ChildItem "$PSScriptRoot/src" -Recurse -Filter '*.java' | ForEach-Object FullName)
    Run "$Jdk/bin/javac.exe" (@('-encoding','UTF-8','-source','8','-target','8','-classpath',$rhino,'-bootclasspath',($platform+[IO.Path]::PathSeparator+"$tools/core-lambda-stubs.jar"),'-d',$classes) + $sources)
    Run "$Jdk/bin/jar.exe" @('cf',"$work/game.jar",'-C',$classes,'.')
    Run "$Jdk/bin/java.exe" @('-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--release','--min-api','26','--lib',$platform,'--output',$dex,"$work/game.jar",$rhino)
    Push-Location $work
    try {
        Run "$Jdk/bin/jar.exe" @('xf',$rhino,'org/mozilla/javascript/resources')
    } finally { Pop-Location }
    Run "$Jdk/bin/jar.exe" @('uf',"$work/game.apk",'-C',$dex,'classes.dex','-C',$work,'org/mozilla/javascript/resources')
    Run "$tools/zipalign.exe" @('-f','4',"$work/game.apk","$work/aligned.apk")
    if ((Test-Path $protected) -ne (Test-Path $keystore)) { throw 'Restore the existing release signing pair before building.' }
    if (!(Test-Path $keystore)) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $env:SANGUO_APK_BUILD_SECRET = [Convert]::ToBase64String($bytes)
        $pass = ConvertTo-SecureString $env:SANGUO_APK_BUILD_SECRET -AsPlainText -Force
        ConvertFrom-SecureString $pass | Set-Content -LiteralPath $protected -Encoding ascii
        Run "$Jdk/bin/keytool.exe" @('-genkeypair','-alias','sanguo','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Sanguo Rise','-storetype','PKCS12','-keystore',$keystore,'-storepass:env','SANGUO_APK_BUILD_SECRET','-keypass:env','SANGUO_APK_BUILD_SECRET')
    } else {
        $pass = ConvertTo-SecureString (Get-Content -LiteralPath $protected -Raw).Trim()
        $env:SANGUO_APK_BUILD_SECRET = [Net.NetworkCredential]::new('', $pass).Password
    }
    $apk = Join-Path $work 'sanguo-qishi.apk'
    Run "$Jdk/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'sign','--ks',$keystore,'--ks-key-alias','sanguo','--ks-pass','env:SANGUO_APK_BUILD_SECRET','--v4-signing-enabled','false','--out',$apk,"$work/aligned.apk")
    Run "$Jdk/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'verify','--verbose','--print-certs',$apk)
    Run "$tools/zipalign.exe" @('-c','4',$apk)
    $manifest = [xml](Get-Content -LiteralPath "$PSScriptRoot/AndroidManifest.xml" -Raw -Encoding UTF8)
    $version = $manifest.manifest.GetAttribute('versionName','http://schemas.android.com/apk/res/android')
    $final = Join-Path $output "sanguo-native-$version.apk"
    Copy-Item -LiteralPath $apk -Destination $final -Force
    Get-FileHash -Algorithm SHA256 -LiteralPath $final
} finally {
    $env:SANGUO_APK_BUILD_SECRET = $null
    $env:JAVA_HOME = $originalJava
    Pop-Location
    $stage = (Resolve-Path -LiteralPath $work).Path
    $parent = (Resolve-Path -LiteralPath $workRoot).Path
    if ([IO.Path]::GetDirectoryName($stage) -eq $parent) { Remove-Item -LiteralPath $stage -Recurse -Force }
}

