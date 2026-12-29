const http = require('node:http');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fonts = require('../src/lib/preloadFonts.cjs');
require('../scripts/early-hints.cjs');

test('103 uses only the public document fonts and leaves the final response intact', async t => {
  const server = http.createServer((req, res) => res.end('ok'));
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  async function read(path, headers = {}, method = 'GET') {
    const hints = [];
    const body = await new Promise((resolve,reject) => {
      const req = http.request({
        host:'127.0.0.1',port:server.address().port,path,method,
        headers:{'sec-fetch-dest':'document','sec-fetch-mode':'navigate',...headers}
      }, res => {
        let text = '';
        res.on('data',chunk => { text += chunk; });
        res.on('end',()=>resolve(text));
      });
      req.on('information',info=>hints.push(info));
      req.on('error',reject);
      req.end();
    });
    assert.equal(body,method==='HEAD'?'':'ok');
    return hints;
  }
  for (const [lang,count] of [['en',2],['ru',2],['kg',3]]) {
    const hints = await read('/'+lang+'/places/bishkek-city?ref=test');
    assert.equal(hints.length,1);
    assert.equal(hints[0].statusCode,103);
    assert.equal(fonts(lang).length,count);
    for (const file of fonts(lang)) {
      assert.ok(fs.existsSync('public/fonts/'+file));
      assert.ok(hints[0].headers.link.includes('/fonts/'+file+'>'));
    }
  }
  for (const path of ['/ae','/admin/analytics','/api/auth/session','/en/trip','/en/login']) {
    assert.deepEqual(await read(path),[]);
  }
  for (const headers of [{rsc:'1'},{purpose:'prefetch'},{authorization:'test'},
    {cookie:'__Secure-authjs.session-token=test'},{cookie:'token=test'},
    {'sec-fetch-dest':'empty'},{'next-router-prefetch':'1'}]) {
    assert.deepEqual(await read('/en',headers),[]);
  }
  for (const method of ['POST','HEAD']) assert.deepEqual(await read('/en',{},method),[]);
});
