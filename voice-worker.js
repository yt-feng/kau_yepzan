// Dedicated, short-lived worker. No access to the mic or learner storage.
importScripts('voice-score.js?v=mic1');
let ort, graph;
async function embed(row){
  if(!ort){
    ort=await import('./assets/voice/ort/ort.wasm.min.mjs');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=new URL('./assets/voice/ort/',self.location.href).href;
  }
  if(!graph){
    const response=await fetch('./assets/voice/features.onnx');
    if(!response.ok)throw Error('model');
    graph=await ort.InferenceSession.create(await response.arrayBuffer(),{executionProviders:['wasm']});
  }
  const {features}=await graph.run({pcm:new ort.Tensor('float32',row.signal,[1,1,row.signal.length])});
  return features.data;
}
async function assess({pcm,reference,variants=[],segments,surah,ayah}){
  const sample=VoiceScore.trim(pcm);
  if(!sample)return {reliable:false,results:[]};
  if(surah){
    if(!self.TilawaAnalyzer)importScripts('tilawa-analyzer.js?v=mic1');
    const progress=fraction=>postMessage({fraction});
    const judged=await TilawaAnalyzer.analyze({pcm,sampleRate:16000,surah,ayah,
      words:segments.map(s=>s.word),progress});
    if(!judged.reliable)return judged;
    const verified=judged.results.filter(r=>r.status!=='unknown');
    const correct=verified.filter(r=>r.status==='match').length;
    return {...judged,score:Math.round(100*correct/verified.length),correct,verified:verified.length,recitation:true};
  }
  const options=segments.length===1?[reference,...variants.slice(0,2)]:[reference];
  let best={reliable:false,results:[]},mine;
  for(const [i,example] of options.entries()){
    const model=VoiceScore.trim(example);
    if(!model||sample.length/model.length>2.65||sample.length/model.length<.4)continue;
    mine??=await embed(sample);
    postMessage({fraction:(i+1)/(options.length+1)});
    const spans=i?[{start:0,end:example.length/16000}]:segments;
    const result=VoiceScore.evaluate(await embed(model),mine,model,sample,spans);
    if(result.reliable&&result.score>(best.score??0))best=result;
    if(best.score>=95)break;
  }
  return best;
}
self.onmessage=async event=>{
  try{postMessage({result:await assess(event.data)});}
  catch(error){
    if(self.location.protocol==='file:')console.error(error);
    postMessage({error:true});
  }
};
