// Usage after npm install --ignore-scripts --prefix /tmp/tiktalk-tools \
//   ts-fsrs@6.0.1 hanzi-writer@3.7.3 hanzi-writer-data@2.0.1 pinyin-pro@3.29.5
// node scripts/build_study_assets.cjs /tmp/tiktalk-tools/node_modules
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const src = process.argv[2], dest = path.join(__dirname, '../assets');
for (const target of ['vendor','strokes']) fs.mkdirSync(path.join(dest,target), {recursive:true});
for (const [p, file, name] of [
  ['pinyin-pro','dist/index.js','pinyin'],
  ['hanzi-writer','dist/hanzi-writer.min.js','writer'],
  ['ts-fsrs','dist/index.umd.js','fsrs']
]) {
  fs.copyFileSync(path.join(src,p,file),path.join(dest,'vendor',name+'.js'));
  fs.copyFileSync(path.join(src,p,'LICENSE'),path.join(dest,'vendor',name+'-LICENSE.txt'));
}
const folder=path.join(src,'hanzi-writer-data');
fs.copyFileSync(path.join(folder,'ARPHICPL.TXT'),path.join(dest,'strokes','ARPHICPL.TXT'));
fs.copyFileSync(path.join(src,'hanzi-writer','COPYING.md'),path.join(dest,'strokes','COPYING.md'));
const groups=Array.from({length:256},()=>[]);
for(const file of fs.readdirSync(folder).sort()){
  const ch=file.slice(0,-5);
  if(!file.endsWith('.json') || Array.from(ch).length !== 1) continue;
  const data=fs.readFileSync(path.join(folder,file),'utf8');
  if (!JSON.parse(data).strokes?.length) continue;
  groups[ch.codePointAt(0)%256].push(JSON.stringify(ch)+':'+data);
}
for(const [index,entries] of groups.entries()){
  const meta='"_notice":"Original glyph JSON, grouped and compressed on 2026-12-12 by TikTalk. © 1999 Arphic Technology Co., Ltd., © 2016 Shaunak Kishore. Arphic Public License in ARPHICPL.TXT. No warranty."';
  const chunk='{'+[meta,...entries].join(',')+'}';
  fs.writeFileSync(path.join(dest,'strokes',index+'.gz'),zlib.gzipSync(chunk,{level:9}));
}
console.log(groups.flat().length, 'characters');
