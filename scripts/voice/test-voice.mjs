// Hosted runner only. Test the actual ORT Web WASM graph with public examples.
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import ort from '../../assets/voice/ort/ort.wasm.min.mjs';
import S from '../../voice-score.js';
if(process.env.GITHUB_ACTIONS!=='true')throw Error('Use a hosted runner');
globalThis.window=globalThis;
await import('../../arabic-shorts-data.js');
delete globalThis.window;
ort.env.wasm.wasmPaths=new URL('../../assets/voice/ort/',import.meta.url).href;
ort.env.wasm.numThreads=1;
const graph=await ort.InferenceSession.create(await readFile('assets/voice/features.onnx'),{executionProviders:['wasm']});
async function get(id,tempo=1){
  const c=ArabicShorts.find(x=>x.id===id);
  const args=c?['-ss',String(c.start),'-i','assets/arabic/shorts/'+id+'.mp4','-t',String((c.end-c.start)/tempo)]:
    ['-i','assets/'+(id.startsWith('A')?'listening':'chinese')+'/'+id+'.mp3'];
  const buf=execFileSync('ffmpeg',['-nostdin','-v','error',...args,'-vn','-af','atempo='+tempo,'-ac','1','-ar','16000','-f','f32le','pipe:1']);
  const pcm=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4);
  const cut=S.trim(pcm);
  if(!cut)throw Error('Unusable reference: '+id);
  const {features}=await graph.run({pcm:new ort.Tensor('float32',cut.signal,[1,1,cut.signal.length])});
  return {values:features.data,cut};
}
for(const [id,list] of [['D02',['D05','D01','D07','D12']],['D01',['D04','D08','D07','D05']],['D07',['D10','D04','D02']],['A010',['A011','A013']],['E06',['E08','C01']]]){
  const a=await get(id);
  for(const other of [id,'tempo',...list]){
    const b=other==='tempo'?await get(id,.85):await get(other);
    const out=S.evaluate(a.values,b.values,a.cut,b.cut,[{start:0,end:a.cut.end}]);
    console.log('alignment',id,other,out.score,out.results[0]?.similarity);
    if(other===id)assert(out.score>=95&&out.reliable);
    if(other==='tempo')assert(out.score>45);
  }
}
await graph.release();
