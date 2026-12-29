#!/bin/bash
set -euo pipefail
root="$PWD"
v=$(node -p "'Kstat v'+require('./package.json').version")
work=$(mktemp -d "${TMPDIR:-/tmp}/kstat-apple.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
out="$root/outputs/$v"
if [[ "${1:-}" == "--public" ]]; then out="$root/outputs/public/$v"; fi
unzip -q "$out/$v.swiftpm.zip" -d "$work"
cd "$work/$v.swiftpm"
xcodebuild -quiet -scheme Kstat -configuration Release -destination generic/platform=iOS -derivedDataPath "$work/build" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
cd "$work"
mkdir Payload
app=Payload/Kstat.app
ditto --norsrc --noextattr build/Build/Products/Release-iphoneos/Kstat.app "$app"
test "$(plutil -extract DTPlatformName raw "$app/Info.plist")" = iphoneos
test "$(plutil -extract CFBundleShortVersionString raw "$app/Info.plist")" = "${v#*v}"
test "$(plutil -extract CFBundleIdentifier raw "$app/Info.plist")" = app.kstat.biostatistics
plutil -extract UIDeviceFamily json -o - "$app/Info.plist" | node -e 'let a=JSON.parse(require("node:fs").readFileSync(0));if(JSON.stringify(a)!=="[2]")process.exit(1);console.log("iPad",a)'
test "$(xcrun lipo -archs "$app/Kstat")" = arm64
test -z "$(find "$app" \( -name '_CodeSignature' -o -name embedded.mobileprovision \) -print)"
if codesign -dv "$app" 2>/dev/null;then echo "意外发现代码签名" >&2;exit 1;fi
test -d "$app/Web"
diff -qr "$app/Web" "$work/$v.swiftpm/Web"
zip -qXry "$v.ipa" Payload
unzip -tq "$v.ipa"
mv -f "$v.ipa" "$out/"
echo "$v.ipa · iPad arm64 · 未签名"
