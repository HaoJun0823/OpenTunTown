#!/usr/bin/env python3
"""Collect a small PRIVATE input bundle for the unresolved Batch193 cases.
No game execution, test run, save modification or full CD-image copying.
Run only against an explicitly selected original CHS/TunTown folder.
The generated ZIP is debugging input, not an engine release or install.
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
    names = ['TunTown.EXE', 'MAPA.EXE', 'MAPZ.EXE', 'CHNA7.EXE', 'CHNAC.EXE', 'CHNAF.EXE', 'CHAIN.DSK']
    # One explicit root, case-insensitive on any platform. Do not walk
    # arbitrary directories or include user saves, IDA databases or CUE/BINs.
    def resolve(name):
        p = game
        for part in name.split('/'):
            matches = [x for x in p.iterdir() if x.name.upper() == part.upper() and not x.is_symlink()]
            if len(matches) != 1:
                raise ValueError('Missing or ambiguous original resource: '+name)
            p = matches[0]
        if not p.is_file():
            raise ValueError('Not an original file: '+name)
        return p
    payload = {}
    for n in names:
        source = resolve(n)
        if source.stat().st_size > 16*1024*1024:
            raise ValueError('Unexpected large original file: '+n)
        payload[n] = source.read_bytes()
    rows = map_blocks(payload['MAPA.EXE'], [7, 702, 738, 893])
    for row in rows:
        ch = 'CHNA'+'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[row['chapter']]+'.EXE'
        if ch not in payload:
            source = resolve(ch)
            if source.stat().st_size > 16*1024*1024:
                raise ValueError('Unexpected large original file: '+ch)
            payload[ch] = source.read_bytes()
    # Raw compressed blocks, explicitly not complete LSK archives.
    for i,b in lsk_blocks(resolve('WSK/WSK.LSK'), [10]).items():
        payload[f'fragments/WSK-{i}.block'] = b
    for i,b in lsk_blocks(resolve('MAP/SMMAP.LSK'), [row['mapBlock']+1 for row in rows]).items():
        payload[f'fragments/SMMAP-{i}.block'] = b
    meta = {'scope': 'Private repair inputs only; raw source files and compressed LSK block fragments, not an install or test result.',
            'scenes': rows, 'files': {n: {'bytes': len(b), 'sha256': digest(b)} for n,b in payload.items()}}
    if output.exists():
        raise FileExistsError(output)
    with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        for n,b in payload.items(): z.writestr(n,b)
        z.writestr('repair-inputs.json',json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    return meta


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game-dir', required=True, type=Path)
    p.add_argument('--out', required=True, type=Path)
    args=p.parse_args()
    meta=collect(args.game_dir,args.out)
    print(f'Wrote private repair input ZIP: {args.out} ({len(meta["files"])} files)')
