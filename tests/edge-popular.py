import datetime
import json
import runpy
import tempfile

module = runpy.run_path('deploy/guidebook-popular.py')
hero = module['Hero']()
img = '/_next/image?url=https%3A%2F%2Fcentral-asia.live%2Fuploads%2Fhero.jpg&amp;w=750&amp;q=60'
hero.feed(f'<link rel="preload" as="image" imageSrcSet="{img.replace("central-asia.live","other.example")} 750w, {img} 750w">')
assert hero.urls == {'750':img.replace('&amp;','&')}
base = dict(traffic_class='browser_or_other', host='central-asia.live', fetch_dest='document',
            status=200, method='GET', uri='/en/places/lake', timestamp='2026-01-01T00:00:00+00:00')
with tempfile.TemporaryFile() as stream:
    for opts in [{},{},{'prefetch':True},{'internal':True},{'cache':'BYPASS'},
                 {'traffic_class':'claimed_crawler'},{'uri':'/admin/login'},{'uri':'/en/places/../admin'},
                 {'timestamp':'2025-12-31T01:00:00+00:00'}]:
        stream.write((json.dumps({**base,**opts})+'\n').encode())
    stream.flush()
    assert module['popular'](stream,1767225600)==[('/en/places/lake',2)]
