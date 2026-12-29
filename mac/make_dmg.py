"""Makes a compressed .dmg on Linux: an ISO 9660 + Rock Ridge volume (as Bitcoin Core's Linux builds do) in a UDZO wrapper.
usage: make_dmg.py "path/to/App.app" out.dmg "Volume name" """
import os, plistlib, shutil, struct, subprocess, sys, tempfile, uuid, zlib
from ds_store import DSStore

app, out, volume = sys.argv[1:4]
name = os.path.basename(app)
tmp = tempfile.mkdtemp(); root = os.path.join(tmp, 'root'); os.mkdir(root)
shutil.copytree(app, os.path.join(root, name), symlinks=True)
os.symlink('/Applications', os.path.join(root, 'Applications'))
with DSStore.open(os.path.join(root, '.DS_Store'), 'w+') as d:  # app on the left, Applications on the right
    d['.']['vSrn'] = ('long', 1)
    d['.']['bwsp'] = {'ShowStatusBar': False, 'ShowToolbar': False, 'ShowSidebar': False, 'ShowTabView': False, 'ShowPathbar': False, 'WindowBounds': '{{240, 180}, {560, 360}}'}
    d['.']['icvp'] = {'viewOptionsVersion': 1, 'backgroundType': 0, 'backgroundColorRed': 1.0, 'backgroundColorGreen': 1.0, 'backgroundColorBlue': 1.0, 'gridOffsetX': 0.0, 'gridOffsetY': 0.0, 'gridSpacing': 100.0, 'arrangeBy': 'none', 'showIconPreview': True, 'showItemInfo': False, 'labelOnBottom': True, 'textSize': 13.0, 'iconSize': 112.0}
    d[name]['Iloc'] = (150, 160); d['Applications']['Iloc'] = (410, 160)
iso = os.path.join(tmp, 'v.iso')
subprocess.run(['xorrisofs', '-quiet', '-D', '-l', '-V', volume, '-no-pad', '-r', '-dir-mode', '0755', '-o', iso, root], check=True)

SECTOR, CHUNK = 512, 512 * 512
def checksum(crc): return struct.pack('>III', 2, 32, crc) + bytes(124)
size = os.path.getsize(iso); assert size % SECTOR == 0
runs, crc, dcrc, sector, offset = [], 0, 0, 0, 0
with open(iso, 'rb') as i, open(out, 'wb') as o:
    while chunk := i.read(CHUNK):
        crc = zlib.crc32(chunk, crc); packed = zlib.compress(chunk, 9); kind = 0x80000005
        if len(packed) >= len(chunk): packed, kind = chunk, 1
        n = len(chunk) // SECTOR
        runs.append(struct.pack('>IIQQQQ', kind, 0, sector, n, offset, len(packed)))
        o.write(packed); dcrc = zlib.crc32(packed, dcrc); offset += len(packed); sector += n
    runs.append(struct.pack('>IIQQQQ', 0xFFFFFFFF, 0, sector, 0, offset, 0))
    mish = b'mish' + struct.pack('>IQQQII', 1, 0, sector, 0, CHUNK // SECTOR + 8, 0) + bytes(24) + checksum(crc) + struct.pack('>I', len(runs)) + b''.join(runs)
    xml = plistlib.dumps({'resource-fork': {'blkx': [{'Attributes': '0x0050', 'CFName': 'whole disk (unknown partition : 0)', 'Data': mish, 'ID': '0', 'Name': 'whole disk (unknown partition : 0)'}], 'plst': [{'Attributes': '0x0050', 'Data': bytes(1032), 'ID': '0', 'Name': ''}]}}, sort_keys=False)
    o.write(xml)
    koly = b'koly' + struct.pack('>III', 4, 512, 1) + struct.pack('>QQQQQ', 0, 0, offset, 0, 0) + struct.pack('>II', 1, 1) + uuid.uuid4().bytes + checksum(dcrc) + struct.pack('>QQ', offset, len(xml)) + bytes(120) + checksum(zlib.crc32(struct.pack('>I', crc))) + struct.pack('>IQ', 1, sector) + bytes(12)
    assert len(koly) == 512; o.write(koly)
shutil.copy(iso, out + '.iso') if os.environ.get('KEEP_ISO') else None
shutil.rmtree(tmp)
