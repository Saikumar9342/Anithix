param([string]$RuntimeRoot = 'D:\AtomNativeCanvas-0101')
$ErrorActionPreference='Stop'
$node=(Get-Command node.exe -ErrorAction SilentlyContinue).Source
if(!$node){$node=Join-Path $env:ProgramFiles 'nodejs\node.exe'}
if(!(Test-Path -LiteralPath $node)){throw 'Node.js is missing from this Windows installation'}
$root=(Resolve-Path -LiteralPath $RuntimeRoot).Path
$sdk=Join-Path $root 'android-sdk'
$adb=Join-Path $sdk 'platform-tools\adb.exe'
$emulator=Join-Path $sdk 'emulator\emulator.exe'
$apk=Join-Path $root 'atom\build\app\outputs\flutter-apk\app-debug.apk'
$avdName='AtomStudioCanvas';$serial='emulator-5570';$adbPort=5048
$previewPackage='com.finsol.portfolio_mobile.review.canvas'
$expectedSha='7F4DDCB99482777BD20E87D8AC9D8222AF0D4012B155B4CA0A5D92BC60943642'
foreach($path in @($adb,$emulator,$apk,(Join-Path $root 'avd\AtomStudioCanvas.avd\config.ini'))){if(!(Test-Path -LiteralPath $path)){throw "Missing isolated Atom Canvas runtime: $path"}}
if((Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash -ne $expectedSha){throw 'Unexpected preview APK hash; refusing installation'}
$env:ANDROID_HOME=$sdk;$env:ANDROID_SDK_ROOT=$sdk
$env:ANDROID_USER_HOME=Join-Path $root 'android-user-home'
$env:ANDROID_AVD_HOME=Join-Path $root 'avd'
$env:ANDROID_ADB_SERVER_PORT=[string]$adbPort
$env:ADB_SERVER_SOCKET="tcp:127.0.0.1:$adbPort"
function Is-Dedicated {
 $name=(& $adb -P $adbPort -s $serial emu avd name 2>$null|Select-Object -First 1)
 if(!$name -or $name.Trim() -ne $avdName){return $false}
 $qemu=(& $adb -P $adbPort -s $serial shell getprop ro.kernel.qemu 2>$null)
 return $qemu -and $qemu.Trim() -eq '1'
}
# This private ADB server and exact emulator serial are the only endpoints used.
if(Get-NetTCPConnection -State Listen -LocalPort $adbPort -ErrorAction SilentlyContinue){
 if(!(Is-Dedicated)){throw 'Port 5048 is occupied by an unverified endpoint. No changes made.'}
}else{
 & $adb -P $adbPort start-server
 if($LASTEXITCODE -ne 0){throw 'Could not start the isolated ADB server'}
}
$startedHere=$false
try{
 if(!(Is-Dedicated)){
  if(Get-NetTCPConnection -State Listen -LocalPort 5570 -ErrorAction SilentlyContinue){throw 'Emulator console port occupied; refusing to use it'}
  $process=Start-Process -FilePath $emulator -ArgumentList @('-avd',$avdName,'-port','5570','-no-window','-no-audio','-no-boot-anim','-no-snapshot','-memory','1536','-cores','2','-gpu','swiftshader_indirect','-no-metrics') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root 'hosted-emulator.stdout.log') -RedirectStandardError (Join-Path $root 'hosted-emulator.stderr.log') -PassThru
  $startedHere=$true
  Write-Host 'Starting the dedicated free Android emulator. First boot may take up to three minutes.'
 }
 $booted=$false
 for($i=0;$i -lt 80;$i++){
  if(Is-Dedicated){$boot=(& $adb -P $adbPort -s $serial shell getprop sys.boot_completed 2>$null);if($boot -and $boot.Trim() -eq '1'){$booted=$true;break}}
  if($startedHere -and $process.HasExited){throw 'Dedicated emulator exited. Check its local logs.'}
  Start-Sleep -Seconds 3
 }
 if(!$booted -or !(Is-Dedicated)){throw 'Dedicated emulator did not boot'}
 # Guest-only networking is disabled; the synthetic preview APK has no INTERNET.
 & $adb -P $adbPort -s $serial shell svc wifi disable
 & $adb -P $adbPort -s $serial shell svc data disable
 & $adb -P $adbPort -s $serial install -r -t $apk
 if($LASTEXITCODE -ne 0){throw 'Synthetic preview APK installation failed'}
 & $adb -P $adbPort -s $serial shell input keyevent 82
 & $adb -P $adbPort -s $serial shell am start -n "$previewPackage/com.finsol.portfolio_mobile.MainActivity"
 if($LASTEXITCODE -ne 0){throw 'Synthetic Atom app could not launch'}
 # Cold Android startup can display the keyguard or startup overlay.
 # Never weaken the exact package foreground check in the bridge.
 $focused=$false
 for($i=0;$i -lt 40;$i++){
  if(!(Is-Dedicated)){throw 'Dedicated emulator identity lost during app startup'}
  $windows=(& $adb -P $adbPort -s $serial shell dumpsys window 2>$null)
  $current=$windows|Where-Object {$_ -match 'mCurrentFocus='}|Select-Object -First 1
  $activity=$windows|Where-Object {$_ -match 'mFocusedApp='}|Select-Object -First 1
  if($current -like "* $previewPackage/*" -and $activity -like "* $previewPackage/*"){$focused=$true;break}
  Start-Sleep -Seconds 2
 }
 if(!$focused){throw 'Atom did not reach the foreground within 80 seconds; no bridge was started'}
 Write-Host 'The hosted Studio can now connect on this same computer. Keep this terminal open.'
 & $node (Join-Path $PSScriptRoot 'atom-hosted-local-canvas.mjs') --adb $adb --serial $serial --adb-port $adbPort
 if($LASTEXITCODE -ne 0){throw "Local Canvas companion exited with code $LASTEXITCODE"}
}finally{
 if($startedHere -and (Is-Dedicated)){
  & $adb -P $adbPort -s $serial emu kill
  Start-Sleep -Seconds 2
  & $adb -P $adbPort kill-server
 }
}