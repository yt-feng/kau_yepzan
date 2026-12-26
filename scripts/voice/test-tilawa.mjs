// CI only. Run the deployed browser bundle and plain WASM against actual
// public reference clips, never against a learner's microphone or recordings.
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

if(process.env.GITHUB_ACTIONS!=='true')throw Error('Run the acoustic test on a GitHub-hosted runner.');
const require=createRequire(import.meta.url);
const root=new URL('../../',import.meta.url);
const assets=new URL('assets/voice/',root);
const bundle=await import(new URL('tilawa.mjs',assets));
const {createAnalyzer}=require('../../tilawa-analyzer.js');
globalThis.window=globalThis;
require('../../quran-catalog.js');
require('../../quran-reels.js');
delete globalThis.window;
const modelPaths=[];
globalThis.fetch=async (url,options)=>{
  assert.ok(!options?.method||options.method==='GET');
  const href=String(url);
  const file=href.startsWith(assets.href)?new URL(href):new URL(new URL(href).pathname.slice(1),root);
  assert.ok(file.href.startsWith(assets.href),'unrecognized voice asset');
  assert.match(file.pathname,/\.(?:onnx|wasm)$/);
  modelPaths.push(file.pathname);
  const data=await readFile(file);
  return new Response(data,{headers:{'Content-Length':String(data.byteLength),'Content-Type':file.pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream'}});
};
const analyzer=createAnalyzer(async()=>({
  referenceWords:bundle.referenceWords,
  async createTilawa(opts){
    assert.equal(opts.telemetry,false);
    const engine=await bundle.createTilawa({...opts,wasmPaths:new URL('ort/',assets).href});
    console.log('Backend',engine.model.backend,engine.model.id,engine.model.verifier?.id);
    return {
      dispose:()=>engine.dispose(),
      startMemorization(range,policy){
        const session=engine.startMemorization(range,policy);
        session.subscribe(e=>{
          if(e.type==='position')console.log('Position',e.state,e.observed[0]?.word,e.observed[0]?.span.start.word,e.observed[0]?.confidence,e.observed[0]?.per);
          if(e.type==='checker')console.log('Checker',e.state,e.location,e.errorClass,e.confidence);
        });
        return session;
      }
    };
  }
}));
function lesson(surah,ayah){
  const chapter=QuranCatalog.find(x=>x.id===String(surah));
  assert.match(chapter.audio,/^assets\/quran\/AA-\d+\.mp3$/);
  const cue=chapter.cues.find(c=>c.n===ayah);
  const buffer=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-ss',String(cue.start),'-i',
    fileURLToPath(new URL(chapter.audio,root)),'-t',String(cue.end-cue.start),'-vn','-ac','1','-ar','16000','-f','f32le','pipe:1']);
  const pcm=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.length/4);
  return {surah,ayah,words:cue.ar.trim().split(/\s+/),sampleRate:16000,pcm};
}
try{
  const clips=[lesson(94,5),lesson(1,2),lesson(105,1)];
  let supported=0;
  for(const clip of clips){
    const assessment=await analyzer.analyze(clip);
    console.log('Reference',clip.surah,clip.ayah,JSON.stringify(assessment));
    if(assessment.reliable&&assessment.results.filter(x=>x.status==='match').length>=2)supported++;
  }
  assert.ok(supported>0,'expected the WASM model to match at least one reference recording');
  assert.equal(modelPaths.filter(x=>x.endsWith('.onnx')).length,2);
  const other=await analyzer.analyze({...clips[0],pcm:clips[1].pcm});
  console.log('Different passage',JSON.stringify(other));
  assert.equal(other.reliable,false,'unrelated chapter should not receive a pronunciation score');
}finally{await analyzer.dispose();}

