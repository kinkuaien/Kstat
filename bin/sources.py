"""Build a private, page-addressable slide supplement. Never copied to dist/."""
import base64
import hashlib
import json
import pathlib
import subprocess
import tempfile
import sys
from concurrent.futures import ProcessPoolExecutor
import pymupdf

Path = pathlib.Path
root = Path(__file__).resolve().parents[1]
deck = json.loads((root / 'planning/course-map.json').read_text())
out = root / '.local/reader'
width = 1600


def render(args):
    directory, chapter = args
    name = directory / chapter['file']
    if hashlib.sha256(name.read_bytes()).hexdigest() != chapter['sha256']:
        raise ValueError('Fingerprint mismatch ' + name.name)
    with pymupdf.open(name) as pdf:
        assert len(pdf) == len(chapter['pages'])
        for p, meta in zip(pdf, chapter['pages']):
            k = width / p.rect.width
            pix = p.get_pixmap(matrix=pymupdf.Matrix(k, k), alpha=False)
            with tempfile.NamedTemporaryFile(suffix='.png') as tmp:
                pix.save(tmp.name)
                image = subprocess.run(
                    ['cwebp', '-quiet', '-q', '93', '-m', '4', '-sharp_yuv', tmp.name, '-o', '-'],
                    stdout=subprocess.PIPE, check=True).stdout
            if image[:4] != b'RIFF' or image[8:12] != b'WEBP' or len(image) < 512:
                raise ValueError(meta['id'])
            (out / 'pages' / (meta['id'] + '.webp')).write_bytes(image)
    return chapter['id'], chapter['pdfCount']


def pack():
    size, index, digest = 0, {}, hashlib.sha256()
    with (out / 'content.b64').open('wb') as f:
        for chap in deck['sources']:
            for row in chap['pages']:
                name = row['id']
                b = base64.b64encode((out / 'pages' / (name + '.webp')).read_bytes())
                index[name] = [size, len(b)]
                size += len(b)
                digest.update(b)
                f.write(b)
    assert len(index) == 739
    (out / 'manifest.json').write_text(json.dumps({
        'pages': index, 'size': size, 'digest': digest.hexdigest()
    }, separators=(',', ':')))
    print(len(index), 'pages encoded in', size, 'bytes')


if __name__ == '__main__':
    (out / 'pages').mkdir(parents=True, exist_ok=True)
    if sys.argv[1] != '--pack':
        with ProcessPoolExecutor(max_workers=4) as workers:
            for cid, n in workers.map(render, [(Path(sys.argv[1]), c) for c in deck['sources']]):
                print(cid, n, flush=True)
    pack()
