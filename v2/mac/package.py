"""Build the Mac app from its explicit sources, checking the extracted page."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import plistlib

mac = Path(__file__).resolve().parent
root = mac.parent
base = 'Rally Coordinator.app/Contents/'
sources = {
    'Info.plist': mac / 'Info.plist',
    'MacOS/RallyCoordinator': mac / 'RallyCoordinator',
    'Resources/app.py': mac / 'app.py',
    'Resources/index.html': root / 'index.html',
}
page = sources['Resources/index.html'].read_bytes()
if not page.startswith(b'<!DOCTYPE html>') or b'id="tryQuick"' not in page or b"require('playwright')" in page:
    raise ValueError('Invalid coordinator page')
dest = root / 'Rally-Coordinator-Mac.zip'
tmp = dest.with_suffix('.tmp')
with ZipFile(tmp, 'w', ZIP_DEFLATED) as archive:
    for name, path in sources.items():
        archive.write(path, base + name)
with ZipFile(tmp) as archive:
    if archive.testzip() or any(archive.read(base + name) != path.read_bytes() for name,path in sources.items()):
        raise ValueError('Package differs from source')
    exe = plistlib.loads(archive.read(base+'Info.plist'))['CFBundleExecutable']
    if not (archive.getinfo(base+'MacOS/'+exe).external_attr >> 16) & 0o111:
        raise ValueError('Launcher is not executable')
tmp.replace(dest)
