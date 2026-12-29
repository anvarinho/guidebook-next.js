#!/usr/bin/python3
"""Publish numeric aggregates only. No log lines or query values leave this process."""
import datetime
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time


def mongo(now, paths):
    cutoff = now - 86400
    slow = scans = peak = cpu = samples = 0
    readable = covered = False
    for path in paths:
        try:
            stream = path.open('rb')
        except OSError:
            continue
        with stream:
            stream.seek(max(0, os.fstat(stream.fileno()).st_size - 32 * 1024**2))
            if stream.tell():
                stream.readline()
            first = True
            for line in stream:
                if not first and b'Slow query' not in line:
                    continue
                try:
                    row = json.loads(line)
                    stamp = datetime.datetime.fromisoformat(row['t']['$date'].replace('Z', '+00:00')).timestamp()
                except (ValueError, KeyError, TypeError):
                    continue
                readable = True
                first = False
                covered |= stamp <= cutoff
                a = row.get('attr') or {}
                if not (cutoff <= stamp <= now and row.get('msg') == 'Slow query'
                        and a.get('ns', '').startswith('guidebook.')):
                    continue
                slow += 1
                scans += 'COLLSCAN' in (a.get('planSummary') or '')
                peak = max(peak, a.get('durationMillis') or 0)
                if isinstance(a.get('cpuNanos'), int):
                    samples += 1
                    cpu += a['cpuNanos']
        if covered:
            break
    if not readable:
        return {}
    result = dict(slow=slow, scans=scans, partial=int(not covered), samples=samples)
    if slow:
        result['max'] = peak
    if samples:
        result['cpu'] = cpu / 1e9
    return result


def run(*args):
    return subprocess.check_output(args, text=True, timeout=15)


def api():
    lines = run('journalctl', '-u', 'guidebook-rust-api.service', '--since', '1 hour ago',
                '-n', '30000', '--no-pager', '-o', 'cat', '-g', 'Request complete')
    values = []
    for line in lines.splitlines():
        try:
            ms = json.loads(line)['fields']['elapsed_ms']
            if isinstance(ms, (float, int)) and ms >= 0:
                values.append(ms)
        except (ValueError, KeyError, TypeError):
            continue
    return {'api': sorted(values)[math.ceil(.95 * len(values))-1]} if values else {}


def uptime(unit):
    fields = dict(line.split('=', 1) for line in run(
        'systemctl', 'show', unit, '-p', 'ActiveState', '-p', 'ActiveEnterTimestampMonotonic',
        '-p', 'LoadState').splitlines() if '=' in line)
    if fields.get('LoadState') != 'loaded':
        return None
    if fields.get('ActiveState') != 'active':
        return 0
    return (time.monotonic() - int(fields['ActiveEnterTimestampMonotonic']) / 1e6) / 3600


def network(path, now):
    """Bound memory and I/O. Only numeric aggregates leave the collector."""
    counts = dict(h1=0, h2=0, h3=0, hits=0, misses=0, staleEdge=0, static=0,
                  htmlBytes=0, imageBytes=0, assetBytes=0, otherBytes=0, requests=0)
    samples = {'ttfb': [], 'origin': [], 'image': [], 'br': []}
    with path.open('rb') as stream:
        stream.seek(max(0, os.fstat(stream.fileno()).st_size - 16 * 1024**2))
        if stream.tell():
            stream.readline()
        for line in stream:
            try:
                r = json.loads(line)
                stamp = datetime.datetime.fromisoformat(r['timestamp']).timestamp()
                if not now - 3600 <= stamp <= now or r.get('host') != 'central-asia.live':
                    continue
                counts['requests'] += 1
                proto = r.get('proto', '')
                for n in (1, 2, 3):
                    if proto.startswith('HTTP/'+str(n)+'.'):
                        counts['h'+str(n)] += 1
                cache = r.get('cache')
                if cache in ('HIT', 'REVALIDATED'):
                    counts['hits'] += 1
                elif cache in ('MISS', 'EXPIRED'):
                    counts['misses'] += 1
                elif cache in ('STALE', 'UPDATING'):
                    counts['staleEdge'] += 1
                uri = r['uri']
                category = 'other'
                if uri.startswith('/_next/static/') or uri.startswith('/fonts/'):
                    category = 'asset'
                elif uri == '/_next/image' or uri.startswith('/uploads/'):
                    category = 'image'
                elif r.get('fetch_dest') == 'document':
                    category = 'html'
                counts[category+'Bytes'] += int(r['bytes'])
                if r.get('edge') == 'STATIC':
                    counts['static'] += 1
                if uri == '/rum' and str(r.get('ttfb', '')).isdigit():
                    samples['ttfb'].append(int(r['ttfb']))
                if str(r.get('br', '')).replace('.', '', 1).isdigit():
                    samples['br'].append(float(r['br']))
                if r.get('upstream_time') not in (None, '', '-'):
                    ms = 1000*float(r['upstream_time'].split(', ')[-1])
                    if math.isfinite(ms) and ms >= 0:
                        samples['origin'].append(ms)
                        if uri == '/_next/image':
                            samples['image'].append(ms)
            except (ValueError, TypeError, KeyError, AttributeError, OverflowError):
                continue
    for key, values in samples.items():
        values.sort()
        counts[key+'N'] = len(values)
        if values:
            for p in (50, 75, 95, 100):
                counts[key+str(p)] = values[math.ceil(p*len(values)/100)-1]
    return counts


def main():
    now = time.time()
    disk = shutil.disk_usage('/')
    data = dict(at=int(now*1000), disk=100*disk.used/disk.total)
    try:
        data.update(network(Path('/var/log/nginx/access.log'), now))
    except OSError:
        pass
    units = dict(nginx='nginx', mongod='mongod', backend='guidebook-rust-api',
                 frontend='guidebook-frontend@3000')
    for key, unit in units.items():
        try:
            data[key] = uptime(unit+'.service')
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            continue
    try:
        data.update(api())
    except (OSError, subprocess.SubprocessError):
        pass
    data.update(mongo(now, [Path('/var/log/mongodb/mongod.log'+suffix) for suffix in ('', '.1')]))
    try:
        latest = max(p.stat().st_mtime for p in Path('/var/backups/guidebook/mongodb').glob('guidebook-*.archive.gz'))
        data['backup'] = (now-latest)/3600
    except (ValueError, OSError):
        pass
    target = Path('/var/lib/guidebook-stats/ops.json')
    with tempfile.NamedTemporaryFile(mode='w', dir=target.parent, delete=False) as out:
        json.dump(data, out, allow_nan=False)
    shutil.chown(out.name, group='guidebook-web')
    os.chmod(out.name, 0o640)
    os.replace(out.name, target)


if __name__ == '__main__':
    main()
