#!/bin/bash
# Run a separate debug-only probe against the same static course as the unsigned app.
set -euo pipefail
root="$PWD"
v=$(node -p "'Kstat v'+require('./package.json').version")
appID="app.kstat.biostatistics"
work=$(mktemp -d "${TMPDIR:-/tmp}/kstat-ipad.XXXXXXXX")
sim=""
created=no
bounded(){
  local duration=$1
  shift
  if command -v timeout >/dev/null 2>&1;then
    timeout -k 12 "$duration" "$@"
  else
    "$@"
  fi
}
cleanup(){
  if [[ -n "$sim" ]]; then
    bounded 90 xcrun simctl shutdown "$sim" >/dev/null 2>&1 || true
    if [[ "$created" == yes ]];then xcrun simctl delete "$sim" >/dev/null 2>&1 || true;fi
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
shots="${KSTAT_SCREENSHOTS:-$root/.local/simulator}"
mkdir -p "$shots"
shots=$(cd "$shots" && pwd)
if [[ -n "${KSTAT_TEST_SIM:-}" ]];then
  # Only reuse a simulator created for this run. Never test in a personal device.
  test "$(plutil -extract name raw "$HOME/Library/Developer/CoreSimulator/Devices/$KSTAT_TEST_SIM/device.plist")" = "$v"
  sim="$KSTAT_TEST_SIM"
else
  sim=$(xcrun simctl create "$v" com.apple.CoreSimulator.SimDeviceType.iPad-A16)
  created=yes
fi
out="$root/outputs"
if [[ "${KSTAT_PUBLIC:-}" == 1 ]]; then out="$out/public"; fi
unzip -q "$out/$v/$v.swiftpm.zip" -d "$work"
if [[ "${KSTAT_PUBLIC:-}" == 1 ]]; then
  test ! -d "$work/$v.swiftpm/Web/pages"
  grep -q 'name="kstat-public"' "$work/$v.swiftpm/Web/index.html"
fi
if [[ -n "${KSTAT_SIM_BUILD:-}" ]];then
  app="$KSTAT_SIM_BUILD/Kstat.app"
  test -d "$app/Web"
  diff -qr "$app/Web" "$work/$v.swiftpm/Web"
else
  cp verification/Simulator.swift "$work/$v.swiftpm/"
  (
    cd "$work/$v.swiftpm"
    xcodebuild -quiet -jobs 2 -scheme Kstat -configuration Debug -destination "platform=iOS Simulator,id=$sim" -derivedDataPath "$work/derived" build
  )
  app="$work/derived/Build/Products/Debug-iphonesimulator/Kstat.app"
  diff -qr "$app/Web" "$work/$v.swiftpm/Web"
fi
if [[ -n "${XCODEGEN:-}" ]];then
  cp -R "$root/verification/ui" "$work/ui"
  (cd "$work/ui" && "$XCODEGEN" generate)
  suite=(-quiet -jobs 2 -project "$work/ui/KstatValidation.xcodeproj" -scheme KstatValidation -configuration Debug -destination "platform=iOS Simulator,id=$sim" -derivedDataPath "$work/UITests" -parallel-testing-enabled NO)
  xcodebuild "${suite[@]}" build-for-testing
fi
stages=(first cycle)
if [[ "${KSTAT_UI_ONLY:-}" == 1 ]];then
  test -n "${XCODEGEN:-}"
  stages=()
fi
echo "启动临时 iPad 模拟器"
bounded 100 xcrun simctl boot "$sim"
bounded 180 xcrun simctl bootstatus "$sim" > "$work/boot.txt"
bounded 60 xcrun simctl uninstall "$sim" "$appID" >/dev/null 2>&1 || true
bounded 90 xcrun simctl install "$sim" "$app"
data=$(bounded 60 xcrun simctl get_app_container "$sim" "$appID" data)
echo "安装完成"
for stage in "${stages[@]+"${stages[@]}"}";do
  file="$data/Documents/Kstat-$stage.txt"
  rm -f "$file"
  if [[ "$stage" != first ]];then
    bounded 60 xcrun simctl terminate "$sim" "$appID"
  fi
  # Cold WebKit initialization on a busy simulator can exceed a minute.
  # A failure result still fails the run as soon as it is written.
  bounded 245 xcrun simctl launch "$sim" "$appID" "--verify-$stage"
  for i in {1..960};do
    if [[ -s "$file" ]];then break;fi
    sleep .25
  done
  bounded 40 xcrun simctl io "$sim" screenshot "$shots/$stage.png" 2>/dev/null || true
  if [[ ! -s "$file" ]];then echo "模拟器未返回结果 $stage";exit 1;fi
  head -c 560 "$file";echo
  if grep -q '^FAIL' "$file";then exit 1;fi
  node - "$file" "$stage" "${KSTAT_PUBLIC:-0}" <<'NODE'
const fs=require("node:fs"), assert=require("node:assert/strict");
const data=JSON.parse(fs.readFileSync(process.argv[2]));
assert.equal(data.stage,process.argv[3]);
assert.ok(data.width>=600 && data.height>=600);
assert.match(data.local,/本地课程/);
if(data.stage==="cycle") {
  assert.deepEqual(data.verified, ["resume","guided","round",process.argv[4]==="1"?"index":"slides","latin","review","regression","quiz","formula"]);
}
NODE
done
if [[ -n "${XCODEGEN:-}" ]];then
  out="$shots/$(date +%Y%m%d-%H%M%S)"
  echo "开始 iPad 横竖屏与界面点击测试"
  bounded 700 xcodebuild "${suite[@]}" -resultBundlePath "$out.xcresult" test-without-building
  xcrun xcresulttool export attachments --path "$out.xcresult" --output-path "$out"
fi
echo "$v iPad 模拟器验证完成"
