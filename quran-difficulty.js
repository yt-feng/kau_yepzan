// Choose the reading load first. The normal recommender still ranks clips by
// prayer window, interests, recent listening, and camera variety within it.
(function(root){
  'use strict';
  const grades=new WeakMap();
  let chapters;
  function grade(r){
    if(grades.has(r))return grades.get(r);
    chapters ||= new Map(root.QuranCatalog.map(x=>[x.id,x.cues]));
    const cues=chapters.get(r.id);
    // The catalog includes some opening cues numbered zero. Reel references
    // are contiguous verse numbers, not array indexes.
    const first=r.first-cues[0].n,last=r.last-cues[0].n;
    const seconds=cues[last].end-cues[first].start;
    const lines=last-first+1;
    let longest=0,words=0;
    for(let i=first;i<=last;i++){
      const n=cues[i].ar.trim().split(/\s+/).length;
      longest=Math.max(longest,n);words+=n;
    }
    let value;
    if(lines<=2&&longest<=9&&words<=11&&seconds<=19){
      // Start with particularly short lines or familiar, practisable phrases.
      const lesson=root.QuranStudy?.listFor(r.id).some(m=>m.refs.some(([id,n])=>id===r.id&&n>=r.first&&n<=r.last));
      value=seconds<=13&&((longest<=6&&words<=9)||lesson)?0:1;
    }else if(lines<=4&&longest<=13&&words<=20&&seconds<=26)value=2;
    else if(lines<=6&&longest<=20&&words<=27&&seconds<=35)value=3;
    else if(longest<=30&&words<=40&&seconds<=50)value=4;
    else value=5;
    grades.set(r,value);
    return value;
  }
  // A new placement resets recent evidence even if the level stays the same.
  const key='tiktalk.quran.adaptive.1';
  function load(store){
    try{return JSON.parse(store?.getItem(key))||{};}catch{return {};}
  }
  function resetHistory(store){
    if(load(store).auto!==false)try{store?.removeItem(key);}catch{}
  }
  function adapt(store,base,enabled){
    let fallback;
    function read(){
      const raw=fallback||load(store), level=base(), on=raw.auto!==false;
      const now=Date.now();
      const recent=list=>level===raw.level&&on&&enabled()&&Array.isArray(list)?list.slice(-8).filter(e=>
        typeof e?.id==='string'&&typeof e.ok==='boolean'&&e.at<=now&&now-e.at<21*86400000):[];
      return {level,auto:on,practice:recent(raw.practice),views:recent(raw.views)};
    }
    function save(model){
      try{store.setItem(key,JSON.stringify(model));fallback=null;}catch{fallback=model;}
    }
    function note(type,id,ok){
      const data=read();
      if(!enabled()||!data.auto)return;
      const field=type==='view'?'views':'practice';
      const list=data[field];
      // Immediate retries are assisted. Only the first answer counts.
      if(type==='listen'&&list.some(e=>e.type===type&&e.id===id&&Date.now()-e.at<86400000))return;
      data[field]=list.filter(e=>e.id!==id||e.type!==type).slice(-7);
      if(typeof ok==='boolean')data[field].push({id,type,ok,at:Date.now()});
      save(data);
    }
    function status(){
      const {auto,practice,views}=read();
      const unique=new Map();
      for(const e of practice){
        unique.delete(e.id);
        unique.set(e.id,e);
      }
      const latest=[...unique.values()].slice(-3);
      const mistakes=latest.filter(e=>!e.ok).length;
      const wins=latest.filter(e=>e.ok).length;
      const skipped=views.slice(-4).filter(e=>!e.ok).length>=3;
      const finished=views.slice(-4).filter(e=>e.ok).length>=3;
      const shift=mistakes>=2?-1:wins===3&&!skipped?1:0;
      return {auto,shift,pace:skipped?-1:finished?1:0};
    }
    return {status,note,
      rating(id){return read().practice.find(e=>e.type==='follow'&&e.id===id)?.ok;},
      toggle(auto){save({auto});},
      clear(){fallback=null;resetHistory(store);}
    };
  }
  function wrap(picks,getLevel,adaptive){
    return {
      // Invalidate only an unplayed preview when the learner changes level.
      get stamp(){
        const {shift,pace}=adaptive?.status()||{};
        return [picks.stamp,getLevel(),shift,pace].join('#');
      },
      pick(pool,history,random){
        const level=getLevel();
        const {shift=0,pace=0}=adaptive?.status()||{};
        const contextual=picks.focus||picks.context?.().prayer;
        const firstSteps=level==='starter'&&history.length<6&&!contextual;
        // Playback changes the length preference within the reading band.
        // Only deliberate practice can expand what the learner sees.
        let limit=level==='guided'?2:level==='starter'?1:5;
        if(shift<0)limit=level==='independent'?3:limit-1;
        else if(shift>0)limit=Math.min(5,limit+1);
        else if(firstSteps)limit=0;
        if(pace<0&&!shift&&!contextual)limit=Math.max(0,limit-1);
        const harder=!contextual&&shift>=0&&(shift===1||pace>0)&&limit>0;
        if(limit===5&&!harder)return picks.pick(pool,history,random);
        const recent=new Set(history.slice(-16).map(r=>r.scene));
        let eligible;
        // Widen one band at a time near exhaustion. Never reinsert earlier
        // clips, break an ayah in half, or override an explicitly opened link.
        do{
          eligible=pool.filter(r=>grade(r)<=limit);
          if(eligible.some(r=>!recent.has(r.scene)))break;
        }while(++limit<=5);
        if(harder){
          const challenge=eligible.filter(r=>grade(r)>=Math.min(3,limit));
          if(challenge.some(r=>!recent.has(r.scene)))eligible=challenge;
        }
        return picks.pick(eligible,history,random);
      }
    };
  }
  function fits(reel,level){
    return level==='independent'||grade(reel)<=(level==='guided'?2:1);
  }
  root.QuranDifficulty={wrap,fits,adapt,key,resetHistory};
})(typeof window==='undefined'?globalThis:window);
