// Event fixtures model @tilawa/core 3.0.0 schema 1. No audio inference here.
// The real browser WASM check runs separately on GitHub Actions.
const test=require('node:test');
const assert=require('node:assert/strict');
const {createAnalyzer,summarize,sameWords}=require('../tilawa-analyzer.js');
const words=['فَإِنَّ','مَعَ','الْعُسْرِ','يُسْرًا'];
const reference=['فَإِنَّ','مَعَ','ٱلْعُسْرِ','يُسْرًا'];
const sample={surah:94,ayah:5,words,sampleRate:16000,
  pcm:Float32Array.from({length:16000},(_,i)=>i%32<16?.1:-.1)};
const ref=word=>({surah:94,ayah:5,word});
const lock=(n,confidence=.99,start=1)=>({type:'position',state:'locked',expected:ref(n),
  observed:[{word:ref(n),confidence,per:.01,span:{start:ref(start),end:ref(n)}}]});
const issue=(id,n,state='confirmed',extra={})=>({type:'checker',state,id,location:ref(n),
  errorClass:'consonant_ain_hamza',expected:'مaعa',observed:'مaءa',confidence:.91,...extra});
const full=[lock(2),lock(3),lock(4)];
const statuses=results=>results.map(x=>x.status);
function abstains(result){
  assert.equal(result.reliable,false);
  assert.ok(result.results.every(x=>x.status==='unknown'));
}

test('Tilawa aligns by ayah and word, not character position in the two Quran scripts',()=>{
  assert.ok(sameWords(words,reference));
  assert.ok(sameWords(['لِي','الْعَالَمِينَ'],['لِى','ٱلْعَـٰلَمِينَ']));
  assert.ok(!sameWords(words,reference.slice(1)));
  assert.ok(!sameWords([words[1],words[0],...words.slice(2)],reference));
  assert.ok(!sameWords(['مَعَ الْعُسْرِ'],['مَعَالْعُسْرِ']));
  assert.ok(!sameWords(['maʿa'],['مَعَ']));
  assert.ok(!sameWords(words,null));
});

test('Only final confirmed findings become retries. Uncertain and provisional are not matches.',()=>{
  const result=summarize(sample,[...full,issue('a',2,'suspected'),issue('a',2),
    issue('b',1,'suspected'),issue('b',1,'resolved'),issue('c',3,'uncertain')]);
  assert.equal(result.reliable,true);
  assert.deepEqual(statuses(result.results),['match','retry','unknown','match']);
  assert.deepEqual(result.results[1],{index:1,status:'retry',reason:'consonant_ain_hamza',expected:'ʿ',observed:'ʾ'});
  for(const event of [issue('b',2,'suspected'),issue('b',2,'confirmed',{confidence:.25}),
    issue('b',2,'confirmed',{errorClass:'added_word'})]){
    assert.equal(summarize(sample,[...full,event]).results[1].status,'unknown');
  }
  const uncertain=summarize(sample,[...full,issue('a',2),issue('a',2,'uncertain')]);
  assert.equal(uncertain.results[1].status,'unknown');
  const recovered=summarize(sample,[...full,issue('a',2,'suspected'),issue('a',2,'resolved')]);
  assert.deepEqual(statuses(recovered.results),['match','match','match','match']);
});

test('A partial lock, ambiguous ending, wrong passage, held span or withdrawn word cannot score a take',()=>{
  for(const events of [[],[lock(1),lock(2)],[lock(3,1,2),lock(4,.99,2)],
    [lock(4,.1)],[...full,{type:'position',state:'lost'}],
    [...full,{...lock(4),spanHold:true}],[...full,{...lock(3),hold:'start'}],
    [...full,{...lock(4),withdrawn:[ref(1)]}],
    [...full,issue('s',2,'confirmed',{errorClass:'skipped_passage'})],
    [...full,{...lock(4),observed:[{...lock(4).observed[0],word:{...ref(4),ayah:6}}]}],
    [...full,issue('a',2,'uncertain'),issue('b',3,'uncertain')]]){
    abstains(summarize(sample,events));
  }
  abstains(summarize({...sample,words:[words[0]]},[lock(1,.4)]));
  const other=issue('elsewhere',2,'confirmed',{location:{...ref(2),ayah:6}});
  assert.deepEqual(statuses(summarize(sample,[...full,other]).results),['match','match','match','match']);
});

test('Later cumulative spans do not invent evidence for an unobserved word',()=>{
  const events=[lock(1),lock(3),lock(4)];
  assert.deepEqual(statuses(summarize(sample,events).results),['match','unknown','match','match']);
  const omission=issue('x',2,'confirmed',{errorClass:'omitted_word'});
  assert.deepEqual(summarize(sample,[...events,omission]).results[1],{index:1,status:'retry',reason:'omitted_word'});
  const multiple=issue('x',2,'confirmed',{observed:'مiءu'});
  assert.equal(summarize(sample,[...full,multiple]).results[1].observed,undefined);
});

function fixture(options={}){
  const stats={loads:0,stops:0,ends:0,disposes:0,pushes:0};
  const api=createAnalyzer(async()=>({
    referenceWords:()=>reference,
    async createTilawa(opts){
      stats.loads++;
      assert.equal(opts.telemetry,false);
      assert.equal(opts.recordEvidence,false);
      assert.equal(opts.threads,1);
      assert.ok(opts.wasmPaths.endsWith('/assets/voice/ort/'));
      opts.onProgress({stage:'model',fraction:.6});opts.onProgress({stage:'warmup',fraction:1});
      return {
        startMemorization(range,policy){
          assert.deepEqual(range,{surah:94,fromAyah:5,toAyah:5});
          assert.equal(policy.pronunciation,true);
          let emit;
          return {
            passage:{from:ref(1),to:ref(options.count||4)},
            subscribe(fn){emit=fn;},
            async pushAudio(audio,rate){
              stats.pushes++;
              assert.ok(audio.length>0&&audio.length<=4800);assert.equal(rate,16000);
              options.push?.();
            },
            async end(){stats.ends++;for(const event of [...full,issue('a',2)])emit(event);},
            dispose(){stats.stops++;}
          };
        },
        async dispose(){stats.disposes++;}
      };
    }
  }));
  return {api,stats};
}

test('Silence, DC offset, clipping, corrupt audio and mismatched reference skip inference',async()=>{
  const {api,stats}=fixture();
  for(const pcm of [new Float32Array(16000),sample.pcm.slice(0,400),sample.pcm.map(()=>.2),
    sample.pcm.map(v=>10*v),sample.pcm.map(()=>NaN)])abstains(await api.analyze({...sample,pcm}));
  abstains(await api.analyze({...sample,words:words.slice(1)}));
  assert.equal(stats.loads,0);
  const wrong=fixture({count:5});
  abstains(await wrong.api.analyze(sample));
  assert.equal(wrong.stats.pushes,0);
  assert.equal(wrong.stats.stops,1);
});

test('Declared-session lifecycle drains final events, reuses only the engine and reports monotonic progress',async()=>{
  const {api,stats}=fixture(),values=[];
  const assessment=await api.analyze({...sample,progress:p=>values.push(p)});
  assert.deepEqual(statuses(assessment.results),['match','retry','match','match']);
  assert.deepEqual(values,[...values].sort((a,b)=>a-b));
  assert.equal(values.at(-1),1);
  await api.analyze(sample);
  await api.dispose();
  assert.deepEqual(stats,{loads:1,ends:2,stops:2,disposes:1,pushes:8});
});

test('Cancelling one shot stops further pushes and releases the session without assigning a score',async()=>{
  const control=new AbortController();
  const {api,stats}=fixture({push:()=>control.abort()});
  await assert.rejects(api.analyze({...sample,signal:control.signal}),{name:'AbortError'});
  assert.equal(stats.pushes,1);
  assert.equal(stats.ends,0);
  assert.equal(stats.stops,1);
  await assert.rejects(api.analyze({...sample,signal:control.signal}),{name:'AbortError'});
  assert.equal(stats.pushes,1);
});

