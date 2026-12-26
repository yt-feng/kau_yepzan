// One declared Hafs ayah at a time. SDK and acoustic verifier (MIT):
// https://github.com/yazinsai/tilawa/tree/main/packages/tilawa-core
// @tilawa/core 3.0.0, schema 1, tilawa-hafs-v6-45. Distinguish tracker
// coverage from a pronunciation finding. See QuranMB https://arxiv.org/abs/2506.07722
// and phoneme + articulation assessment https://arxiv.org/abs/2509.00094.
// The thresholds below are conservative product gates, not test-set accuracy.
(function(root){
  'use strict';
  const load=()=>import('./assets/voice/tilawa.mjs');
  const unknown=index=>({index,status:'unknown'});
  const abstain=words=>({reliable:false,results:words.map((_,i)=>unknown(i))});
  function check(signal){
    if(signal?.aborted)throw new DOMException('Stopped','AbortError');
  }

  // Compare only for *indexing*. Never rewrite either displayed text.
  // Uthmani and imla'i differ e.g. ٱ vs ا, ى vs ي and superscript alif.
  function sameWords(words,reference){
    if(!reference||words.length!==reference.length)return false;
    const key=s=>s.normalize('NFD').replace(/[\p{M}\u0640\u06D6-\u06ED]/gu,'')
      .replace(/ٱ/g,'ا').replace(/ى/g,'ي');
    return words.every((w,i)=>{
      if(typeof w!=='string'||!w.trim()||/\s/.test(w))return false;
      const a=key(w), b=key(reference[i]);
      if(!/[\u0621-\u064A]/u.test(a))return false;
      if(a===b)return true;
      // Only accept spelling differences around alifs, seats of hamza and
      // long vowels when there is a shared consonantal skeleton.
      const consonants=s=>s.replace(/[ءاوي]/g,'');
      return consonants(a).length>=2&&consonants(a)===consonants(b);
    });
  }

  // Reject truncated, silent, non-finite or severely clipped takes before
  // importing the SDK. Measure AC energy; DC offset is not speech.
  function usable(pcm,rate,count){
    if(!pcm||!Number.isInteger(rate)||rate<8000||rate>192000||
        pcm.length<rate*Math.max(.35,count*.10))return false;
    let voiced=0,clipped=0;
    const step=Math.round(rate/50);
    for(let i=0;i+step<=pcm.length;i+=step){
      let sum=0,sq=0;
      for(let j=i;j<i+step;j++){
        const v=pcm[j];
        if(!Number.isFinite(v))return false;
        sum+=v;sq+=v*v;
        if(Math.abs(v)>=.998)clipped++;
      }
      if(sq/step-(sum/step)**2>4e-6)voiced++;
    }
    return voiced>=Math.max(10,count*4)&&clipped<pcm.length*.02;
  }

  // Show only a single, isolatable contrast. A whole encoded word can include
  // contextual assimilation and is NOT a learner-facing transliteration.
  const roman={ء:'ʾ',ه:'h',ع:'ʿ',ح:'ḥ',غ:'gh',خ:'kh',ق:'q',ك:'k',ج:'j',ش:'sh',
    ي:'y',ض:'ḍ',ل:'l',ر:'r',ن:'n',م:'m',ت:'t',د:'d',ط:'ṭ',س:'s',ز:'z',
    ص:'ṣ',ث:'th',ذ:'dh',ظ:'ẓ',ف:'f',ب:'b',و:'w',a:'a',i:'i',u:'u',ā:'ā',ī:'ī',ū:'ū'};
  const folded={'ɫ':'ل','ʀ':'ر','ŋ':'ن','ɱ':'م',Q:'ق',T:'ط',B:'ب',J:'ج',D:'د'};
  function contrast(event){
    if(!/^(consonant_|short_vowel|long_vowel|vowel_length)/.test(event.errorClass))return {};
    const fold=s=>Array.from(s||'',c=>folded[c]||c);
    const a=fold(event.expected), b=fold(event.observed);
    if(a.length!==b.length)return {};
    const diff=a.map((v,i)=>v===b[i]?-1:i).filter(i=>i>=0);
    if(diff.length!==1)return {};
    const [i]=diff;
    const expected=roman[a[i]],observed=roman[b[i]];
    return expected&&observed?{expected,observed}:{};
  }
  function summarize({surah,ayah,words},events){
    const n=words.length, locked=new Set(), findings=new Map();
    const same=r=>r?.surah===surah&&r.ayah===ayah&&Number.isInteger(r.word)&&r.word>0&&r.word<=n;
    let unresolved=true, outside=false;
    for(const event of events){
      if(event.type==='checker'){
        // Provisional alerts can be resolved by the end-of-take verifier.
        findings.set(event.id,event);
        continue;
      }
      if(event.type!=='position')continue;
      for(const r of event.withdrawn||[])if(same(r))locked.delete(r.word);
      unresolved=true;
      if(event.state!=='locked'||event.hold||event.spanHold)continue;
      const best=event.observed?.[0];
      if(!best||!(best.confidence>=.35)||!(best.per<=.2))continue;
      if(n===1&&!(best.confidence>=.8&&best.per<=.05))continue;
      if(!same(best.word)){outside=true;continue;}
      if(!same(best.span?.start)||!same(best.span.end)||best.span.end.word!==best.word.word||
        best.span.start.word>best.word.word)continue;
      const first=best.span.start.word, last=best.word.word;
      // A first lock often covers the opening two words. Never infer that a
      // gap in an established run was spoken merely because it was expected.
      if(!locked.size&&best.confidence>=.6&&best.per<=.1){
        for(let i=first;i<last;i++)locked.add(i);
      }
      locked.add(last);
      unresolved=false;
    }
    if(outside||unresolved||!locked.size||locked.size<Math.ceil(n*.6))return abstain(words);
    const results=words.map((_,i)=>locked.has(i+1)?{index:i,status:'match'}:unknown(i));
    for(const event of findings.values()){
      if(!same(event.location)||event.state==='resolved')continue;
      const index=event.location.word-1;
      if(results[index].status==='retry')continue;
      const reason=event.errorClass;
      if(reason==='skipped_passage')return abstain(words);
      // An insertion belongs *between* words. Do not accuse its neighbour.
      if(event.state!=='confirmed'||!(event.confidence>=.6)||!reason||reason==='added_word'){
        results[index]=unknown(index);
        continue;
      }
      if(locked.has(index+1)||reason==='omitted_word'||reason==='wrong_word'){
        results[index]={index,status:'retry',reason,...contrast(event)};
      }
    }
    const judged=results.filter(x=>x.status!=='unknown').length;
    if(judged<Math.ceil(n*2/3)||!locked.has(n)||!locked.has(1))return abstain(words);
    return {results,reliable:true};
  }

  function createAnalyzer(importSDK=load){
    let engine,queue=Promise.resolve();
    async function run(input){
      const {pcm,sampleRate,surah,ayah,words,signal,progress}=input;
      check(signal);
      if(!Number.isInteger(surah)||surah<1||surah>114||!Number.isInteger(ayah)||ayah<1||
        !words.length||!usable(pcm,sampleRate,words.length))return abstain(words);
      const {createTilawa,referenceWords}=await importSDK();
      check(signal);
      if(!sameWords(words,referenceWords(surah,ayah)))return abstain(words);
      let done=0;
      const report=value=>{
        if(!signal?.aborted&&value>done){done=value;progress?.(value);}
      };
      const base=new URL('/assets/voice/',root.location?.href||'https://tiktalk.ac/').href;
      engine ||= await createTilawa({
        assetBase:base,wasmPaths:base+'ort/',threads:1,providers:['wasm'],
        signal,telemetry:false,recordEvidence:false,
        onProgress:p=>report(p.stage==='model' ? .54*p.fraction : p.stage==='warmup' ? .54+.06*p.fraction : 0)
      });
      check(signal);report(.6);
      const session=engine.startMemorization({surah,fromAyah:ayah,toAyah:ayah},{
        pronunciation:true,countSelfCorrections:false,minConfidence:.6,confirm:{after:'next-word'}
      });
      const events=[];
      try{
        if(session.passage?.from.word!==1||session.passage.to.word!==words.length)return abstain(words);
        session.subscribe(event=>events.push(event));
        const size=Math.round(.30*sampleRate);
        for(let i=0;i<pcm.length;i+=size){
          check(signal);
          await session.pushAudio(pcm.subarray(i,i+size),sampleRate);
          report(.6+.34*Math.min(1,(i+size)/pcm.length));
        }
        check(signal);
        await session.end();
        check(signal);
        const assessment=summarize(input,events);
        report(1);
        return assessment;
      }finally{session.dispose();}
    }
    // Share only the model. One session per utterance, no recording storage.
    function analyze(input){
      const result=queue.then(()=>run(input));
      queue=result.then(()=>{},()=>{});
      return result;
    }
    return {analyze,async dispose(){await queue;await engine?.dispose();engine=null;}};
  }
  const api=createAnalyzer();
  if(typeof module==='object'&&module.exports)module.exports={...api,createAnalyzer,summarize,sameWords};
  else root.TilawaAnalyzer=api;
})(globalThis);
