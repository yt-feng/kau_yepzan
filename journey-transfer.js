// Only these learning records may cross browsers. Never enumerate origin storage.
(function(root){
  'use strict';
  const limit=4*1024*1024;
  const object=v=>v!==null && typeof v==='object' && !Array.isArray(v);
  const one=(...values)=>v=>values.includes(v);
  // Preferences are plain strings, unlike the versioned course JSON records.
  const preferences={teach:one('ar','en'),chineseCC:one('ar','en','both','zh','off')};
  const plain=name=>Object.hasOwn(preferences,name);
  const key=name=>'tiktalk.'+name+(plain(name)?'':'.v1');
  const decode=(name,raw)=>plain(name)?raw:JSON.parse(raw);
  const matches=re=>v=>typeof v==='string'&&re.test(v);
  const list=check=>v=>Array.isArray(v)&&v.every(check);
  const map=(id,check)=>v=>object(v)&&Object.entries(v).every(([k,x])=>id(k)&&check(x));
  const shape=(fields,...required)=>v=>object(v)&&required.every(k=>Object.hasOwn(v,k))&&
    Object.entries(v).every(([k,x])=>Object.hasOwn(fields,k)&&fields[k](x));
  const nullable=test=>x=>x===null||test(x);
  const flag=one(true,false);
  const count=v=>Number.isSafeInteger(v)&&v>=0;
  const stamp=v=>count(v)&&v<8640000000000000;
  const day=v=>matches(/^\d{4}-\d\d-\d\d$/)(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
  const text=v=>typeof v==='string'&&v.length<=1500&&!/[<>\0]/.test(v);
  const fsrs={due:iso,last_review:iso,state:one(1,2,3),difficulty:n=>Number.isFinite(n)&&n>=1&&n<=10,
    stability:n=>Number.isFinite(n)&&n>0,reps:n=>count(n)&&n>0,lapses:count,learning_steps:count,scheduled_days:count};
  const cardShape=shape({...fsrs,elapsed_days:count},...Object.keys(fsrs));
  const card=v=>cardShape(v)&&Date.parse(v.due)>=Date.parse(v.last_review);
  const word=shape({zh:text,meaning:text,lang:one('ar','en'),context:text,pinyin:text,sense:text,card:nullable(card)},'zh','meaning');
  const answer=shape({correct:flag,firstCorrect:flag,selected:count,at:stamp,firstAt:stamp,date:day,
    recalledAt:nullable(stamp),recognizedAt:nullable(stamp),recognizedDay:nullable(day),reviews:count,dueAt:stamp},'correct','at');
  const marker=shape({at:stamp,date:day},'at');
  const loop=shape({start:Number.isFinite,end:Number.isFinite},'start','end');
  function videos(id){
    const marks=map(id,x=>x===true||marker(x));
    return shape({
      onboarded:flag,focus:one('balanced','vocabulary','conversation','listening'),level:one(1,2,3),
      topics:list(one('daily','food','work','sounds','culture')),goal:one(3,5,10),support:one('any','english','arabic'),
      muted:flag,rate:one(.5,.75,1,1.25,1.5),activeId:x=>x===''||id(x),levelSetAt:stamp,
      lastDay:x=>x===''||day(x),streak:count,captions:preferences.chineseCC,pinyin:flag,exampleLanguage:one('en','ar','zh'),
      loops:map(id,x=>loop(x)&&x.start>=0&&x.end>x.start),postcards:map(id,shape({earned:stamp,last:stamp,assisted:flag},'earned')),
      favorites:marks,likes:marks,completed:marks,feedback:map(id,one('less','easy','hard')),answers:map(id,answer)
    });
  }
  const scene=one('noodles','tea','metro','market','friends','photo');
  const line=matches(/^(?:noodles|tea|metro|market|friends|photo)-[0-3]$/);
  const piano=matches(/^(?:lake-(?:melody|rhythm|ear)-[1-5]|path-(?:melody|rhythm|ear)-[1-7])$/);
  // A compact allowlist lets any course import a backup without loading Quran audio or verse text.
  // tests/journey-transfer.test.cjs verifies every key against the published catalogue.
  const sura=one(...('112 113 114 OD-121 OD-139 OD-001 OD-017 OD-180 OD-193 OD-097 1 78 79 80 81 82 83 84 85 86 87 88 '+
    '89 90 91 92 93 94 95 96 97 98 99 100 101 102 103 104 105 106 107 108 109 110 111 OD-003 OD-006 OD-014 '+
    'OD-015 OD-016 OD-021 OD-022 OD-028 OD-034 OD-039 OD-046 OD-049 OD-059 OD-061 OD-073 OD-083 OD-086 '+
    'OD-087 OD-088 OD-092 OD-094 OD-096 OD-098 OD-104 OD-105 OD-108 OD-112 OD-113 OD-123 OD-124 OD-125 '+
    'OD-128 OD-132 OD-135 OD-146 OD-147 OD-148 OD-154 OD-166 OD-168 OD-171 OD-172 OD-173 OD-177 OD-182 '+
    'OD-183 OD-184 OD-187 OD-190 OD-195 OD-201 OD-211 OD-212 OD-213 OD-215 OD-233 OD-235 OD-250 OD-256 '+
    'OD-257').split(' '));
  const reel=one(...('112-1-4 113-1-5 114-1-6 1-1-4 1-5-7 78-1-5 78-6-11 78-12-16 78-17-20 78-21-26 78-27-30 78-31-36 '+
    '78-37-38 78-39-40 79-1-5 79-6-9 79-10-14 79-15-19 79-20-26 79-27-29 79-30-33 79-34-36 79-37-41 79-42-46 '+
    '80-1-4 80-5-10 80-11-16 80-17-20 80-21-23 80-24-27 80-28-32 80-33-37 80-38-42 81-1-6 81-7-10 81-11-14 '+
    '81-15-18 81-19-21 81-22-25 81-26-29 82-1-5 82-6-8 82-9-12 82-13-16 82-17-19 83-1-3 83-4-6 83-7-9 '+
    '83-10-12 83-13-14 83-15-17 83-18-21 83-22-24 83-25-28 83-29-31 83-32-33 83-34-36 84-1-5 84-6-9 84-10-12 '+
    '84-13-15 84-16-19 84-20-23 84-24-25 85-1-3 85-4-7 85-8-9 85-10-11 85-12-16 85-17-22 86-1-4 86-5-7 '+
    '86-8-10 86-11-14 86-15-17 87-1-5 87-6-9 87-10-13 87-14-19 88-1-4 88-5-7 88-8-12 88-13-16 88-17-20 '+
    '88-21-26 89-1-5 89-6-10 89-11-14 89-15-16 89-17-20 89-21-23 89-24-26 89-27-30 90-1-4 90-5-7 90-8-10 '+
    '90-11-16 90-17-20 91-1-6 91-7-10 91-11-15 92-1-4 92-5-7 92-8-11 92-12-15 92-16-21 93-1-3 93-4-5 '+
    '93-6-8 93-9-11 94-1-4 94-5-6 94-7-8 95-1-4 95-5-6 95-7-8 96-1-5 96-6-8 96-9-14 96-15-19 97-1-5 98-1-3 '+
    '98-4-5 98-6-6 98-7-8 99-1-5 99-6-8 100-1-5 100-6-8 100-9-11 101-1-5 101-6-9 101-10-11 102-1-4 102-5-8 '+
    '103-1-3 104-1-4 104-5-9 105-1-5 106-1-4 107-1-3 107-4-7 108-1-3 109-1-6 110-1-3 111-1-5').split(' '));
  const motif=one(...('refuge say from praise call ease name merciful city human believers patience night daylight orphan '+
    'read angels proof thatDay weight know soon words ask forgive glory ourLord pardon bless mercy').split(' '));
  const reviewKey=key=>key==='endings-listen'||(/-(listen|recall)$/.test(key)&&motif(key.replace(/-(listen|recall)$/,'')));
  const zh=matches(/^C(?:0[1-9]|1\d|20)$/);
  const zhEn=matches(/^E(?:0[1-9]|1\d|20)$/);
  const en=matches(/^A(?!008|015)0[0-2]\d$/);
  const credit=matches(/^(zh|en|music|quran):[\w-]+$/);
  function exercise(x){
    if(!credit(x))return false;
    const [course,id]=x.split(':');
    if(course==='zh')return zh(id)||zhEn(id)||scene(id)||line(id);
    if(course==='en')return en(id);
    if(course==='music')return piano(id);
    return id==='endings'||motif(id);
  }
  const fields={
    journey:shape({goal:one(1,3,5,10),days:map(day,list(exercise))},'goal','days'),
    chinese:videos(zh),chineseEn:videos(zhEn),...preferences,learning:videos(en),music:list(piano),
    mandarin:shape({saved:list(line),done:list(scene),last:x=>x===''||scene(x),pinyin:flag,meaning:flag,slow:flag}),
    routine:shape({lesson:scene,practice:one('listen','words','speak'),word:count,line:count},'lesson','practice','word','line'),
    quran:shape({saved:list(x=>sura(x)||reel(x)),last:sura,cards:map(reviewKey,card)}),
    vocabulary:list(x=>word(x)&&x.zh.trim()&&x.meaning.trim())
  };
  const format='tiktalk-progress';
  const valid=shape({format:one(format),version:one(1),exportedAt:stamp,records:shape(fields)},'format','version','exportedAt','records');
  function parse(raw){
    if(typeof raw!=='string'||raw.length>limit||new Blob([raw]).size>limit)throw Error('size');
    const file=JSON.parse(raw);
    if(!valid(file)||!Object.keys(file.records).length)throw Error('invalid');
    return file;
  }
  function snapshot(storage){
    const records={};
    for(const name of Object.keys(fields)){
      const raw=storage.getItem(key(name));
      if(raw!=null)records[name]=decode(name,raw);
    }
    if(!Object.keys(records).length)throw Error('empty');
    const raw=JSON.stringify({format,version:1,exportedAt:Date.now(),records});
    parse(raw);
    return raw;
  }
  const union=(a=[],b=[])=>[...new Set([...a,...b])];
  function latest(a={},b={},time){
    const next={...a};
    for(const [k,v] of Object.entries(b))if(!next[k]||time(v)>time(next[k]))next[k]=v;
    return next;
  }
  function answers(a={},b={}){
    const next=latest(a,b,x=>x.at);
    for(const [id,entry] of Object.entries(next)){
      if(!a[id]||!b[id])continue;
      const old=entry===a[id]?b[id]:a[id];
      const merged={...entry};
      // A failed attempt on a second device should reschedule the expression
      // without erasing an earlier recognition or an unaided recall.
      if((old.firstAt??old.at)<(entry.firstAt??entry.at)){
        merged.firstAt=old.firstAt??old.at;
        merged.firstCorrect=old.firstCorrect??old.correct;
      }
      if(old.recognizedAt&&(!entry.recognizedAt||old.recognizedAt<entry.recognizedAt)){
        merged.recognizedAt=old.recognizedAt;
        merged.recognizedDay=old.recognizedDay??null;
      }
      if(old.recalledAt&&(!entry.recalledAt||old.recalledAt<entry.recalledAt))merged.recalledAt=old.recalledAt;
      next[id]=merged;
    }
    return next;
  }
  // Local preferences and resume positions win. Review schedules travel with
  // the newest attempt. Only existing daily credits contribute XP.
  function localPreference(storage,name){
    // Before separate teaching tracks, Arabic learners kept captions only
    // inside their course record. Respect those choices on the first merge.
    const legacy=storage.getItem(key('chinese'));
    if(!legacy)return;
    if(name==='teach')return 'ar';
    let captions;
    try{captions=JSON.parse(legacy)?.captions;}catch{return;}
    if(preferences.chineseCC(captions))return captions;
  }
  function merge(name,a,b){
    if(name==='music')return union(a,b);
    if(name==='vocabulary'){
      const byWord=items=>Object.fromEntries(items.map(v=>[JSON.stringify([v.zh,v.sense||'',v.lang||'en']),v]));
      return Object.values(latest(byWord(a||[]),byWord(b),v=>Date.parse(v.card?.last_review)||0));
    }
    if(name==='routine')return a||b;
    a=a||{};
    const next={...b,...a};
    if(name==='journey'){
      next.days={...a.days};
      for(const [d,ids] of Object.entries(b.days))next.days[d]=union(next.days[d],ids);
    }else if(name==='quran'||name==='mandarin'){
      next.saved=union(a.saved,b.saved);
      if(name==='quran')next.cards=latest(a.cards,b.cards,v=>Date.parse(v.last_review));
      else next.done=union(a.done,b.done);
    }else{
      for(const field of ['loops','feedback','likes','favorites','completed'])next[field]={...b[field],...a[field]};
      next.answers=answers(a.answers,b.answers);
      next.postcards=latest(a.postcards,b.postcards,v=>v.last||v.earned);
    }
    return next;
  }
  function restore(storage,raw){
    // Re-read at confirmation, even if a second tab changed records since preview.
    const {records}=parse(raw);
    const updates=Object.entries(records).map(([name,data])=>{
      const k=key(name),previous=storage.getItem(k);
      const current=previous==null?undefined:decode(name,previous);
      if(current!==undefined&&!fields[name](current))throw Error('local');
      if(plain(name))return {k,previous,value:current??localPreference(storage,name)??data};
      return {k,previous,value:JSON.stringify(merge(name,current,data))};
    });
    const done=[];
    try{
      for(const entry of updates){
        storage.setItem(entry.k,entry.value);
        done.push(entry);
      }
    }catch(error){
      for(const {k,previous} of done.reverse()){
        if(previous==null)storage.removeItem(k);
        else storage.setItem(k,previous);
      }
      throw error;
    }
  }
  const api={parse,snapshot,restore,limit};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.JourneyTransfer=api;
})(typeof window==='undefined'?globalThis:window);
