// All waveform data belongs to one open practice dialog. Workers receive
// samples in memory and only request the same-origin model files.
(function(root){
  'use strict';
  const hz=16000;
  function mono(buffer){
    const samples=buffer.getChannelData(0);
    return resample(samples,buffer.sampleRate);
  }
  function resample(samples,rate){
    if(rate===hz)return samples.slice();
    const ratio=rate/hz,pcm=new Float32Array(Math.floor(samples.length/ratio));
    for(let i=0;i<pcm.length;i++){
      const start=Math.floor(i*ratio),end=Math.max(start+1,Math.floor((i+1)*ratio));
      let sum=0;
      for(let j=start;j<end;j++)sum+=samples[j];
      pcm[i]=sum/(end-start);
    }
    return pcm;
  }
  const words=s=>s.trim().split(/\s+/);
  function segments(o,length){
    const aligned=root.VoiceTiming?.[o.key];
    if(aligned?.length>1&&aligned.every(e=>e.start>=0&&e.start<e.end&&e.end<=length+.15))return aligned;
    const tokens=words(o.text);
    if(o.surah&&tokens.length===o.times?.length&&o.times.every((v,i)=>v>=0&&v/1000<length&&(!i||v>o.times[i-1]))){
      return tokens.map((word,i)=>({word,latin:o.tokens[i]||'',start:i?o.times[i]/1000:0,end:o.times[i+1]/1000||length}));
    }
    // Only use per-word spans when supported by the reference. Tilawa can
    // still locate recitation words without a known seek offset.
    if(o.surah&&tokens.length>1)return tokens.map((word,i)=>({word,latin:o.tokens?.[i]||'',noSeek:true,start:0,end:length}));
    return [{word:o.text,latin:o.latin||'',start:0,end:length}];
  }
  function open(o){
    if(document.getElementById('voiceCoach'))return;
    const {tr,lang,icon}=root.tiktalk;
    const d=document.createElement('dialog');
    d.id='voiceCoach';
    d.setAttribute('aria-labelledby','vcTitle');
    const $=s=>d.querySelector(s);
    const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b;};
    const close=tr('Close','关闭','إغلاق');
    const again=tr('Listen to the example','听示范','استمع للنموذج');
    const idle=tr('Start recording','开始跟读','ابدأ التسجيل');
    const retry=tr('Try again','再读一次','حاول مجددًا');
    const unclear=tr('No clear match yet. Move closer and read the whole prompt in a quiet place. No score recorded.',
      '这次没听清，未计分。靠近麦克风，在安静的地方把目标读完整。','لم تتضح القراءة. اقترب من الميكروفون واقرأ النص كاملًا في مكان هادئ. لم تُحسب نتيجة.');
    const unavailable=tr('Could not load the comparison. Try again when online. No score recorded.','比对暂时不可用，请联网后重试。这次不计分。','تعذّرت المقارنة. تحقق من الاتصال وأعد المحاولة. لم تُحسب نتيجة.');
    const long=tr('Choose a shorter part first.','这句较长，先点一个词练。','اختر كلمة أقصر أولًا.');
    d.innerHTML=`<header><h2 id="vcTitle">${tr('AI read-along','AI 跟读','الترديد بالذكاء الاصطناعي')}</h2><button type="button" aria-label="${close}">×</button></header>
      <div id="vcTarget" dir="auto"></div><div id="vcLatin" dir="ltr"></div><div id="vcMeaning" dir="auto"></div>
      <div class="vc-actions"><button id="vcSample">${icon('sound')}${again}</button>
      <button id="vcMine" disabled>${tr('My recording','听自己','تسجيلي')}</button></div>
      <div id="vcPick"></div>
      <p id="vcStatus" role="status"></p><meter min="0" max="1" id="vcPower" hidden></meter>
      <button id="vcRecord">${idle}</button>
      <div id="vcFeedback"></div>
      <small id="vcInfo"></small>`;
    document.body.append(d);
    const rec=$('#vcRecord'),sample=$('#vcSample'),mine=$('#vcMine'),feedback=$('#vcFeedback'),pick=$('#vcPick');
    const info=$('#vcInfo'), meter=$('#vcPower'), status=s=>{$('#vcStatus').textContent=s;};
    $('#vcTarget').textContent=o.text;
    $('#vcLatin').textContent=o.latin||'';
    $('#vcMeaning').textContent=o.meaning||'';
    info.textContent=tr('Audio stays on your device and is discarded on close. First use downloads the model. Results are practice cues.',
      '录音只在本机比对，关闭即清除。首次使用会下载模型。结果仅作练习参考。',
      'يبقى التسجيل على جهازك ويُحذف عند الإغلاق. يُحمّل النموذج عند أول استخدام. النتيجة للتدريب فقط.');
    const Context=root.AudioContext||root.webkitAudioContext;
    let ac,reference,source,chunks=[],recording,stream,node,input,worker,limit,deadline,closed=false,epoch=0,state='ready';
    let target=-1,full=[],worklet,variants=[];
    // Accept a second rendition only for an exact short phrase, never
    // for longer examples that happen to teach the same vocabulary.
    async function decode(url,signal=controller.signal){
      const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok||closed)throw Error('reference');
      return mono(await ac.decodeAudioData(await response.arrayBuffer()));
    }
    async function word(clip){
      const signal=typeof AbortSignal.any==='function'&&typeof AbortSignal.timeout==='function'?
        AbortSignal.any([controller.signal,AbortSignal.timeout(7500)]):controller.signal;
      const pcm=await decode('assets/voice/words/'+clip.id+'.mp3',signal);
      if(Math.abs(pcm.length/hz-(clip.end-clip.start))>.15)throw Error('cut');
      return pcm;
    }
    async function alternative(clip){
      const alt=await word(clip);
      if(!closed)variants.push(alt);
    }
    async function example(){
      const clip=root.ArabicShorts?.find(x=>x.id===o.key&&x.ar===o.text&&x.start===o.from&&x.end===o.to);
      if(clip){
        try{return await word(clip);}
        catch(error){if(closed)throw error;}
      }
      // Older caches and unavailable cuts can still use the original clip.
      const data=await decode(o.url);
      return data.slice(Math.floor((o.from||0)*hz),o.to?Math.round(o.to*hz):undefined);
    }
    const controller=new AbortController();
    function silence(){
      if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}
    }
    function release(){
      clearTimeout(limit);clearTimeout(deadline);meter.hidden=true;
      stream?.getTracks().forEach(t=>t.stop());stream=null;
      if(node){node.port.onmessage=null;node.port.close();node.disconnect();node=null;}
      input?.disconnect();input=null;
      chunks=[];
      worker?.terminate();worker=null;
    }
    function paint(mode){
      state=mode;
      const busy=mode!=='ready';
      rec.disabled=!reference||mode==='processing'||mode==='stopping'||!can||mode==='loading';
      rec.textContent=mode==='live'?tr('Stop and check','读完了，帮我检查','توقّف وقارن'):
        mode==='pending'?tr('Cancel','取消','إلغاء'):mode==='processing'?tr('Comparing…','正在比对…','جارٍ المقارنة…'):recording?retry:idle;
      sample.disabled=busy||!reference;
      mine.disabled=busy||!recording;
      pick.querySelectorAll('button').forEach(b=>b.disabled=busy);
      if(!busy&&full.length&&target<0&&reference?.length>hz*18){
        rec.disabled=true;status(full.length>1&&!full[0].noSeek?long:
          tr('This recording is too long. Try a shorter one.','这段较长，暂不支持整句跟读。','هذا المقطع طويل. جرّب مقطعًا أقصر.'));
      }
    }
    function abort(msg=''){
      epoch++;silence();release();paint('ready');status(msg);
    }
    function cleanup(){
      if(closed)return;
      closed=true;
      controller.abort();abort();reference=recording=null;variants=[];
      ac?.close().catch(()=>{});
      d.remove();
    }
    function hide(){if(document.hidden&&reference){if(state==='ready')silence();else abort();}}
    document.addEventListener('visibilitychange',hide,{signal:controller.signal});
    root.addEventListener('pagehide',cleanup,{signal:controller.signal});
    d.onclose=cleanup;
    d.oncancel=()=>cleanup();
    $('header button').onclick=()=>{d.close();cleanup();};
    const can=!!(Context&&navigator.mediaDevices?.getUserMedia&&root.AudioWorkletNode&&root.Worker);
    d.showModal();
    function part(){
      if(target<0)return reference;
      return reference.slice(Math.floor(full[target].start*hz),Math.round(full[target].end*hz));
    }
    function play(pcm,start=0,end=pcm?.length/hz,speed=1){
      if(closed||state!=='ready'||!pcm||end<=start)return;
      silence();
      const from=Math.max(0,Math.floor(hz*start)),to=Math.min(pcm.length,Math.ceil(hz*end));
      if(to<=from)return;
      const buffer=ac.createBuffer(1,to-from,hz);
      buffer.copyToChannel(pcm.subarray(from,to),0);
      ac.resume().catch(()=>{});
      source=ac.createBufferSource();
      source.buffer=buffer;
      source.playbackRate.value=speed;
      source.connect(ac.destination);
      source.start();
    }
    sample.onclick=()=>play(part());
    mine.onclick=()=>play(recording);
    const allLabel=tr('Full line','整句','الجملة كاملة');
    function choose(i){
      silence();target=i;recording=null;feedback.replaceChildren();
      $('#vcTarget').textContent=i<0?o.text:full[i].word;
      $('#vcLatin').textContent=(i<0?o.latin:full[i].latin)||'';
      [...pick.querySelectorAll('button')].forEach((b,j)=>b.setAttribute('aria-pressed',j-1===i));
      status(i<0?'':tr('Practise just this word.','这次只读选中的词，不改变整句难度。','ردّد هذه الكلمة فقط.'));
      paint('ready');play(part());
    }
    async function prepare(){
      try{
        ac=new Context();
        const data=await example();
        if(closed)return;
        reference=data;
        if(reference.length<1200)throw Error();
        full=segments(o,reference.length/hz);
        if(can&&/^D(01|02|04|05|07|08|10)$/.test(o.key)){
          for(const clip of root.ArabicShorts||[]){
            if(clip.id!==o.key&&clip.ar===o.text&&clip.latin===o.latin)alternative(clip).catch(()=>{});
          }
        }
        if(full.length>1&&!full[0].noSeek){
          pick.append(button(allLabel,()=>choose(-1)));
          full.forEach((unit,i)=>pick.append(button(unit.latin||unit.word,()=>choose(i))));
          pick.firstChild.setAttribute('aria-pressed','true');
        }
        status(can?tr('Listen, then read aloud.','先听示范，再点开始跟读。','استمع ثم اقرأ بصوت واضح.'):
          tr('Recording needs a browser with microphone support.','请用支持麦克风的新版浏览器打开。','يلزم متصفّح يدعم الميكروفون.'));
        if(!can)rec.hidden=true;
        paint('ready');
      }catch{
        if(closed)return;
        status(tr('Example unavailable. Reopen to retry.','原声加载失败，请重新打开再试。','تعذر تحميل المثال، أعد المحاولة.'));
        rec.disabled=sample.disabled=true;
      }
    }
    function report(out){
      if(!out?.reliable||!Number.isFinite(out.score)){status(unclear);return;}
      const rows=target<0?full:[full[target]];
      const label=out.recitation?
        tr('Words tracked without a flagged issue ','未标出问题的词 ','كلمات لم تُرصد فيها ملاحظة ')+out.correct+' / '+out.verified:
        tr('Sound similarity ','原声相似度 ','تشابه الصوت ')+out.score+' / 100';
      status(label);
      const note=document.createElement('small');
      note.textContent=out.recitation?
        tr('Only aligned words count. Some differences may go undetected.','只统计可定位的词。可能漏判，诵读细节请向老师确认。','نحسب الكلمات المحددة فقط. قد تفوت ملاحظات فراجع معلّمك.'):
        tr('Voice, speed and noise can affect similarity.','音色、语速和杂音都会影响相似度，优先复听标出的部分。','تتأثر المقارنة بالصوت والسرعة والضجيج.');
      feedback.append(note);
      const list=out.results.slice().sort((a,b)=>Number(b.status==='retry')-Number(a.status==='retry')||(a.score??100)-(b.score??100));
      for(const r of list){
        const u=rows[r.index];if(!u)continue;
        const panel=document.createElement('section');
        const line=(txt,tag='p')=>{const el=document.createElement(tag);el.textContent=txt;panel.append(el);return el;};
        panel.className='vc-'+r.status;
        line([u.latin,u.word].filter(Boolean).join('  '),'strong').dir='auto';
        const reason=r.reason==='omitted_word'?tr('May be missing','可能漏读','ربما سقطت كلمة'):
          r.reason==='wrong_word'?tr('Check this word','可能读成了别的词','راجع هذه الكلمة'):
          r.reason==='missing_shadda'?tr('Check the doubled sound','注意叠音','راجع الشدّة'):
          /madd|vowel_length|long_vowel/.test(r.reason)?tr('Check vowel length','听一听元音的长短','راجع طول الحركة'):
          r.status==='retry'?tr('Try again','重点复听','أعد المحاولة'):r.status==='unknown'?tr('Not scored','未计分','بدون تقييم'):
          r.status==='practice'?tr('Keep practising','再练一遍','تمرّن أكثر'):tr('Good match','较接近','متقارب');
        line(reason+(Number.isFinite(r.score)?' · '+r.score:'') ,'b');
        if(r.expected&&r.observed)line(tr('Compare ','示范音 ','الصوت المطلوب ')+r.expected+tr(' with what sounded like ','，你可能读成了 ','، ربما نطقت ')+r.observed);
        if(r.status!=='match'||rows.length===1){
          const tip=root.PronunciationTips.get(o.lang,u.word,u.latin||'',lang,r.focus);
          line(tip.practice,'em').dir='auto';line(tip.hint);
        }
        if(!u.noSeek)panel.append(button(tr('Listen slowly','慢听示范','استمع ببطء'),()=>play(part(),target<0?Math.max(0,u.start-.025):0,target<0?u.end+.04:part().length/hz,.78)));
        if(Number.isFinite(r.selfStart))panel.append(button(tr('My voice','听我的','صوتي'),()=>play(recording,Math.max(0,r.selfStart-.05),r.selfEnd+.05)));
        if(target<0&&!u.noSeek&&rows.length>1)panel.append(button(tr('Practise this','单练这个词','تدرّب على الكلمة'),()=>{choose(r.index);d.scrollTop=0;}));
        feedback.append(panel);
      }
      if(target===-1)o.onResult?.({score:out.score,reliable:true,issues:out.results.filter(r=>r.status==='retry').length});
      $('#vcStatus').scrollIntoView?.({block:'nearest'});
    }
    function compare(){
      if(!node||closed)return;
      const pcm=new Float32Array(chunks.reduce((s,c)=>s+c.length,0));
      let n=0;
      for(const c of chunks){pcm.set(c,n);n+=c.length;}
      recording=resample(pcm,ac.sampleRate);
      release();
      if(!root.VoiceScore.trim(recording)){paint('ready');status(unclear);return;}
      const id=++epoch;
      paint('processing');
      const recitation=!!o.surah&&target===-1;
      status(tr('Preparing on-device analysis…','正在本机分析，首次加载约 ','يتم التحليل محليًا… ')+(recitation?'56 MB':'25 MB'));
      try{
        deadline=setTimeout(()=>abort(unavailable),90000);
        worker=new Worker('./voice-worker.js?v=mic1');
        worker.onerror=()=>{if(id===epoch)abort(unavailable);};
        worker.onmessage=({data})=>{
          if(closed||id!==epoch)return;
          if(data.fraction){status(tr('Comparing ','正在比对 ','جارٍ التحليل ')+Math.round(100*data.fraction)+'%');return;}
          release();paint('ready');
          if(data.error){status(unavailable);return;}
          report(data.result);
        };
        const audio=part();
        worker.postMessage({pcm:recording,reference:recitation?null:audio,variants:target===-1?variants:[],surah:recitation?o.surah:null,ayah:o.ayah,
          segments:target<0?full:[{...full[target],start:0,end:audio.length/hz}]});
      }catch{abort(unavailable);}
    }
    function stop(){
      if(state!=='live')return;
      paint('stopping');
      clearTimeout(limit);
      node.port.postMessage('finish');
      stream.getTracks().forEach(t=>t.stop());
      limit=setTimeout(compare,500);
    }
    async function record(){
      if(state!=='ready'||!reference)return;
      silence();release();feedback.replaceChildren();recording=null;
      const id=++epoch;
      status(tr('Allow microphone access to read aloud.','请允许使用麦克风，看到「录音中」再开始。','اسمح باستخدام الميكروفون.'));
      paint('pending');
      try{
        await ac.resume();
        if(id!==epoch)return;
        const offered=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
        if(id!==epoch){offered.getTracks().forEach(t=>t.stop());return;}
        stream=offered;
        if(!worklet){await ac.audioWorklet.addModule('./voice-mic.js?v=mic1');worklet=true;}
        if(id!==epoch)return;
        node=new AudioWorkletNode(ac,'tiktalk-input');
        node.port.onmessage=event=>{
          if(id!==epoch)return;
          if(event.data===null){compare();return;}
          chunks.push(event.data);
          meter.value=Math.min(1,Math.sqrt(event.data.reduce((s,x)=>s+x*x,0)/(event.data.length||1))*6);
        };
        node.onprocessorerror=()=>{if(id===epoch)abort(unclear);};
        node.connect(ac.destination);
        input=ac.createMediaStreamSource(stream);input.connect(node);
        const secs=Math.max(6,Math.min(22,Math.ceil(part().length/hz*1.75+2)));
        paint('live');meter.hidden=false;meter.value=0;
        status(tr('Recording · up to '+secs+' s','录音中 · 最长 '+secs+' 秒','جارٍ التسجيل · '+secs+' ث'));
        limit=setTimeout(stop,secs*1000);
      }catch{
        if(id===epoch)abort(tr('Microphone unavailable. Check this site’s permission and try again.',
          '麦克风无法使用。请检查网站的录音权限，再试一次。','تحقّق من إذن الميكروفون ثم حاول من جديد.'));
      }
    }
    rec.onclick=()=>state==='pending'?abort():state==='live'?stop():record();
    paint('loading');
    status(tr('Loading example…','正在准备示范…','جارٍ تحميل المثال…'));
    prepare();
  }
  root.VoiceCoach={open,segments,resample};
})(window);
