// Navigation strings and the language in which a learner studies are independent.
(function(root){
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const key='tiktalk.quran.reading.1';
  const stages=['starter','guided','independent'];
  const cache=new WeakMap();
  function lookup(id,c){
    if(cache.has(c))return cache.get(c);
    const dua=id.startsWith('OD-');
    const [latin,zh,en,note,times]=dua?
      [root.QuranDuaLatin[id][c.n],root.QuranDuaZh[id][c.n],root.QuranDuaEn[id][c.n],'',[]]:
      (!c.n&&id==='1')?
      ['Aʿūdhu|billāhi|mina|sh-shayṭāni|r-rajīm','我祈求真主护佑，免受被驱逐的恶魔侵扰。','I seek refuge in Allah from the accursed Satan.','',[]]:
      root.QuranReadings[c.n?id:'1'][(c.n||1)-1];
    const info={tokens:latin.split(dua?/\s+/:/\|/),zh,en,ar:c.hint[2],note,times,offsets:[]};
    let offset=0;
    for(const [,text] of c.pages||[]){
      info.offsets.push(offset);offset+=text.trim().split(/\s+/).length;
    }
    cache.set(c,info);
    return info;
  }
  function init(store){
    const {tr,icon}=root.tiktalk, learner=root.TikLearner;
    let profile,prefs={},followed,latin,meaning;
    try{const p=JSON.parse(store.getItem(key));if(p&&typeof p==='object'&&!Array.isArray(p))prefs=p;}catch{}
    function read(){
      profile=learner.read('quran');
      const saved=prefs[profile.level]||{};
      latin=typeof saved.latin==='boolean'?saved.latin:profile.level==='starter';
      meaning=typeof saved.meaning==='boolean'?saved.meaning:profile.level!=='independent';
      followed=Array.isArray(saved.followed)?saved.followed.filter(k=>typeof k==='string').slice(0,50):[];
    }
    read();
    function save(){
      prefs[profile.level]={latin,meaning,followed};
      try{store.setItem(key,JSON.stringify(prefs));}catch{}
    }
    const levels=[tr('Beginner','零基础','مبتدئ'),tr('Some basics','有基础','لديّ أساسيات'),tr('Independent','独立读','متقدّم')];
    const language={zh:'中文',en:'English',ar:'العربية'};
    const lesson=a=>a[{en:0,zh:1,ar:2}[profile.teach]];
    const roman=s=>latin&&s?'<bdi class="q-roman" dir="ltr" lang="ar-Latn">'+esc(s)+'</bdi>':'';
    const gloss=s=>meaning?'<span class="q-meaning-text" lang="'+profile.teach+'" dir="auto">'+esc(s)+'</span>':'';
    function text(id,c){
      const v=lookup(id,c);
      return roman(v.tokens.join(' '))+gloss(v[profile.teach]);
    }
    function paint(){
      const label=levels[stages.indexOf(profile.level)]+' · '+language[profile.teach];
      for(const id of ['qQuick','qSetup']){
        const el=$(id);
        el.innerHTML=(id==='qSetup'?icon('globe'):'')+'<span>'+label+'</span>'+icon('down');
        el.title=tr('Languages & level','学习设置 · 语种与起点','اللغات والمستوى');
        el.setAttribute('aria-label',el.title+' · '+label);
      }
      $('qRomanToggle').setAttribute('aria-pressed',latin);
      $('qMeaningToggle').setAttribute('aria-pressed',meaning);
      $('qMeaningToggle').textContent=profile.teach==='ar'?tr('Hint','提示','تلميح'):tr('Meaning','译文','الترجمة');
      $('quranApp').dataset.level=profile.level;
      $('quranApp').classList.toggle('q-with-latin',latin);
    }
    let active=null,lastWord=-1,fitId;
    function fit(){
      const wrap=$('qVerse');
      if(!wrap.clientHeight||wrap.hidden)return;
      const line=$('qTranslate');
      wrap.style.removeProperty('--fit');
      $('qReadMore').hidden=!meaning||line.scrollHeight<=line.clientHeight+2;
      for(const factor of [.94,.88,.82,.76,.70,.64,.58]){
        if(wrap.scrollHeight<=wrap.clientHeight+2)break;
        wrap.style.setProperty('--fit',factor);
      }
      if(line.scrollHeight<=line.clientHeight+2)$('qReadMore').hidden=true;
    }
    function schedule(){
      cancelAnimationFrame(fitId);
      fitId=requestAnimationFrame(fit);
    }
    const spans=(tokens,from=0)=>tokens.map((s,i)=>'<span data-w="'+(from+i)+'">'+esc(s)+'</span>').join(' ');
    function show(id,c,page){
      const data=lookup(id,c);
      const from=data.offsets[page]||0,to=page<0?undefined:data.offsets[page+1];
      const block=$('qLatin');
      block.hidden=!latin;
      block.innerHTML=latin?spans(data.tokens.slice(from,to),from):'';
      const line=$('qTranslate');
      line.hidden=!meaning;line.lang=profile.teach;
      line.textContent=data[profile.teach];
      $('qReadMore').hidden=true;
      active={data,c};lastWord=-1;
      schedule();
    }
    function tick(time){
      if(!active||!latin||!active.data.times.length)return;
      const ms=Math.round((time-active.c.start)*1000);
      const index=Math.max(0,active.data.times.findLastIndex(start=>start<=ms));
      if(index===lastWord)return;
      lastWord=index;
      document.querySelectorAll('.q-now-word').forEach(el=>el.classList.remove('q-now-word'));
      for(const el of document.querySelectorAll('#qLatin [data-w="'+index+'"],.q-line[aria-current=true] [data-w="'+index+'"]'))el.classList.add('q-now-word');
    }
    const nextStage=()=>stages[stages.indexOf(profile.level)+1];
    function follow(id,c){
      const data=lookup(id,c);
      const sounds=latin?'<bdi dir="ltr" lang="ar-Latn" class="q-roman">'+spans(data.tokens)+'</bdi>':'';
      const notes=meaning&&profile.teach==='en'&&data.note?
        '<details class="q-trans-note" lang="en" dir="ltr"><summary>Translation notes</summary>'+esc(data.note)+'</details>':'';
      const parts=[],times=data.times;
      // Long lines need real word boundaries so the learner can pick a
      // recordable excerpt. Never invite a recording for an untimed long dua.
      const canRecord=root.VoiceCoach&&(c.end-c.start<=18||
        (times.length>1&&times.length===c.ar.trim().split(/\s+/).length&&
          times.every((v,i)=>v>=0&&v/1000<c.end-c.start&&(!i||v>times[i-1]))));
      const coach=canRecord?'<button class="q-piece" data-voice="'+c.n+'" aria-haspopup="dialog">'+
        icon('audio')+tr('AI read-along','AI 跟读','الترديد بالذكاء الاصطناعي')+'</button>':'';
      // Split practice only at known boundaries, never by dividing the audio duration.
      if(latin&&times.length>=5&&profile.level!=='independent'){
        const count=Math.ceil(times.length/4);
        for(let i=0;i<count;i++){
          const a=Math.round(i*times.length/count),b=Math.round((i+1)*times.length/count);
          parts.push('<button class="q-piece" data-n="'+c.n+'" data-a="'+a+'" data-b="'+b+'" dir="ltr">'+icon('play')+'<bdi lang="ar-Latn">'+esc(data.tokens.slice(a,b).join(' '))+'</bdi></button>');
        }
      }
      return {content:sounds+gloss(data[profile.teach]),extra:
        (parts.length?'<div class="q-pieces" dir="ltr">'+parts.join('')+'</div>':'')+notes+
        (c.n?'<div class="q-rate">'+coach+'<button class="q-can" data-can="'+c.n+'">'+icon('check')+'<span></span></button>'+
          '<button class="q-can" data-hard="'+c.n+'">'+icon('check')+tr('Still practising','还跟不上','أحتاج إلى التدريب')+'</button></div>':'')};
    }
    function progress(track){
      const count=followed.length,aim=profile.level==='starter'?5:10;
      for(const el of document.querySelectorAll('[data-can]')){
        const done=followed.includes(track.id+':'+el.dataset.can);
        el.setAttribute('aria-pressed',done);
        el.querySelector('span').textContent=done?tr('Read aloud','已能跟读','أستطيع قراءتها'):tr('I can read this','我能跟读了','أستطيع قراءتها');
      }
      const n=$('qMilestone');
      if(!n)return;
      n.textContent=tr(count+' read aloud · goal '+aim,'已会跟读 '+count+' 句 · 目标 '+aim+' 句','قرأت '+count+' · الهدف '+aim);
      $('qAdvance').hidden=count<aim;
      $('qAdvance').textContent=profile.level==='starter'?tr('Try without Latin','试试收起注音','جرّب دون النطق'):tr('Try independent reading','试试独立读','جرّب القراءة المستقلة');
    }
    function bind(track,playPiece,update,adaptive,paintNext){
      const scope=$('qBody');
      for(const b of scope.querySelectorAll('.q-piece[data-n]')){
        const c=track.cues.find(c=>c.n===+b.dataset.n);
        const times=lookup(track.id,c).times;
        const start=+b.dataset.a?c.start+times[b.dataset.a]/1000:c.start;
        const end=times[b.dataset.b]==null?c.end:c.start+times[b.dataset.b]/1000;
        b.onclick=()=>playPiece([track.id,c.n],b,start,end);
      }
      for(const b of scope.querySelectorAll('[data-can]')){
        const k=track.id+':'+b.dataset.can, hard=b.nextElementSibling;
        hard.setAttribute('aria-pressed',!followed.includes(k)&&adaptive.rating(k)===false);
        function rate(ok){
          followed=followed.filter(v=>v!==k);
          if(ok)followed=[...followed.slice(-49),k];
          hard.setAttribute('aria-pressed',ok===false);
          adaptive.note('follow',k,ok);
          save();progress(track);paintNext();
          if($('qAdvance')&&!$('qAdvance').hidden)$('qAdvance').scrollIntoView({block:'nearest'});
        }
        b.onclick=()=>rate(followed.includes(k)?null:true);
        hard.onclick=()=>rate(hard.getAttribute('aria-pressed')==='true'?null:false);
      }
      if($('qAdvance'))$('qAdvance').onclick=()=>{
        learner.setLevel('quran',nextStage());
        read();paint();update();
      };
      progress(track);lastWord=-1;
    }
    function controls(open,update){
      $('qSetup').onclick=$('qQuick').onclick=open;
      $('qRomanToggle').onclick=()=>{latin=!latin;save();paint();update();};
      $('qMeaningToggle').onclick=()=>{meaning=!meaning;save();paint();update();};
      paint();
      if(root.ResizeObserver)new ResizeObserver(schedule).observe($('qPlayer'));
      document.fonts?.ready.then(schedule);
    }
    return {get level(){return profile.level;},get teach(){return profile.teach;},get latin(){return latin;},
      roman,gloss,lesson,text,follow,bind,show,tick,controls,schedule,
      refresh(){read();paint();},
      reset(){try{store.removeItem(key);}catch{}prefs={};learner.reset('quran');read();paint();}
    };
  }
  root.QuranReading={init,lookup};
})(globalThis);
