// Run unprivileged after a build. Publish only hashed public JS and CSS.
const fs = require('node:fs');
const zlib = require('node:zlib');
const path = require('node:path');
const source = '.next-build/static/chunks';
const target = '/var/cache/guidebook-assets/_next/static/chunks';
fs.mkdirSync(target, {recursive:true});
function publish(name, data) {
  const file = path.join(target,name);
  fs.writeFileSync(file+'.tmp',data,{mode:0o644});
  fs.renameSync(file+'.tmp',file);
}
for (const item of fs.readdirSync(source,{withFileTypes:true})) {
  if (!item.isFile() || !/^[a-zA-Z0-9_-]{8,}\.(js|css)$/.test(item.name)) continue;
  const data = fs.readFileSync(path.join(source,item.name));
  const file = path.join(target,item.name);
  if (fs.existsSync(file+".br") && fs.existsSync(file) && fs.readFileSync(file).equals(data)) continue;
  const br = zlib.brotliCompressSync(data,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:8}});
  if (!zlib.brotliDecompressSync(br).equals(data)) throw Error(item.name);
  publish(item.name, data);
  publish(item.name+'.br',br);
}
