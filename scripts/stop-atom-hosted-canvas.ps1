param([string]$RuntimeRoot='D:\AtomNativeCanvas-0101')
$root=(Resolve-Path -LiteralPath $RuntimeRoot).Path
$adb=Join-Path $root 'android-sdk\platform-tools\adb.exe'
$serial='emulator-5570';$port=5048
if(!(Get-NetTCPConnection -State Listen -LocalPort 5048 -ErrorAction SilentlyContinue)){Write-Host 'No isolated ADB server is listening.';return}
$name=(& $adb -P $port -s $serial emu avd name 2>$null|Select-Object -First 1)
$qemu=(& $adb -P $port -s $serial shell getprop ro.kernel.qemu 2>$null)
if($name -and $name.Trim() -eq 'AtomStudioCanvas' -and $qemu -and $qemu.Trim() -eq '1'){
 & $adb -P $port -s $serial emu kill
 Start-Sleep -Seconds 3
 & $adb -P $port kill-server
 Write-Host 'Dedicated Atom Canvas emulator and its isolated ADB server stopped. Close the companion terminal as well.'
}else{Write-Host 'No confirmed dedicated Atom Canvas emulator. No device was changed.'}