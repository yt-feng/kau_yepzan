// Balance runner time by total audio length rather than by clip count.
const fs=require('node:fs');
require('../../quran-catalog.js');
require('../../quran-reels.js');
require('../../quran-feed.js');
const requested=process.env.KEYS.trim();
const keys=requested==='all'?QuranReels.map(x=>x.key):[...new Set(requested.split(',').map(x=>x.trim()))];
const plan=keys.map(key=>{
  if(!QuranFeed.byKey.has(key))throw Error('Unknown reel key');
  const {cues}=QuranFeed.cut(QuranFeed.byKey.get(key));
  return {key,duration:cues.at(-1).end-cues[0].start};
}).sort((a,b)=>b.duration-a.duration);
const seconds=plan.reduce((s,x)=>s+x.duration,0);
const bins=Array.from({length:Math.min(8,Math.ceil(seconds/500))},()=>({seconds:0,keys:[]}));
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
