// Plan by audio time. Each matrix job fetches only the ayahs in its batch.
const fs=require('node:fs');
require('../../quran-catalog.js');
require('../../quran-reels.js');
require('../../quran-feed.js');

const duration=reel=>{
  const {cues}=QuranFeed.cut(reel);
  const seconds=cues.at(-1).end-cues[0].start;
  if(!(seconds>0 && Number.isFinite(seconds)))throw Error('Invalid duration: '+reel.key);
  return seconds;
};

function chapterSample(){
  const shortlist=new Map();
  for(let i=2;i<=77;i++){
    const options=QuranReels.filter(r=>Number(r.id)===i && r.featured===true);
    if(!options.length)throw Error('Missing featured passage in chapter '+i);
    shortlist.set(i,options.map(r=>({key:r.key,scene:r.scene,seconds:duration(r)})));
  }
  // Match distinct scenes to distinct chapters. Start with clips in the
  // preferred duration band and broaden the choices for missing scenes.
  const inBand=c=>c.seconds>=12 && c.seconds<=40;
  const penalty=c=>(inBand(c)?0:1000)+Math.abs(c.seconds-24);
  const byScene=new Map();
  for(const [id,options] of shortlist){
    for(const clip of options){
      if(!byScene.has(clip.scene))byScene.set(clip.scene,[]);
      byScene.get(clip.scene).push({id,...clip});
    }
  }
  for(const clips of byScene.values())clips.sort((a,b)=>penalty(a)-penalty(b));
  const scenes=[...byScene.keys()].sort((a,b)=>byScene.get(a).length-byScene.get(b).length);
  const picks=new Map();
  function match(scene,seen,preferredOnly){
    for(const clip of byScene.get(scene)){
      if(seen.has(clip.id) || (preferredOnly && !inBand(clip)))continue;
      seen.add(clip.id);
      const prior=picks.get(clip.id);
      if(!prior || match(prior.scene,seen,preferredOnly)){
        picks.set(clip.id,clip);
        return true;
      }
    }
    return false;
  }
  const remaining=scenes.filter(s=>!match(s,new Set(),true));
  remaining.forEach(s=>match(s,new Set(),false));
  const counts=new Map();
  const count=c=>counts.get(c.scene)||0;
  const register=c=>counts.set(c.scene,count(c)+1);
  picks.forEach(register);
  for(const [id,options] of shortlist){
    if(picks.has(id))continue;
    const rank=c=>penalty(c)+count(c)*3;
    const choice=options.sort((a,b)=>rank(a)-rank(b))[0];
    register(choice);
    picks.set(id,choice);
  }
  const missing=[...new Set(QuranReels.map(r=>r.scene))].filter(s=>!counts.has(s));
  if(missing.length)console.warn('Scenes without a selected passage:',missing.join(', '));
  console.log(picks.size,'chapters,',counts.size,'scenes,',[...picks.values()].filter(inBand).length,'in 12–40 seconds');
  return [...picks.values()].map(c=>c.key);
}

const requested=(process.env.KEYS||'').trim();
const keys=requested==='featured'?QuranReels.filter(x=>x.featured).map(x=>x.key):requested==='chapters'?chapterSample():
  requested==='all'?QuranReels.map(x=>x.key):[...new Set(requested.split(',').map(x=>x.trim()))];
const plan=keys.map(key=>{
  if(!QuranFeed.byKey.has(key))throw Error('Unknown reel key: '+key);
  return {key,duration:duration(QuranFeed.byKey.get(key))};
}).sort((a,b)=>b.duration-a.duration);
const seconds=plan.reduce((s,x)=>s+x.duration,0);
// GitHub caps a matrix at 256 jobs. Leave room for uneven passage lengths.
const parts=requested==='chapters'?10:Math.min(plan.length,240,Math.ceil(seconds/600));
const bins=Array.from({length:parts},()=>({seconds:0,keys:[]}));
for(const clip of plan){
  const dst=bins.reduce((a,b)=>a.seconds<=b.seconds?a:b);
  dst.keys.push(clip.key);
  dst.seconds+=clip.duration;
}
const batches=bins.map(({keys,seconds},i)=>({keys:keys.join(','),number:i+1,seconds:Math.ceil(seconds)}));
console.log(keys.length,'clips,',Math.round(seconds),'seconds,',bins.length,'jobs');
fs.appendFileSync(process.env.GITHUB_OUTPUT,'batches='+JSON.stringify(batches)+'\n');
fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## '+keys.length+' short films · '+Math.round(seconds/60)+' min\n\n'+
  batches.map(b=>'**Part '+b.number+'** · '+b.seconds+' s\n\n'+b.keys.replaceAll(',',', ')+'\n\n').join(''));
