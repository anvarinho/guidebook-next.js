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


def main():
    now = time.time()
    disk = shutil.disk_usage('/')
    data = dict(at=int(now*1000), disk=100*disk.used/disk.total)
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
