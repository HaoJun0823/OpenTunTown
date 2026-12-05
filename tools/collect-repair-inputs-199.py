#!/usr/bin/env python3
"""Batch199 supplemental private inputs, not an installation or a test run.
Collect only the missing WSK1 and scene893 blocks, MENU.WSK,
and optional SETUP.SAV diagnostic byte. No player saves or CD images.
"""
import argparse
import hashlib
import json
import struct
import zipfile
from pathlib import Path


def digest(data):
    return hashlib.sha256(data).hexdigest()


def map_blocks(mapa, scenes):
    marker = mapa.find(b'DOMO', 12)
    if marker < 12:
        raise ValueError('MAPA DOMO marker missing')
    data = mapa[marker-12:]
    def word(p):
        if p < 0 or p + 2 > len(data):
            raise ValueError('MAPA word outside data')
        return struct.unpack_from('<H', data, p)[0]
    def dword(p):
        if p < 0 or p + 4 > len(data):
            raise ValueError('MAPA dword outside data')
        return struct.unpack_from('<I', data, p)[0]
    sentinel = dword(0)
    if dword(sentinel) != 0xffff:
        raise ValueError('Invalid MAPA sentinel')
    limit = sentinel
    entries = {}
    p = 16
    while p + 4 <= limit:
        off = dword(p)
        if off != sentinel:
            if off < p + 4 or off + 26 > sentinel:
                raise ValueError('Invalid MAPA directory entry')
            limit = min(limit, off)
            entries[p//4] = off
        p += 4
    result = []
    for scene in scenes:
        header = dword(entries[scene] + 22)
        if header + 38 > len(data):
            raise ValueError('Invalid MAPA header')
        result.append({'scene': scene, 'header': header, 'mapBlock': word(header+8),
                       'gridIndex': word(header+10), 'chapter': data[header+14]})
    return result


def lsk_blocks(source, indices):
    size = source.stat().st_size
    with source.open('rb') as f:
        first = f.read(4)
        if len(first) != 4:
            raise ValueError('Truncated LSK')
        table_size = struct.unpack('<I', first)[0]
        if table_size < 8 or table_size % 4 or table_size > min(size, 4*1024*1024):
            raise ValueError('Unsupported LSK offset table')
        table = first + f.read(table_size-4)
        if len(table) != table_size:
            raise ValueError('Truncated LSK table')
        offsets = struct.unpack(f'<{table_size//4}I', table)
        if offsets[0] != table_size or offsets[-1] != size or any(a > b for a, b in zip(offsets, offsets[1:])):
            raise ValueError('Invalid LSK offsets')
        blocks = {}
        for i in sorted(set(indices)):
            if not 0 <= i < len(offsets)-1:
                raise ValueError(f'Invalid LSK block {i}')
            length = offsets[i+1] - offsets[i]
            if length > 16*1024*1024:
                raise ValueError(f'Unexpected large LSK block {i}')
            f.seek(offsets[i]); data = f.read(length)
            if len(data) != length:
                raise ValueError('Truncated LSK block')
            blocks[i] = data
        return blocks


def collect(game, output):
    game = game.resolve()
    def resolve(name, optional=False):
        q = game
        for part in name.split('/'):
            matches = [x for x in q.iterdir() if x.name.upper() == part.upper() and not x.is_symlink()]
            if optional and not matches:
                return None
            if len(matches) != 1:
                raise ValueError('Missing or ambiguous resource: '+name)
            q = matches[0]
        if not q.is_file():
            raise ValueError('Not a resource file: '+name)
        return q
    engine = resolve('TunTown.EXE')
    engine_hash = digest(engine.read_bytes())
    if engine_hash != '1bd5b812a40c9575cfdee468228e18b4aa068b12423e83fcab31226ee138462d':
        raise ValueError('Engine hash differs from Batch193/199 original; do not mix installations')
    mapa = resolve('MAPA.EXE')
    mapa_hash = digest(mapa.read_bytes())
    row = map_blocks(mapa.read_bytes(), [893])[0]
    payload = {}
    menu = resolve('WSK/MENU.WSK')
    if menu.stat().st_size > 16*1024*1024:
        raise ValueError('Unexpectedly large MENU.WSK')
    payload['MENU.WSK'] = menu.read_bytes()
    for i,b in lsk_blocks(resolve('WSK/WSK.LSK'), [1]).items():
        payload[f'fragments/WSK-{i}.block'] = b
    for i,b in lsk_blocks(resolve('MAP/SMMAP.LSK'), range(row['mapBlock'],row['mapBlock']+4)).items():
        payload[f'fragments/SMMAP-{i}.block'] = b
    # Share one relevant raw configuration byte, not the save file.
    setup = resolve('SETUP.SAV', optional=True)
    if setup is None:
        setup_info = {'status': 'not found'}
    else:
        with setup.open('rb') as f:
            value = f.read(14)
        setup_info = {'status': 'byte13 supplied', 'byte13': value[13]} if len(value) == 14 else {'status': 'truncated'}
    meta = {'scope':'Batch199 supplementary private inputs for WSK1 geometry/pixels, scene893 palette/map rendering and 6C menu border. No full ending or runtime memory trace.',
            'engineSha256':engine_hash, 'mapaSha256':mapa_hash, 'scene':row,
            'setupDiagnostic':setup_info,
            'files':{n:{'bytes':len(b),'sha256':digest(b)} for n,b in payload.items()}}
    if output.exists():
        raise FileExistsError(output)
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        for n,b in payload.items():
            z.writestr(n,b)
        z.writestr('supplement-199.json',json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    return meta

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-dir', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    info = collect(args.game_dir,args.out)
    print(f'Wrote {args.out}: {len(info["files"])} resource entries; no game/test execution.')
