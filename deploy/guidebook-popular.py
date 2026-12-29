"""Rank public documents from the active log. Persist only paths and refresh times."""
import collections
import datetime
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from html.parser import HTMLParser
from urllib.parse import unquote

HOST = 'central-asia.live'
PAGE = re.compile(r'/[a-z]{2,3}(?:/(?:places|articles|tours|regions)(?:/[a-z0-9_-]{1,150})?)?')
IMAGE = re.compile(r'/_next/image\?url=([^& ]{1,600})&w=(750|1200)&q=(60|75)')
UPLOAD = re.compile(r'(?:https://central-asia[.]live)?/uploads/(?:[\w-]+/)*[\w.-]+[.](?:jpg|jpeg|webp|png|avif)',re.I)


def popular(stream, now):
    stream.seek(max(0, os.fstat(stream.fileno()).st_size - 12*1024**2))
    if stream.tell():
        stream.readline()
    counts = collections.Counter()
    for line in stream:
        try:
            r = json.loads(line)
            if (r['host'] != HOST or r['method'] != 'GET' or r['status'] != 200
                    or r['fetch_dest'] != 'document' or r['traffic_class'] != 'browser_or_other'
                    or r.get('prefetch') or r.get('internal') or r.get('cache') == 'BYPASS'
                    or not PAGE.fullmatch(r['uri'])):
                continue
            age = now - datetime.datetime.fromisoformat(r['timestamp']).timestamp()
            if 0 <= age < 21600:
                counts[r['uri']] += 1
        except (KeyError, ValueError, TypeError, OverflowError):
            continue
    return [(p,n) for p,n in counts.most_common(12) if n >= 2]


class Hero(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = {}

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag != 'link' or a.get('rel') != 'preload' or a.get('as') != 'image' or self.urls:
            return
        for part in (a.get('imagesrcset') or '').split(','):
            url = part.strip().split(' ')[0]
            m = IMAGE.fullmatch(url)
            if m and UPLOAD.fullmatch(unquote(m[1])):
                self.urls[m[2]] = url


def fetch(path, refresh=False):
    # Fixed loopback target, no redirects, cookies, credentials or external proxies.
    args = ['curl','-q','-fsS','--noproxy','*','--globoff','--max-time','6',
            '--resolve', HOST+':443:127.0.0.1','-A','guidebook-cache-warmer',
            '-H','Accept: image/avif,image/webp,*/*' if path.startswith('/_next/') else 'Accept: text/html',
            '-D','-','--max-filesize','4194304']
    if refresh:
        args += ['-H','X-GB-Refresh: 1']
    data = subprocess.check_output(args+['https://'+HOST+path],stdin=subprocess.DEVNULL)
    head,_,body = data.partition(b'\r\n\r\n')
    if not re.match(rb'HTTP/\S+ 200\b', head):
        raise ValueError('Unexpected HTTP status')
    return head.lower(),body


def main():
    now = int(time.time())
    started = time.monotonic()
    ranked = popular(sys.stdin.buffer, now)
    file = Path(os.environ['STATE_DIRECTORY'])/'times.json'
    state = json.loads(file.read_text()) if file.exists() else {}
    state = {k:v for k,v in state.items() if v.get('next',0)>now-21600}
    bulk = subprocess.getoutput('systemctl show guidebook-warm-cache.service -p ActiveState --value') in ('activating','active')
    pages = images = 0
    for path,n in ranked:
        if pages >= (1 if bulk else 4) or time.monotonic()-started > 30:
            break
        item = state.setdefault(path,{})
        if now < item.get('next',0):
            continue
        try:
            head,body = fetch(path, n>=4 and not bulk)
            pages += 1
            maxage = re.search(rb's-maxage=(\d+)',head)
            ttl = int(maxage[1]) if maxage else 120
            interval = 120 if n>=4 else 300
            item['next'] = now+max(ttl,interval)
            if b'private' in head or b'no-store' in head or b'text/html' not in head:
                continue
            if not bulk and images < 4 and now >= item.get('hero',0):
                hero = Hero()
                hero.feed(body[:262144].decode('utf-8','replace'))
                for url in hero.urls.values():
                    time.sleep(0.5)
                    fetch(url)
                    images += 1
                item['hero'] = now+86400
            time.sleep(2)
        except (subprocess.CalledProcessError, ValueError):
            item['next'] = now+600
            print('Refresh failed, backing off')
            break
    tmp = file.with_suffix('.tmp')
    tmp.write_text(json.dumps(state))
    tmp.replace(file)
    print(f'eligible={len(ranked)} pages={pages} images={images} bulk={bulk}')


if __name__ == '__main__':
    main()
