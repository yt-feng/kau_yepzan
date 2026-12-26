// Exercise the shipped worker message handler against public examples on CI.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {readFile}=require('node:fs/promises');
const {pathToFileURL,fileURLToPath}=require('node:url');
if(process.env.GITHUB_ACTIONS!=='true')throw Error('Use a hosted runner');
globalThis.window=globalThis;
require('../../arabic-shorts-data.js');
delete globalThis.window;
// ORT uses a browser's location.origin for remote imports. On Node a
// file: URL has a literal "null" origin, so keep the file URL on self only.
globalThis.self={location:pathToFileURL(process.cwd()+'/voice-worker.js')};
globalThis.fetch=async url=>{
  const path=fileURLToPath(new URL(url,self.location));
  assert.ok(path.startsWith(process.cwd()+'/assets/voice/'));
  assert.match(path,/\.(onnx|wasm)$/);
  const type=path.endsWith('.wasm')?'application/wasm':'application/octet-stream';
  return new Response(await readFile(path),{headers:{'Content-Type':type}});
};
globalThis.importScripts=name=>{
  assert.match(name,/^voice-score\.js/);
  globalThis.VoiceScore=require('../../voice-score.js');
};
require('../../voice-worker.js');
function part(id,tempo=1){
  const c=ArabicShorts.find(x=>x.id===id);
  const buf=execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(c.start),
    '-i','assets/arabic/shorts/'+id+'.mp4','-t',String((c.end-c.start)/tempo),
    '-vn','-af','atempo='+tempo,'-ac','1','-ar','16000','-f','f32le','pipe:1']);
  return new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4);
}
(async()=>{
  for(const [id,second,other] of [['D02','D05','D07'],['D01','D04','D07'],['D07','D10','D02']]){
    const reference=part(id),variants=[part(second)],segments=[{start:0,end:reference.length/16000}];
    for(const [label,pcm,match] of [['different rendition at 85% speed',part(second,.85),true],
      ['unrelated',part(other),false],['silence',new Float32Array(16000),false]]){
      let answer;
      globalThis.postMessage=value=>{if(!value.fraction)answer=value;};
      await self.onmessage({data:{reference,variants,segments,pcm}});
      assert.ok(answer?.result,'no assessment returned');
      const {score,reliable}=answer.result;
      console.log('Worker',id,label,score,reliable);
      assert.equal(!!(reliable&&score>=74),match);
    }
  }
})();
