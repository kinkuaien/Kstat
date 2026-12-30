"""Produce a deterministic source-only ZIP. Keep slides and machine configuration out."""
import json
import re
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
version = json.loads((root / "package.json").read_text())["version"]
label = "Kstat v" + version
assert re.fullmatch(r"Kstat v\d+\.\d+\.\d+", label)
course = json.loads((root / "planning/course-map.json").read_text())
assert course["release"] == label
timestamp = tuple(map(int, course["date"].split("-"))) + (0, 0, 0)
out = root / "outputs" / label
out.mkdir(parents=True, exist_ok=True)
target = out / (label + ".zip")
paths = [root/name for name in (
    "package.json", "package-lock.json", "tsconfig.json", ".prettierrc.json",
    ".gitignore", "CHANGELOG.md", "README.md", "AGENTS.md", "CONTRIBUTING.md", "HANDOFF.md"
)]
for sub in ("app", "labs", "course", "bin", "ipad", "prototype", "verification", "planning"):
    for f in (root/sub).rglob("*"):
        if f.is_dir() or f.name.startswith(".") or "__pycache__" in f.parts:
            continue
        if not re.fullmatch(r"[\w.-]+\.(?:ts|tsx|js|mjs|cjs|css|svg|json|py|swift|sh|md|R|yml)",f.name):
            assert f.relative_to(root).as_posix() in ("ipad/Package.swift.in","bin/headers"), f
        paths.append(f)
contents = {}
for item in sorted(paths):
    assert not item.is_symlink() and item.resolve().is_relative_to(root),item
    raw = item.read_bytes()
    text = raw.decode("utf8")
    if re.search(r"/(?:Users|private/tmp)/[^/\s]+/|-----BEGIN \w+ PRIVATE KEY-----",text):
        raise ValueError("检查本机路径或凭据 "+item.name)
    contents[label+"/"+item.relative_to(root).as_posix()] = raw
tmp = target.with_suffix(".zip.tmp")
with zipfile.ZipFile(tmp, "w") as archive:
    for file, data in contents.items():
        info = zipfile.ZipInfo(file,timestamp)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(tmp) as archive:
    assert not archive.testzip()
    assert set(contents) == set(archive.namelist())
    assert all(contents[path] == archive.read(path) for path in contents)
tmp.replace(target)
print(label,"源码归档",len(contents),"个文件，不含课件图片、缓存和账号配置。")
