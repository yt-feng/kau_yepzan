// A reference is [catalogue id, verse number]. Supplications have one full cue.
// Relations point to complete audio windows. They do not imply word-level timings.
(function(root) {
  'use strict';
  const key='tiktalk.quran.v1';
  const themes = {
    '112':'night', '113':'dawn', '114':'dusk', 'OD-121':'night', 'OD-139':'dawn',
    'OD-001':'dawn', 'OD-017':'dusk', 'OD-180':'dawn', 'OD-193':'night', 'OD-097':'dusk'
  };
  const motifs = [
    {id:'refuge', ar:'أَعُوذُ', latin:'aʿūdhu', hint:['I seek refuge','我寻求庇护','أَلْتَجِئُ'],
      refs:[['113',1],['114',1],['OD-097',1],['OD-121',1],['OD-193',1],['OD-017',1]]},
    {id:'say', ar:'قُلْ', latin:'qul', hint:['Say','你说','أمرٌ بالقول'],
      refs:[['112',1],['113',1],['114',1]]},
    {id:'from', ar:'مِن شَرِّ مَا خَلَقَ', latin:'min sharri mā khalaq',
      hint:['From the evil of what He created','免遭他所创造之物的伤害','الاستعاذة من شرّ المخلوقات'],
      refs:[['113',2],['OD-097',1]]},
    {id:'praise', ar:'الْحَمْدُ', latin:'al-ḥamdu', hint:['Praise','赞颂','الثناء'],
      refs:[['OD-001',1],['OD-180',1]]},
    {id:'call', ar:'اللَّهُمَّ', latin:'Allāhumma', hint:['O Allah','真主啊','يا الله'],
      refs:[['OD-139',1],['OD-121',1],['OD-017',1]]}
  ];
  const endings=[
    {ar:'الْفَلَقِ', latin:'al-falaq', hint:['Daybreak','曙光','الصبح'], ref:['113',1]},
    {ar:'النَّاسِ', latin:'an-nās', hint:['Humankind','世人','البشر'], ref:['114',1]}
  ];
  // The last-word contrast measures a different skill from recognizing aʿūdhu.
  const exercises=motifs.flatMap(m=>['listen','recall'].map(skill=>({m,skill})));
  exercises.push({m:{id:'endings',ar:endings.map(x=>x.ar).join(' / '),refs:endings.map(x=>x.ref)},skill:'listen'});
  function target(m,skill,refs){
    if(skill==='listen' && m.id==='refuge' && refs.every(([id])=>id==='113'||id==='114')) return 'endings';
    return m.id;
  }
  // Ignore vowel marks only when finding a phrase. Render every original mark.
  const plain = s=>s.normalize('NFC').replace(/[\u064B-\u0652\u0670]/g,'');
  function locate(text, phrase) {
    const words=text.split(' '), parts=plain(phrase).split(' ');
    const i=words.findIndex((_,k)=>parts.every((p,n)=>plain(words[k+n]||'')===p));
    return i<0 ? null : [words.slice(0,i).join(' '),words.slice(i,i+parts.length).join(' '),words.slice(i+parts.length).join(' ')];
  }
  function read(storage, items) {
    let data;
    try { data=JSON.parse(storage.getItem(key)); } catch {}
    const ids=items.map(i=>i.id);
    const saved=Array.isArray(data?.saved) ? ids.filter(id=>data.saved.includes(id)) : [];
    const cards={};
    for(const {m,skill} of exercises) {
      const k=m.id+'-'+skill;
      const card=data?.cards?.[k];
      const validDate=s=>typeof s==='string' && Number.isFinite(Date.parse(s));
      if(validDate(card?.due) && validDate(card.last_review) && Date.parse(card.due)>=Date.parse(card.last_review) &&
        [1,2,3].includes(card.state) && Number.isFinite(card.stability) && card.stability>0 &&
        Number.isFinite(card.difficulty) && card.difficulty>=1 && card.difficulty<=10 &&
        ['reps','lapses','learning_steps','scheduled_days'].every(f=>Number.isSafeInteger(card[f])&&card[f]>=0)
        && card.reps>0) cards[k]=card;
    }
    return {saved,cards,last:ids.includes(data?.last)?data.last:'113'};
  }
  function listFor(id) {return motifs.filter(m=>m.refs.some(([k])=>k===id));}
  // Revisit a different recording on later reviews of the same skill.
  function pair(m,id,iteration=0) {
    const first=m.refs.find(ref=>ref[0]===id)||m.refs[0];
    const rest=m.refs.filter(r=>r!==first);
    return [first,rest[iteration%rest.length]];
  }
  function queue(cards,now=Date.now()) {
    return exercises.map(({m,skill})=>{
      const card=cards[m.id+'-'+skill];
      const due=card?Date.parse(card.due):Infinity;
      return {m,skill,card,due};
    }).filter(x=>x.due<=now).sort((a,b)=>a.due-b.due);
  }
  function grade(cards, id, skill, remembered, now=new Date()) {
    if(!exercises.some(e=>e.m.id===id&&e.skill===skill)||typeof remembered!=='boolean') throw new TypeError('Unknown exercise');
    const {fsrs,Rating,createEmptyCard}=root.FSRS;
    const k=id+'-'+skill, prev=cards[k];
    // Extra practice before the due time must not inflate memory estimates.
    if(prev && Date.parse(prev.due)>now.getTime()) return {card:prev,changed:false};
    const engine=fsrs({enable_fuzz:false,learning_steps:['1m'],relearning_steps:['5m']});
    const score=remembered?Rating.Good:Rating.Again;
    const next=prior=>engine.next(prior,now,score).card;
    let card;
    try {card=next(prev||createEmptyCard(now));} catch {card=next(createEmptyCard(now));}
    cards[k]=JSON.parse(JSON.stringify(card));
    return {card:cards[k],changed:true};
  }
  const cueAt=(item,time)=>item.cues.find(c=>time<c.end)||item.cues.at(-1);
  root.QuranStudy={key, themes,motifs,endings,exercises,target,plain,locate,read,listFor,pair,queue,grade,cueAt};
})(typeof window==='undefined'?globalThis:window);
