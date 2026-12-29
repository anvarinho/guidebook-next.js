import json
import runpy
import tempfile
from pathlib import Path

network = runpy.run_path('deploy/guidebook-analytics.py')['network']
base = dict(timestamp='2026-01-01T00:00:00+00:00', host='central-asia.live',
            proto='HTTP/2.0', uri='/en', bytes=100, fetch_dest='document')
rows = [
    dict(base, cache='HIT', br='4.5'),
    dict(base, cache='MISS', uri='/_next/image', upstream_time='0.401'),
    dict(base, cache='UPDATING', proto='HTTP/3.0', uri='/rum', ttfb='250', fetch_dest='empty'),
    dict(base, proto='HTTP/1.1', edge='STATIC', uri='/_next/static/chunks/chunk.js'),
    dict(base, host='other.local'),
    dict(base, timestamp='2025-12-31T22:00:00+00:00'),
]
with tempfile.TemporaryDirectory() as directory:
    path = Path(directory)/'access.log'
    path.write_text('bad line\n'+'\n'.join(map(json.dumps, rows)))
    data = network(path, 1767225601)
    assert data['requests'] == 4
    assert data['h1'] == data['h3'] == data['static'] == 1 and data['h2'] == 2
    assert data['hits'] == data['misses'] == data['staleEdge'] == 1
    assert data['image95'] == 401 and data['ttfb75'] == 250 and data['br50'] == 4.5
    assert data['htmlBytes'] == data['imageBytes'] == data['assetBytes'] == 100
    assert all(isinstance(x, (int, float)) for x in data.values())
