"""Compare the shipping iPad app, Swift project, single HTML and web bundle byte for byte."""
import base64
import hashlib
import json
import plistlib
import re
import struct
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((root / path).read_text())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def check_macho(data):
    # The Release target is a single little-endian 64-bit arm64 executable.
    magic, cpu, _, filetype, commands, size = struct.unpack_from("<6I", data)
    assert magic == 0xfeedfacf and cpu == 0x0100000c and filetype == 2
    offset, platforms = 32, []
    for _ in range(commands):
        cmd, length = struct.unpack_from("<2I", data, offset)
        assert cmd != 0x1D, "LC_CODE_SIGNATURE"
        assert length >= 8 and offset + length <= len(data)
        if cmd == 0x32:
            platforms.append(struct.unpack_from("<I", data, offset+8)[0])
        offset += length
    assert offset == size+32 and platforms == [2], platforms
    assert b"--verify-first" not in data
    assert b"--verify-cycle" not in data


def flat_files(z, source_root=None):
    assert z.testzip() is None
    names = [f.filename for f in z.infolist() if not f.is_dir()]
    for p in names:
        assert not p.startswith("/") and ".." not in p.split("/")
        assert "_CodeSignature" not in p and not p.endswith(".mobileprovision")
        assert not p.endswith(".DS_Store") and not p.startswith("__MACOSX/")
        if p.endswith("Simulator.swift"):
            assert source_root and p == source_root + "/verification/Simulator.swift"
    assert len(set(names)) == len(names)
    return set(names)


def verify():
    packed, manifest = read(".local/assets.json"), read("planning/page-index.json")
    version = read("package.json")["version"]
    label = "Kstat v"+version
    assert label == read("planning/course-map.json")["release"] == packed["release"]
    assert not packed["preview"]
    output = root / "outputs" / label
    ipa, pkg, html = [output / (label+ext) for ext in (".ipa", ".swiftpm.zip", ".html")]
    prefix = "Payload/Kstat.app/"
    project = label+".swiftpm/"
    private_index = (root / ".local/native-index.html").read_bytes()
    page_count = len(manifest["pages"])
    assert page_count == 739
    web = set(packed["assets"]) | {"pages/"+pid+".webp" for pid in manifest["pages"]}
    rev = (label+" / "+packed["rev"]).encode()
    single = html.read_bytes()
    start = b'<script type="application/octet-stream" id="ks-course">'
    prefix_html, stream = single.split(start)
    assert stream[manifest["size"]:] == b"</script></body></html>"
    assert digest(stream[:manifest["size"]]) == manifest["digest"]
    assert rev in prefix_html and rev in private_index
    assert b"<meta http-equiv=\"Content-Security-Policy\"" in prefix_html and b"Content-Security-Policy" in private_index
    with zipfile.ZipFile(ipa) as app, zipfile.ZipFile(pkg) as swift:
        binary_files, project_files = flat_files(app), flat_files(swift)
        assert all(k.startswith(prefix) for k in binary_files)
        assert all(k.startswith(project) for k in project_files)
        assert {p[len(prefix+"Web/"):] for p in binary_files if p.startswith(prefix+"Web/")} == web
        assert {p[len(project+"Web/"):] for p in project_files if p.startswith(project+"Web/")} == web
        assert swift.read(project+"KstatApp.swift") == (root / "ipad/KstatApp.swift").read_bytes()
        bundle = plistlib.loads(app.read(prefix+"Info.plist"))
        assert bundle["CFBundleShortVersionString"] == version
        assert bundle["CFBundleIdentifier"] == "app.kstat.biostatistics"
        assert bundle["CFBundleExecutable"] == "Kstat"
        build = 0
        for part in version.split("."):
            build = build*100+int(part)
        assert str(build) == bundle["CFBundleVersion"]
        template = (root / "ipad/Package.swift.in").read_text()
        assert swift.read(project+"Package.swift").decode() == template.replace("__VERSION__",version).replace("__BUILD__",str(build))
        assert bundle["DTPlatformName"] == "iphoneos" and bundle["MinimumOSVersion"] == "16.0"
        assert bundle["UIDeviceFamily"] == [2]
        assert len(bundle["UISupportedInterfaceOrientations~ipad"]) == 4
        assert bundle["CFBundleIcons~ipad"]["CFBundlePrimaryIcon"]["CFBundleIconName"] == "AppIcon"
        assert app.read(prefix+"Assets.car")
        check_macho(app.read(prefix+"Kstat"))
        for name, expected in packed["assets"].items():
            public = (root / "dist" / name).read_bytes()
            assert digest(public) == expected
            if name.endswith((".css",".js")):
                assert public in prefix_html
            data = private_index if name == "index.html" else public
            assert app.read(prefix+"Web/"+name) == swift.read(project+"Web/"+name) == data
        previous = 0
        for pid, (offset, length) in manifest["pages"].items():
            assert re.fullmatch(r"(?:C\d\d|SUM)-P\d{3}",pid) and offset == previous
            page = "Web/pages/"+pid+".webp"
            data = app.read(prefix+page)
            assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
            assert swift.read(project+page) == data, pid
            assert base64.b64encode(data) == stream[offset:offset+length], pid
            previous += length
        assert previous == manifest["size"]
    print(label, packed["rev"], "· iPadOS 16.0+ · arm64 真机 · Build",build,"· 仅 iPad · 未签名")
    print("网页核心、离线 HTML、Swift 工程与 IPA 版本一致。",page_count,"张原页逐页内容相同。")
    files = [ipa,html,pkg]
    source = output / (label+".zip")
    if source.exists():
        with zipfile.ZipFile(source) as archive:
            for path in flat_files(archive, source_root=label):
                assert path.startswith(label+"/")
                assert archive.read(path) == (root / path[len(label)+1:]).read_bytes(), path
        files.append(source)
    hashes = "".join(digest(item.read_bytes())+"  "+item.name+"\n" for item in files)
    path = output / (label+".sha256")
    if "--write" in sys.argv:
        path.write_text(hashes)
    elif path.exists():
        assert path.read_text() == hashes, "发布包指纹变化"


if __name__ == "__main__":
    verify()
