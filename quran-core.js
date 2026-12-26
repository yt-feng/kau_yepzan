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
  // Ignore vowel marks only when finding a phrase. Render every original mark.
  const plain = s=>s.normalize('NFC').replace(/[\u064B-\u0652\u0670]/g,'');
  function locate(text, phrase) {
    const words=text.split(' '), parts=plain(phrase).split(' ');
    const i=words.findIndex((_,k)=>parts.every((p,n)=>plain(words[k+n]||'')===p));
    return i<0 ? null : [words.slice(0,i).join(' '),words.slice(i,i+parts.length).join(' '),words.slice(i+parts.length).join(' ')];
  }
  // Only numbered
  // verses and full supplications are contexts. Cue 0 is an extra opening.
  if (root.QuranReels && Array.isArray(root.QuranCatalog)) {
    const words = [
      ['ease','يُسْرًا','yusrā','Ease','容易、宽舒','سهولة وفرج'],
      ['name','بِسْمِ اللَّهِ','bismi llāh','In the name of Allah','奉真主之名','البدء باسم الله'],
      ['merciful','الرَّحْمَٰنِ الرَّحِيمِ','ar-raḥmāni r-raḥīm','The Most Compassionate, the Most Merciful','至仁至慈的主','اسمان لله يدلان على الرحمة'],
      ['city','الْبَلَدِ','al-balad','The city','这座城','المدينة'],
      ['human','إِنَّ الْإِنسَانَ','inna l-insāna','Indeed, the human being…','人的确……','توكيد الكلام عن الإنسان'],
      ['believers','الَّذِينَ آمَنُوا','alladhīna āmanū','Those who believe','信道的人们','المؤمنون'],
      ['patience','وَتَوَاصَوْا بِالصَّبْرِ','wa-tawāṣaw biṣ-ṣabr','And urged one another to be patient','并彼此劝勉忍耐','وأوصى بعضهم بعضًا بالصبر'],
      ['night','وَاللَّيْلِ','wa-l-layli','By the night','以黑夜起誓','القسم بالليل'],
      ['daylight','وَالنَّهَارِ','wa-n-nahāri','By the day','以白昼起誓','القسم بالنهار'],
      ['orphan','الْيَتِيمَ','al-yatīm','The orphan','孤儿','من فقد أباه في صغره'],
      ['read','اقْرَأْ','iqraʾ','Read!','你读吧','أمر بالقراءة'],
      ['angels','الْمَلَائِكَةُ','al-malāʾikatu','The angels','众天使','جمع مَلَك'],
      ['proof','الْبَيِّنَةُ','al-bayyina','The clear proof','明证','الحجّة الواضحة'],
      ['thatDay','يَوْمَئِذٍ','yawmaʾidhin','On that day','在那一天','في ذلك اليوم'],
      ['weight','مِثْقَالَ ذَرَّةٍ','mithqāla dharratin','The weight of a speck','微尘之重','وزن ذرّة'],
      ['know','وَمَا أَدْرَاكَ','wa-mā adrāka','And what can make you know…?','你怎能知道……？','وما الذي أعلمك؟'],
      ['soon','سَوْفَ تَعْلَمُونَ','sawfa taʿlamūn','You will come to know','你们将会知道','ستعلمون'],
      ['words','بِكَلِمَاتِ اللَّهِ','bi-kalimāti llāh','In the words of Allah','借真主的言辞','الاستعاذة بكلمات الله'],
      ['ask','أَسْأَلُكَ','asʾaluka','I ask You','我向你祈求','أطلب منك'],
      ['forgive','اغْفِرْ','ighfir','Forgive','求你饶恕','طلب المغفرة'],
      ['glory','سُبْحَانَكَ','subḥānaka','Glory be to You','赞你超绝','أنزّهك عن كل نقص'],
      ['ourLord','رَبَّنَا','rabbanā','Our Lord','我们的主啊','يا ربّنا'],
      ['pardon','أَسْتَغْفِرُ اللَّهَ','astaghfiru llāh','I seek Allah’s forgiveness','我向真主求饶恕','أطلب من الله المغفرة'],
      ['bless','بَارَكَ اللَّهُ','bāraka llāhu','May Allah grant blessings','愿真主赐福','دعاء بالبركة من الله'],
      ['mercy','بِرَحْمَتِكَ','bi-raḥmatika','By Your mercy','凭你的慈悯','بفضل رحمتك']
    ];
    // Strip vowel marks once per verse rather than once per candidate word.
    const searchLines=root.QuranCatalog.flatMap(({id,cues})=>cues.filter(c=>c.n>0)
      .map(c=>[id,c.n,' '+plain(c.ar)+' ']));
    const extend = m => {
      // Keep the original pairs first, including the 113/114 endings quiz.
      const seen = new Set(m.refs.map(([id,n]) => id + ':' + n));
      const needle=' '+plain(m.ar)+' ';
      for(const [id,n,text] of searchLines){
        if(text.includes(needle)&&!seen.has(id+':'+n))m.refs.push([id,n]);
      }
    };
    motifs.forEach(extend);
    for (const [id,ar,latin,...hint] of words) {
      const m = {id,ar,latin,hint,refs:[]};
      extend(m);
      if (m.refs.length > 1) motifs.push(m);
    }
  }
  // The last-word contrast measures a different skill from recognizing aʿūdhu.
  const exercises=motifs.flatMap(m=>['listen','recall'].map(skill=>({m,skill})));
  exercises.push({m:{id:'endings',ar:endings.map(x=>x.ar).join(' / '),refs:endings.map(x=>x.ref)},skill:'listen'});
  function target(m,skill,refs){
    if(skill==='listen' && m.id==='refuge' && refs.every(([id])=>id==='113'||id==='114')) return 'endings';
    return m.id;
  }
  function read(storage, items) {
    let data;
    try { data=JSON.parse(storage.getItem(key)); } catch {}
    const ids=items.map(i=>i.id);
    const allowed=new Set([...ids,...(root.QuranReels||[]).map(x=>x.key)]);
    const saved=Array.isArray(data?.saved) ? [...new Set(data.saved.filter(id=>allowed.has(id)))] : [];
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
  function pair(m,id,iteration=0,cues) {
    const first=m.refs.find(ref=>ref[0]===id&&(!cues||cues.some(c=>c.n===ref[1])))||m.refs[0];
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
