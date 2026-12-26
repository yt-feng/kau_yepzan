// Local ranking for the Quran channel. No user ID, analytics requests or playback log.
(function(root){
  'use strict';
  const {tags,labels}=root.QuranTopics, T=root.QuranTimes;
  const profileKey='tiktalk.quran.taste.1', locationKey='tiktalk.quran.place.1';
  const day=86400000, bounded=(n,a,b)=>Math.min(b,Math.max(a,n));
  const records=new Map(root.QuranCatalog.map(x=>[x.id,x]));
  const sceneWindow=16;
  const groupOf=scene=>root.QuranSights?.[scene]?.group||scene;
  const clips=new Map(root.QuranReels.map(r=>{
    const x=records.get(r.id), from=x.cues.find(c=>c.n===r.first), to=x.cues.find(c=>c.n===r.last);
    const seconds=to.end-from.start;
    return [r.key,{...r,kind:x.kind,topics:tags[r.key],seconds,band:seconds<15?'short':seconds<30?'medium':'long'}];
  }));
  const periods={
    morning:['Morning','清晨','الصباح'],day:['Daytime','上午','الضحى'],noon:['Midday','午间','الظهيرة'],
    afternoon:['Afternoon','午后','بعد الظهر'],evening:['Evening','傍晚','المساء'],
    sleep:['Bedtime','睡前','قبل النوم'],night:['Late night','深夜','آخر الليل']
  };
  const names={fajr:['Fajr','晨礼','الفجر'],dhuhr:['Dhuhr','晌礼','الظهر'],asr:['Asr','晡礼','العصر'],
    maghrib:['Maghrib','昏礼','المغرب'],isha:['Isha','宵礼','العشاء']};
  // Contextual suggestions, not instructions to recite specific verses during a prayer.
  const themes={
    morning:['morning','waking','gratitude','leavingHome'],day:['learning','guidance','provision','creation'],
    noon:['gratitude','meals','remembrance','kindness'],afternoon:['patience','trust','calm','gratitude'],
    evening:['evening','remembrance','protection','gratitude'],sleep:['sleep','calm','protection','forgiveness'],
    night:['night','calm','mercy','trust'],
    fajr:['morning','waking','gratitude','guidance'],dhuhr:['remembrance','gratitude','kindness','praise'],
    asr:['patience','remembrance','trust','forgiveness'],maghrib:['evening','protection','gratitude','family'],
    isha:['sleep','night','protection','calm']
  };
  const focusOptions=['calm','gratitude','protection','travel','sleep','family','forgiveness'];
  const period=h=>h<4?'night':h<9?'morning':h<12?'day':h<15?'noon':h<18?'afternoon':h<21?'evening':'sleep';
  const safeRead=(store,key)=>{try{return JSON.parse(store.getItem(key));}catch{return null;}};
  function place(raw,now) {
    if(!raw||typeof raw!=='object')return null;
    const method=T.methods.some(x=>x.id===raw.method)?raw.method:'auto';
    const madhab=raw.madhab==='hanafi'?'hanafi':'standard';
    if(typeof raw.cityId==='string'&&T.getCity(raw.cityId))return {cityId:raw.cityId,method,madhab};
    if(!Number.isFinite(raw.lat)||!Number.isFinite(raw.lon)||Math.abs(raw.lat)>90||Math.abs(raw.lon)>180||
      !Number.isFinite(raw.until)||raw.until<=now||raw.until>now+day+60000||
      typeof raw.timeZone!=='string'||!/^[-+a-zA-Z_0-9/]{1,64}$/.test(raw.timeZone))return null;
    try{new Intl.DateTimeFormat('en',{timeZone:raw.timeZone});}catch{return null;}
    return {lat:Math.round(raw.lat*10)/10,lon:Math.round(raw.lon*10)/10,
      timeZone:raw.timeZone,until:raw.until,method,madhab};
  }
  function moment(schedule,now) {
    const d=new Date(now);
    const hour=schedule?.ok?schedule.hour:d.getHours(),minute=schedule?.ok?schedule.minute:d.getMinutes();
    const slot=period(hour);
    const before=schedule?.ok&&schedule.next?.minutes<=30;
    const after=schedule?.ok&&schedule.current?.minutes<=45;
    const prayer=before?schedule.next.id:after?schedule.current.id:null;
    return {hour,minute,slot,prayer,window:before?'before':after?'after':null,
      stamp:[slot,prayer,before?'before':after?'after':'',schedule?.date||d.toDateString()].join('/'),
      clock:[hour,minute].map(n=>String(n).padStart(2,'0')).join(':'),schedule};
  }
  function contextValue(x,c){
    const topics=c.prayer?themes[c.prayer]:themes[c.slot];
    const i=topics.findIndex(k=>x.topics.includes(k));
    let value=i<0?0:[2.8,2.35,1.95,1.65][i];
    let tag=topics[i];
    if(c.window==='before'&&x.kind==='dua'&&x.topics.includes('prayer')&&!x.topics.includes('afterPrayer')){
      value=3.4;tag='prayer';
    }
    if(c.window==='after'&&c.prayer==='fajr'&&x.topics.includes('fajr')){value=4.8;tag='fajr';}
    // Keep a topic specific to a different part of the day from crowding out an on-time one.
    const specific=x.topics.filter(k=>['sleep','waking','morning','evening','night'].includes(k));
    if(specific.length&&!specific.some(k=>topics.includes(k)))value-=3;
    if(x.topics.includes('fajr')&&!(c.prayer==='fajr'&&c.window==='after'))value=-2.8;
    if(c.window==='before'&&x.seconds<=15)value+=.4;
    return {value,tag};
  }
  function readProfile(raw,now){
    const data={enabled:raw?.enabled!==false,updated:now,weights:{},votes:{},recent:[],bands:{}};
    if(!data.enabled||!Number.isFinite(raw?.updated)||now-raw.updated>90*day)return data;
    const fade=Math.pow(.5,Math.max(0,now-raw.updated)/(14*day));
    for(const [k,v] of Object.entries(raw.weights||{})){
      if(/^(topic|slot|kind|chapter|length|scene):[\w:-]{1,60}$/.test(k)&&Number.isFinite(v)&&Math.abs(v*fade)>.02)
        data.weights[k]=bounded(v*fade,-6,6);
    }
    for(const [key,v] of Object.entries(raw.votes||{}))if(clips.has(key)&&[1,-1].includes(v))data.votes[key]=v;
    if(Array.isArray(raw.recent))data.recent=raw.recent.filter(k=>clips.has(k)).slice(0,24);
    for(const k of ['short','medium','long']){
      const x=raw.bands?.[k];
      if(Number.isFinite(x?.mean)&&Number.isFinite(x.n))data.bands[k]={mean:bounded(x.mean,0,1),n:bounded(x.n,0,20)};
    }
    return data;
  }
  function open(store,clock=Date.now){
    const storedPlace=safeRead(store,locationKey);
    let config=place(storedPlace,clock());
    let data=readProfile(safeRead(store,profileKey),clock());
    let focus='',rev=0,cached=null,minuteKey=-1,temporary=false;
    function raw(k){try{return store.getItem(k);}catch{return null;}}
    const last=new Map([profileKey,locationKey].map(k=>[k,raw(k)]));
    let generation=0;
    function write(k,v){
      try{
        const text=v===null?null:JSON.stringify(v);
        if(text===null)store.removeItem(k);else store.setItem(k,text);
        last.set(k,text);
      }catch{temporary=true;}
    }
    // A reset or opt-out in another tab invalidates samples already in progress.
    function sync(){
      if(raw(profileKey)!==last.get(profileKey)){
        const old=data.enabled;
        const saved=safeRead(store,profileKey);
        data=readProfile(saved,clock());
        if(!saved||data.enabled!==old)generation++;
        last.set(profileKey,raw(profileKey));rev++;
      }
      if(raw(locationKey)!==last.get(locationKey)){
        config=place(safeRead(store,locationKey),clock());
        last.set(locationKey,raw(locationKey));cached=null;rev++;
        if(!config&&last.get(locationKey)!==null)write(locationKey,null);
      }
    }
    if(storedPlace&&!config)write(locationKey,null);
    function context(){
      const now=clock();
      if(config?.until && config.until<=now){
        sync();
        if(config?.until<=now){config=null;write(locationKey,null);cached=null;rev++;}
      }
      if(!cached||Math.floor(now/60000)!==minuteKey){
        minuteKey=Math.floor(now/60000);
        let schedule=null;
        if(config){
          try{schedule=T.calculate({...config,now});}catch{schedule={ok:false};}
        }
        cached=moment(schedule,now);
      }
      return cached;
    }
    function setPlace(input){
      const clean=place(input,clock());
      if(input&&!clean)return false;
      config=clean;cached=null;rev++;write(locationKey,config);return true;
    }
    function persist(){
      data.updated=clock();rev++;
      write(profileKey,data.enabled?data:{enabled:false});
    }
    function setEnabled(on){
      generation++;
      data=readProfile({enabled:!!on},clock());persist();
    }
    function clear(all=false){
      sync();generation++;
      data=readProfile({enabled:data.enabled},clock());focus='';rev++;
      write(profileKey,data.enabled?null:{enabled:false});
      if(all)setPlace(null);
    }
    function setFocus(v){focus=focusOptions.includes(v)?v:'';rev++;}
    function note(r,event,ratio=0,slot){
      const epoch=generation;
      sync();
      if(epoch!==generation&&['listen','replay'].includes(event))return;
      const x=clips.get(r?.key);
      if(!x||!data.enabled)return;
      if(clock()-data.updated>day)data=readProfile(data,clock());
      const c=context();
      const plus=(key,val)=>{data.weights[key]=bounded((data.weights[key]||0)+val,-6,6);};
      let amount=0;
      if(event==='more'||event==='less'){
        const vote=event==='more'?1:-1,old=data.votes[x.key]||0;
        if(old===vote)return;
        data.votes[x.key]=vote;amount=(vote-old)*2.7;
      }else if(event==='save')amount=2;
      else if(event==='unsave')amount=-1.6;
      else if(event==='replay')amount=1.35;
      else if(event==='listen'&&Number.isFinite(ratio)){
        const f=bounded(ratio,0,1), stats=data.bands[x.band]||{mean:.55,n:0};
        // Compare played fractions against the learner's baseline for similar lengths.
        const average=(stats.mean*stats.n+.55*4)/(stats.n+4);
        amount=bounded((f-average)*1.4,-.7,.7);
        if(f>.9)amount+=.18;
        if(f<.15)amount-=.18;
        const n=Math.min(20,stats.n+1);
        data.bands[x.band]={mean:stats.mean+(f-stats.mean)/n,n};
        data.recent=[x.key,...data.recent.filter(k=>k!==x.key)].slice(0,24);
      }else return;
      for(const tag of x.topics){
        plus('topic:'+tag,amount/Math.sqrt(x.topics.length));
        plus('slot:'+(Object.hasOwn(periods,slot)?slot:c.slot)+':'+tag,.5*amount/Math.sqrt(x.topics.length));
      }
      plus('kind:'+x.kind,.22*amount);plus('length:'+x.band,.24*amount);
      plus('scene:'+x.scene,.15*amount);
      if(x.kind==='surah')plus('chapter:'+x.id,.36*amount);
      persist();
    }
    function favorites(){
      return Object.keys(labels).filter(k=>data.weights['topic:'+k]>.3)
        .sort((a,b)=>data.weights['topic:'+b]-data.weights['topic:'+a]).slice(0,3);
    }
    function evaluate(r,c=context()){
      const x=clips.get(r.key), w=k=>data.enabled?(data.weights[k]||0):0;
      const timed=contextValue(x,c);
      const byTopic=x.topics.map(k=>({k,value:w('topic:'+k)+w('slot:'+c.slot+':'+k)*.7})).sort((a,b)=>b.value-a.value);
      const preference=byTopic[0].value*.65+byTopic.reduce((s,e)=>s+e.value,0)*.35/byTopic.length;
      const personal=preference+.5*w('kind:'+x.kind)+.4*w('length:'+x.band)+.5*w('scene:'+x.scene)+.7*w('chapter:'+x.id);
      const selected=focus&&x.topics.includes(focus);
      const penalty=(data.recent.includes(x.key)?4:0)+(data.votes[x.key]===-1?8:0);
      // A few long ayahs exceed a minute. Keep them whole and favor shorter ones near a prayer.
      const pace=x.seconds>60?(c.window==='before'?2.4:.65):0;
      const value=(selected?7:0)+timed.value+bounded(personal,-4,4)-penalty+(x.featured ? .55 : 0)-pace;
      return {value,tag:selected?focus:preference>1&&preference>=timed.value?byTopic[0].k:timed.tag||x.topics[0],
        reason:selected?'focus':preference>1&&preference>=timed.value?'taste':timed.tag&&timed.value>0?'time':'explore',
        familiarity:byTopic.reduce((s,e)=>s+Math.abs(e.value),0)/byTopic.length};
    }
    function pick(pool,recent,random=Math.random){
      // The live trail includes fast swipes. Fill a short trail with earlier listens
      // (newest first) without counting the same card twice after a resume.
      const trail=recent.slice(-sceneWindow).reverse();
      for(const key of data.recent){
        if(trail.length===sceneWindow)break;
        if(!trail.some(r=>r.key===key))trail.push(clips.get(key));
      }
      const c=context(),prior=trail[0],last=trail.slice(0,3).map(r=>clips.get(r.key));
      const ages=new Map(),priorGroup=groupOf(prior?.scene);
      trail.forEach(({scene},i)=>{if(!ages.has(scene))ages.set(scene,i);});
      // Prefer unseen scenes, then a different shot group. At the end of a
      // deck reuse the least recently shown scene in the best available group.
      const tiers=new Map();
      function tier(scene){
        if(!tiers.has(scene)){
          const age=ages.get(scene)??2*sceneWindow;
          tiers.set(scene,age+(groupOf(scene)!==priorGroup?sceneWindow:0));
        }
        return tiers.get(scene);
      }
      const explore=!focus&&recent.length>0&&recent.length%6===5;
      let best=-Infinity,bestTier=-1,chosen;
      // Rank a rotating sample from the entire library plus explicit intent,
      // prayer-specific entries and a share of editor picks. Keep the UI fast on phones.
      const skip=pool.length>340?Math.floor(pool.length/130):1;
      const offset=skip>1?Math.floor(random()*skip):0;
      for(let i=0;i<pool.length;i++){
        const r=pool[i],level=tier(r.scene);
        if(level<bestTier)continue;
        const x=clips.get(r.key);
        // Even a single suitable scene outside the rotating sample must qualify.
        if(level===bestTier&&skip>1&&i%skip!==offset && x.kind!=='dua' &&
            !(focus&&x.topics.includes(focus)) && !(x.featured&&i%4===offset%4))continue;
        const info=evaluate(r,c);
        const overlaps=last.filter(y=>x.topics.some(k=>y.topics.includes(k))).length;
        let value=info.value-.75*overlaps+(random()-.5)*1.25;
        if(explore)value-=info.familiarity+overlaps+Math.max(0,info.value)*.65;
        if(last.length===3&&last.every(y=>x.kind===y.kind))value-=3;
        if(r.id===prior?.id)value-=4;
        if(r.key===prior?.key)value-=100;
        if(level>bestTier||value>best){bestTier=level;best=value;chosen=r;}
      }
      return chosen;
    }
    return {context,evaluate,pick,note,sync,get generation(){return generation;},setEnabled,setFocus,favorites,setPlace,clear,
      get place(){context();return config;},get enabled(){return data.enabled;},get focus(){return focus;},
      get stamp(){return context().stamp+'#'+rev;},get temporary(){return temporary;},
      vote:r=>data.votes[r?.key]||0};
  }
  root.QuranPicks={open,names,periods,period,moment,profileKey,locationKey,focusOptions};
})(typeof window==='undefined'?globalThis:window);
