"""Check both public downloads without needing any private course material."""
import json
import plistlib
import zipfile
from pathlib import Path

if not __debug__:
    raise RuntimeError("Run without Python optimization")
version = json.loads(Path("package.json").read_text())["version"]
name = "Kstat v" + version
folder = Path("outputs/public") / name
html = (folder / (name + ".html")).read_bytes()
marker = b'<meta name="kstat-public" content="offline">'
assert marker in html and name.encode() in html
assert len(html) < 5_000_000 and b'id="ks-course"' not in html
for path in [*Path("dist").glob("study-*.js"), *Path("dist").glob("study-*.css")]:
    assert path.read_bytes() in html
assert not any(x in html for x in [b"data:image/webp;base64,UklG", b"JVBERi0", b"/Users/"])
with zipfile.ZipFile(folder / (name + ".ipa")) as ipa:
    assert ipa.testzip() is None
    prefix = "Payload/Kstat.app/"
    files = {item.filename for item in ipa.infolist() if not item.is_dir()}
    assert len(files) == sum(not item.is_dir() for item in ipa.infolist())
    info = plistlib.loads(ipa.read(prefix + "Info.plist"))
    assert info["CFBundleShortVersionString"] == version and info["UIDeviceFamily"] == [2]
    assert info["DTPlatformName"] == "iphoneos"
    assets = set(json.loads(Path(".local/assets.json").read_text())["assets"])
    assert files == {prefix + "Web/" + x for x in assets} | {
        prefix + x for x in ("Info.plist", "Kstat", "Assets.car", "PkgInfo", "AppIcon60x60@2x.png", "AppIcon76x76@2x~ipad.png")
    }, sorted(files)[:25]
    for item in assets:
        data = ipa.read(prefix + "Web/" + item)
        if item == "index.html":
            assert marker in data and len(data) < 200_000
        else:
            assert data == (Path("dist") / item).read_bytes()
    assert all(b"/Users/" not in ipa.read(x) for x in files)
print(name, "公开版资源核验通过")
