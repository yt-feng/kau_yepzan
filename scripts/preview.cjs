// Local, read-only preview. Byte ranges let mobile players jump to a cue.
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const mime={
  xml:'application/xml; charset=utf-8',webmanifest:'application/manifest+json',txt:'text/plain; charset=utf-8',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  svg:'image/svg+xml',jpg:'image/jpeg',webp:'image/webp',png:'image/png',woff2:'font/woff2',ttf:'font/ttf',
  vtt:'text/vtt; charset=utf-8',mp4:'video/mp4',mp3:'audio/mpeg',json:'application/json',pdf:'application/pdf',gz:'application/gzip'
};
const port=Number(process.argv[2]||8628);
http.createServer((req,res)=>{
  const reject=status=>{res.writeHead(status);res.end();};
  if(!['GET','HEAD'].includes(req.method))return reject(405);
  let name;
  try {name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';}
  catch {return reject(400);}
  if(/^(?:ar|en)\/(?:mandarin|dictionary|translate|watch)\/(?:[a-z0-9-]+\/)?(?:index\.html)?$/.test(name)){
    if(name.endsWith('/'))name+='index.html';
  }else if(!/^(?:(?:assets|pdfs)\/(?:[\w.-]+\/)*)?[\w-][\w .-]*$/.test(name)||name.includes('..'))return reject(404);
  const type=mime[path.extname(name).slice(1)];
  const file=path.join(root,name);
  if(!type||!fs.existsSync(file)||!fs.realpathSync(file).startsWith(root+path.sep)||!fs.statSync(file).isFile())return reject(404);
  const size=fs.statSync(file).size;
  let start=0,end=size-1;
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  res.setHeader('Accept-Ranges','bytes');
  res.setHeader('Content-Type',type);
  res.setHeader('Cache-Control','no-cache');
  if(range){
    start=Number(range[1]);
    if(range[2])end=Math.min(end,Number(range[2]));
    if(start>end){res.setHeader('Content-Range','bytes */'+size);return reject(416);}
    res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
    res.statusCode=206;
  }
  res.setHeader('Content-Length',end-start+1);
  if(req.method==='HEAD'||!size)return res.end();
  const stream=fs.createReadStream(file,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('tiktalk preview · http://127.0.0.1:'+port+'/'));
