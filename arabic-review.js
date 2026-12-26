(function(root,make){
  if(typeof module!=='undefined'&&module.exports)module.exports=make();
  else root.ArabicReview=make();
})(globalThis,()=>{
  'use strict';
  const key='tiktalk.arabic.review.v1';
  const adaptKey='tiktalk.arabic.adapt.v1';
  const levels=['sound','word','verse'], topics=['social','city','business','culture'];
  const ratings=['again','ok','known','heard'], day=86400000, days=[1,3,7,14,30];
  const limit=rating=>rating==='known'?days.length:rating==='heard'?days.length+2:0;
  const array=value=>Array.isArray(value)?value:[];
  const choices=value=>[...new Set(array(value).filter(t=>topics.includes(t)))];
  const valid=item=>item&&typeof item.word==='string'&&item.word.trim()&&
    ((typeof item.id==='string'&&item.id.trim())||Number.isSafeInteger(item.id))&&levels.includes(item.level);
  const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const at=(state,word)=>state?.words&&Object.hasOwn(state.words,word)?state.words[word]:null;

  // Short intervals use both the number of intervening ratings and elapsed
  // time. A learner who closes the app need not finish a session to see a retry.
  function schedule(rating,step,now,streak){
    if(rating==='known')return {dueStep:null,dueAt:now+day*days[streak-1]};
    if(rating==='heard'){
      if(streak>=3)return {dueStep:null,dueAt:now+day*days[streak-3]};
      return {dueStep:step+(streak===1?2:5),dueAt:now+(streak===1?10:60)*60000};
    }
    const missed=rating==='again';
    return {dueStep:step+(missed?1:2),dueAt:now+(missed?2:10)*60000};
  }
  function read(storage,items){
    let raw;
    try{raw=JSON.parse(storage.getItem(key));}catch{}
    const step=integer(raw?.step,0,1e9)?raw.step:0;
    const ids=new Map(array(items).filter(valid).map(i=>[i.id,i.word]));
    const history=step?array(raw?.history).slice(-Math.min(step,20)).filter(id=>ids.has(id)):[];
    const words=[];
    for(const word of new Set(ids.values())){
      const p=at(raw,word);
      if(!p||!ratings.includes(p.rating)||!integer(p.lastStep,1,step)||
        !integer(p.count,1,p.lastStep)||!integer(p.lastAt,0,8e15))continue;
      const {count,rating,lastAt,lastStep}=p;
      const lastId=ids.get(p.lastId)===word?p.lastId:null;
      const max=Math.min(count,limit(rating));
      const streak=max?(integer(p.streak,1,max)?p.streak:1):0;
      const dates=schedule(rating,lastStep,lastAt,streak);
      // An optional early replay keeps the original review date.
      if(dates.dueStep===null&&integer(p.dueAt,lastAt,dates.dueAt))dates.dueAt=p.dueAt;
      words.push([word,{count,rating,lastAt,lastStep,lastId,streak,...dates}]);
    }
    return {topics:choices(raw?.topics),step,history,words:Object.fromEntries(words)};
  }
  function write(storage,state){
    try{storage.setItem(key,JSON.stringify(state));return true;}catch{return false;}
  }
  function record(state,item,rating='heard',now=Date.now()){
    if(!valid(item)||!ratings.includes(rating))return state;
    const step=(state.step||0)+1, prev=at(state,item.word);
    const count=(prev?.count||0)+1;
    // Repeated plays on the same day do not manufacture a long recall streak.
    const same=prev?.rating===rating;
    const early=same&&prev.dueStep===null&&now<prev.dueAt;
    const streak=Math.min(limit(rating),(same?prev.streak:0)+(early?0:1));
    const dates=schedule(rating,step,now,streak);
    if(early)dates.dueAt=prev.dueAt;
    const entry={count,rating,streak,lastId:item.id,lastStep:step,lastAt:now,...dates};
    return {topics:choices(state.topics),step,history:[...array(state.history).slice(-19),item.id],
      words:{...state.words,[item.word]:entry}};
  }

  // Keep self-assessments separate from the portable review history. The
  // selected starting level remains authoritative after a new placement.
  function adapt(storage,items,base){
    if(!levels.includes(base))base=levels[0];
    let data;
    try{data=JSON.parse(storage?.getItem(adaptKey));}catch{}
    if(data?.base!==base||!levels.includes(data.level))data={};
    const auto=data.auto!==false, level=auto&&data.level||base;
    const recent=[];
    if(auto)for(const vote of array(data.recent).slice(-3)){
      const item=array(items).find(i=>valid(i)&&i.word===vote?.word&&i.level===level);
      if(!item||!['known','again'].includes(vote.rating)||recent.some(v=>v.word===item.word))continue;
      recent.push({word:item.word,rating:vote.rating,recall:vote.recall===true&&vote.rating==='known'});
    }
    return {base,level,auto,recent};
  }
  function saveAdapt(storage,model){
    try{storage.setItem(adaptKey,JSON.stringify(model));return true;}catch{return false;}
  }
  function assess(model,item,rating,before,now=Date.now()){
    if(!model.auto||!valid(item)||item.level!==model.level||!['known','again'].includes(rating))return model;
    const previous=at(before,item.word);
    const due=previous&&(now>=previous.dueAt||previous.dueStep!==null&&before.step>=previous.dueStep);
    const recent=model.recent.filter(v=>v.word!==item.word).slice(-2);
    const recalled=model.recent.some(v=>v.word===item.word&&v.recall);
    recent.push({word:item.word,rating,recall:rating==='known'&&!!(due||recalled)});
    // Three different phrases, or two including a spaced review. Alternate
    // speakers, loops, silent views and passive completions earn no extra votes.
    const misses=recent.filter(v=>v.rating==='again').length;
    const ready=!misses&&(recent.length===3||recent.length===2&&recent.some(v=>v.recall));
    const shift=misses>=2?-1:ready?1:0;
    const level=levels[levels.indexOf(model.level)+shift];
    return shift&&level?{...model,level,recent:[]}:{...model,recent};
  }

  // One suggestion per word. Replan after every rating so that a word can
  // return with another speaker or exactly the same recording.
  function plan(items,state,level,now=Date.now()){
    const max=Math.max(0,levels.indexOf(level));
    const selected=choices(state?.topics), history=array(state?.history);
    const eligible=array(items).filter(i=>valid(i)&&levels.indexOf(i.level)<=max);
    const match=eligible.filter(i=>array(i.topics).some(t=>selected.includes(t)));
    const pool=match.length?match:eligible;
    const variants=new Map(), lastTopic=new Map();
    for(const item of pool){
      if(!variants.has(item.word))variants.set(item.word,[]);
      variants.get(item.word).push(item);
      const seen=history.lastIndexOf(item.id);
      for(const t of array(item.topics))lastTopic.set(t,Math.max(lastTopic.get(t)??-1,seen));
    }
    const rank=i=>levels.indexOf(i.level);
    const recent=i=>{
      const relevant=array(i.topics).filter(t=>!match.length||selected.includes(t));
      return relevant.length?Math.min(...relevant.map(t=>lastTopic.get(t)??-1)):-1;
    };
    const ready=[], fresh=[], practice=[];
    for(const [word,clips] of variants){
      const p=at(state,word);
      clips.sort((a,b)=>Number(a.id===p?.lastId)-Number(b.id===p?.lastId)||
        rank(b)-rank(a)||history.lastIndexOf(a.id)-history.lastIndexOf(b.id));
      const item=clips[0];
      if(!p){fresh.push({item,reason:'new'});continue;}
      const due=now>=p.dueAt, next=p.dueStep!==null&&state.step>=p.dueStep;
      if(due||next){
        const reason=p.rating==='again'?'again':due?'review':'repeat';
        ready.push({item,reason,p,due});
      }else{
        practice.push({item,reason:p.rating==='again'?'again':'practice',p});
      }
    }
    fresh.sort((a,b)=>rank(b.item)-rank(a.item)||recent(a.item)-recent(b.item));
    ready.sort((a,b)=>Number(b.due)-Number(a.due)||
      (a.due?a.p.dueAt-b.p.dueAt:a.p.dueStep-b.p.dueStep)||a.p.lastStep-b.p.lastStep);
    practice.sort((a,b)=>a.p.lastStep-b.p.lastStep);
    // With two hard words, repeatedly giving "again" should not crowd out
    // every new word. After two retries, give one fresh example a turn.
    const twoRetries=ready.length&&fresh.length&&now-ready[0].p.lastAt<day&&
      [state.step,state.step-1].every(s=>Object.values(state.words).some(p=>p.lastStep===s&&p.count>1));
    const [first,second]=twoRetries?[fresh,ready]:[ready,fresh];
    const queue=[];
    for(let n=0;n<Math.max(first.length,second.length);n++){
      if(first[n])queue.push(first[n]);
      if(second[n])queue.push(second[n]);
    }
    return queue.concat(practice).map(({item,reason})=>({item,reason}));
  }
  return {key,read,write,record,plan,adaptKey,adapt,saveAdapt,assess};
});
