"""Check both public downloads without needing any private course material."""
import json
import plistlib
import zipfile
from pathlib import Path
from package import check_macho, digest, flat_files

if not __debug__:
    raise RuntimeError("Run without Python optimization")
version = json.loads(Path("package.json").read_text())["version"]
name = "Kstat v" + version
folder = Path("outputs/public") / name
packed = json.loads(Path(".local/assets.json").read_text())
assert packed["release"] == name and not packed["preview"]
build = 0
for part in version.split("."):
    build = build * 100 + int(part)
html = (folder / (name + ".html")).read_bytes()
marker = b'<meta name="kstat-public" content="offline">'
assert marker in html and name.encode() in html
assert len(html) < 5_000_000 and b'id="ks-course"' not in html
for path in [*Path("dist").glob("study-*.js"), *Path("dist").glob("study-*.css")]:
    assert path.read_bytes() in html
assert not any(x in html for x in [b"data:image/webp;base64,UklG", b"JVBERi0", b"/Users/"])
with zipfile.ZipFile(folder / (name + ".ipa")) as ipa:
    prefix = "Payload/Kstat.app/"
    files = flat_files(ipa)
    assert all("/Web/pages/" not in item.filename for item in ipa.infolist())
    check_macho(ipa.read(prefix + "Kstat"))
    info = plistlib.loads(ipa.read(prefix + "Info.plist"))
    assert info["CFBundleShortVersionString"] == version and info["UIDeviceFamily"] == [2]
    assert info["DTPlatformName"] == "iphoneos" and info["MinimumOSVersion"] == "16.0"
    assert info["CFBundleIdentifier"] == "app.kstat.biostatistics"
    assert info["CFBundleVersion"] == str(build)
    assert len(info["UISupportedInterfaceOrientations~ipad"]) == 4
    assets = set(packed["assets"])
    assert files == {prefix + "Web/" + x for x in assets} | {
        prefix + x for x in ("Info.plist", "Kstat", "Assets.car", "PkgInfo", "AppIcon60x60@2x.png", "AppIcon76x76@2x~ipad.png")
    }, sorted(files)[:25]
    for item in assets:
        data = ipa.read(prefix + "Web/" + item)
        if item == "index.html":
            assert marker in data and len(data) < 200_000
            assert data == Path(".local/native-index.html").read_bytes()
            assert (name + " / " + packed["rev"]).encode() in data
        else:
            assert digest(data) == packed["assets"][item]
            assert data == (Path("dist") / item).read_bytes()
    assert all(b"/Users/" not in ipa.read(x) for x in files)
with zipfile.ZipFile(folder / (name + ".swiftpm.zip")) as project:
    prefix = name + ".swiftpm/Web/"
    assert {p[len(prefix):] for p in flat_files(project) if p.startswith(prefix)} == assets
    for item in assets:
        path = Path(".local/native-index.html") if item == "index.html" else Path("dist") / item
        assert project.read(prefix + item) == path.read_bytes()
print(name, "公开版网页、离线 HTML、Swift 工程、iPad arm64 未签名 IPA 资源核验通过")
