(function (root) {
  'use strict';
  const TOPICS = ['daily', 'food', 'work', 'sounds', 'culture'];
  const FOCUS = ['balanced', 'conversation', 'listening', 'vocabulary'];
  // What can the learner do with this expression? Kept separate from its subject.
  const englishSkills = {
    conversation: ['A002','A005','A006','A010','A014','A017','A018','A019','A025','A026','A027'],
    listening: ['A001','A007','A009','A011','A013','A022','A024','A027','A028'],
    vocabulary: ['A000','A003','A004','A012','A016','A020','A021','A022','A023','A026','A028','A029']
  };
  const skills = item => item.skills || FOCUS.slice(1).filter(k=>englishSkills[k].includes(item.id));
  const KEY = 'tiktalk.learning.v1';
  const DAY = 86400000;
  function day(at = Date.now()) {
    const d = new Date(at);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function defaults() {
    return { onboarded: false, focus:'balanced', level: 1, topics: ['daily', 'food'], goal: 3, support: 'any', muted: true, rate: 1, loops: {}, postcards: {}, favorites: {}, likes: {}, answers: {}, completed: {}, shadowing: {}, feedback: {}, activeId: '', lastDay: '', streak: 0 };
  }
  function normalize(raw) {
    const s = { ...defaults(), ...(raw && typeof raw === 'object' ? raw : {}) };
    s.level = [1, 2, 3].includes(Number(s.level)) ? Number(s.level) : 1;
    if (!FOCUS.includes(s.focus)) s.focus='balanced';
    s.goal = [3, 5, 10].includes(Number(s.goal)) ? Number(s.goal) : 3;
    s.topics = Array.isArray(s.topics) ? s.topics.filter(t => TOPICS.includes(t)) : ['daily', 'food'];
    if (!s.topics.length) s.topics = ['daily', 'food'];
    s.support = ['any', 'english', 'arabic'].includes(s.support) ? s.support : 'any';
    s.rate = [0.5, 0.75, 1, 1.25, 1.5].includes(Number(s.rate)) ? Number(s.rate) : 1;
    ['loops', 'postcards', 'favorites', 'likes', 'answers', 'completed', 'shadowing', 'feedback'].forEach(k => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    return s;
  }
  function read(storage) {
    try {
      const raw = storage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
      // The previous player stored its records under a site-specific prefix.
      let previousKey;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key?.endsWith('ShortsState.v2')) continue;
        if (previousKey) return defaults();
        previousKey = key;
      }
      if (!previousKey) return defaults();
      const old = JSON.parse(storage.getItem(previousKey) || '{}');
      return normalize({ favorites: old.favorites, likes: old.likes, answers: old.answers, completed: old.completed, muted: old.muted !== false, rate: old.rate });
    } catch { return defaults(); }
  }
  function write(storage, state) { try { storage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
  function watched(media) {
    if (!Number.isFinite(media.duration) || media.duration <= 0) return false;
    let seconds=0;
    const ranges=media.played;
    for (let i=0;i<ranges.length;i++) seconds+=ranges.end(i)-ranges.start(i);
    return seconds>=media.duration*.8;
  }
  // Similarity is local to a course and teaching track. No audio, recognized
  // text, or per-word values enter the saved progress or the transfer file.
  const speechTrack=id=>/^C\d{2}$/.test(id)?'zh-ar':/^E\d{2}$/.test(id)?'zh-en':'en';
  const speechKey=id=>'tiktalk.voice.'+speechTrack(id)+'.v1';
  const validScore=score=>Number.isFinite(score)&&score>=0&&score<=100;
  function speechHistory(id,at){
    try{
      const entries=JSON.parse(root.localStorage.getItem(speechKey(id)));
      if(!Array.isArray(entries))return [];
      const seen=new Set();
      return entries.filter(e=>{
        if(!e||typeof e.id!=='string'||!/^(A\d{3}|[CE]\d{2})$/.test(e.id)||
          speechTrack(id)!==speechTrack(e.id)||seen.has(e.id)||!validScore(e.score)||
          !Number.isFinite(e.at)||e.at>at||e.at<at-21*DAY)return false;
        seen.add(e.id);
        return true;
      }).slice(0,3);
    }catch{return [];}
  }
  function recordSpeech(id,result,at=Date.now()){
    if(typeof id!=='string'||!/^(A\d{3}|[CE]\d{2})$/.test(id)||
        result?.reliable!==true||!validScore(result.score)||!Number.isFinite(at))return false;
    const recent=speechHistory(id,at).filter(e=>e.id!==id);
    recent.unshift({id,score:result.score,at});
    try{root.localStorage.setItem(speechKey(id),JSON.stringify(recent.slice(0,3)));return true;}
    catch{return false;}
  }
  // Each clip contributes one first attempt and at most one self-assessment.
  // Preserve the chosen level and all caption settings. Watching or repeatedly
  // playing a sample alone says nothing about comprehension.
  function targetLevel(s, ceiling=3, id='', at=Date.now()) {
    const since=s.levelSetAt||0, base=Math.min(s.level,ceiling);
    const recent=Object.entries(s.answers).filter(([,a])=>a && typeof a.firstCorrect==='boolean' && (a.firstAt||a.at)>since)
      .sort(([,a],[,b])=>(b.firstAt||b.at)-(a.firstAt||a.at)).slice(0,5);
    // Fresh answers eventually outweigh old self-reports, even when someone
    // stops using the optional read-along controls.
    const oldest=recent[4]?.[1];
    const speech=speechHistory(id,at).filter(e=>e.at>since&&(!oldest||e.at>=(oldest.firstAt||oldest.at)));
    const speaking=Object.values(s.shadowing||{}).filter(r=>r?.at>since && typeof r.ok==='boolean' &&
      (!oldest || r.at>=(oldest.firstAt||oldest.at)))
      .sort((a,b)=>b.at-a.at).slice(0,4);
    const struggled=speaking.filter(r=>!r.ok).length;
    const misses=recent.filter(([,a])=>!a.firstCorrect).length;
    const n=recent.length;
    if ((n>=4 && misses>=.6*n) || (misses>=2 && struggled>=2) || struggled>=3 ||
      (speech.length===3 && speech.every(e=>e.score<48))) return Math.max(1,base-1);
    const independent=recent.filter(([,a])=>a.firstCorrect&&!a.firstHelp);
    const engaged=independent.filter(([id])=>s.completed?.[id]?.at>since ||
      (s.postcards?.[id]?.earned>since && s.postcards[id].assisted===false)).length;
    // Completed viewing or unaided dictation can bring a challenge forward by
    // one question. Two difficult read-alongs put that increase on hold.
    const ready=speech.length===3?speech.every(e=>e.score>=74):
      (n>=4 || engaged>=2 || speaking.length-struggled>=2);
    if (struggled<2 && independent.length>=3 && independent.length>=.8*n &&
        ready) return Math.min(ceiling,base+1);
    return base;
  }
  function due(item, s, at = Date.now()) {
    const a = s.answers[item.id];
    return !!a && (!a.correct || (a.dueAt || 0) <= at);
  }
  // The English-led Mandarin track currently has two stages.
  const ceilingFor=item=>item?.course==='zh' && item.teach==='en'?2:3;
  function signals(item, s, at = Date.now(), level = targetLevel(s,ceilingFor(item),item.id,at)) {
    return {
      focus: !!s.focus && s.focus !== 'balanced' && skills(item).includes(s.focus),
      interest: s.topics.includes(item.topic),
      due: due(item,s,at),
      fit: item.level === level,
      adjustment: level-Math.min(s.level,ceilingFor(item)),
      liked: !!s.likes[item.id]
    };
  }
  function rank(items, s, at = Date.now()) {
    const level = targetLevel(s,ceilingFor(items[0]),items[0]?.id,at);
    const pool=items.filter(i => i.course==='zh' || i.topic !== 'culture' || s.topics.includes('culture'));
    const liked=new Set(pool.filter(i=>s.likes[i.id]).map(i=>i.topic));
    const downrank=new Set(pool.filter(i=>s.feedback[i.id]==='less').map(i=>i.topic));
    const weak=new Set(pool.filter(i=>s.answers[i.id]?.correct===false).flatMap(skills));
    const candidates=pool.map((item, index) => {
      const match=signals(item,s,at,level);
      let score = 100 - Math.abs(item.level-level)*42 + (match.interest ? 60 : 0);
      if (match.focus) score+=72;
      if (skills(item).some(k=>weak.has(k))) score+=12;
      if (item.level > level) score -= 15;
      if (match.due) score += 68;
      else if (s.answers[item.id]?.correct) score -= 115;
      else if (s.completed[item.id]) score -= 12;
      if (match.liked) score += 8;
      if (liked.has(item.topic)) score += 18;
      if (downrank.has(item.topic)) score -= 18;
      if (s.feedback[item.id] === 'less') score -= 300;
      if (item.voice && s.support !== 'any') score += (s.support === 'english') === (item.voice === 'Pure English') ? 24 : -12;
      return {item, score, index};
    });
    // Re-rank a small catalog after each pick. Avoid repeating the same author
    // and leave room for a fresh subject after two similar recommendations.
    const queue=[];
    while(candidates.length) {
      const prev=queue.at(-1);
      const diversity = i => (i.creator && i.creator===prev?.creator ? 26 : 0) +
        (i.topic===prev?.topic && i.topic===queue.at(-2)?.topic ? 52 : 0);
      candidates.sort((a,b)=> (b.score-diversity(b.item)) - (a.score-diversity(a.item)) || a.index-b.index);
      queue.push(candidates.shift().item);
    }
    return queue;
  }
  function review(items, s, at = Date.now()) {
    return items.filter(i => s.favorites[i.id] || due(i,s,at)).sort((a,b) => Number(due(b,s,at))-Number(due(a,s,at)));
  }
  // One overdue question, then the unfinished lesson and fresh recommendations.
  // Don't reveal the target when the learner returns for an unaided review.
  function plan(items, state, starter, at = Date.now()) {
    const ranked=rank(items,state,at);
    const pending=ranked.filter(i=>state.feedback[i.id]!=='less' && due(i,state,at))
      .sort((a,b)=>(state.answers[a.id].dueAt||0)-(state.answers[b.id].dueAt||0));
    const fresh=ranked.filter(i=>state.feedback[i.id]!=='less' && !state.answers[i.id]);
    const active=fresh.find(i=>i.id===state.activeId && !state.completed[i.id]);
    const first=!state.onboarded && !state.activeId && !Object.keys(state.answers).length &&
      !Object.keys(state.likes).length && !Object.keys(state.feedback).length &&
      state.focus==='balanced' && state.level===1 &&
      (state.topics.length===TOPICS.length || (starter==='A010' && state.topics.join(',')==='daily,food'))
      ? fresh.find(i=>i.id===starter) : null;
    const order=[pending[0],active,first,...fresh,...pending,...ranked.filter(i=>state.feedback[i.id]!=='less')];
    const choices=Array.from(new Set(order.filter(Boolean)));
    return (choices.length?choices:ranked).map(item=>({
      item, kind:due(item,state,at)?'review':item===active?'resume':item===first?'starter':state.answers[item.id]?.correct?'repeat':'new'
    }));
  }
  function questionChoices(item, random = Math.random) {
    const choices = item.answers.map((text, index) => ({text, index}))
      .filter(choice => typeof choice.text === 'string' && choice.text.trim());
    for (let i = choices.length - 1; i > 0; i--) {
      const next = Math.floor(random() * (i + 1));
      [choices[i], choices[next]] = [choices[next], choices[i]];
    }
    return choices;
  }
  function answer(s, item, selected, at = Date.now(), blindReview = false, helped = false) {
    const old = s.answers[item.id];
    const correct = Number(selected) === Number(item.correctIndex);
    const firstRecognition = correct && !old?.recognizedAt;
    // Same-day retries do not inflate progress or lengthen the review interval.
    const newReview = correct && old?.recognizedAt && (old.dueAt || 0) <= at && day(old.at) !== day(at);
    const reviews = (old?.reviews || 0) + Number(!!newReview);
    s.answers[item.id] = {
      recalledAt: old?.recalledAt || (blindReview && newReview && old.correct ? at : null),
      selected: Number(selected), correct, firstCorrect: old?.firstCorrect ?? old?.correct ?? correct,
      firstHelp: old ? !!old.firstHelp : !!helped,
      firstAt: old?.firstAt || old?.at || at,
      at, date: day(at), recognizedAt: old?.recognizedAt || (correct ? at : null),
      recognizedDay: old?.recognizedDay || (correct ? day(at) : null), reviews,
      dueAt: correct ? (old?.correct && !newReview && old.dueAt > at ? old.dueAt : at + Math.min(7, 2 ** reviews) * DAY) : at
    };
    if (correct && s.lastDay !== day(at)) {
      const yesterday = new Date(at); yesterday.setDate(yesterday.getDate()-1);
      s.streak = s.lastDay === day(yesterday) ? (s.streak || 0)+1 : 1;
      s.lastDay = day(at);
    }
    return {correct, firstRecognition, reviews};
  }
  function metrics(items, s, at = Date.now()) {
    const answers = items.map(i => s.answers[i.id]).filter(Boolean);
    return { recalled: answers.filter(a=>a.recalledAt).length, today: answers.filter(a => a.recognizedDay === day(at)).length, recognized: answers.filter(a => a.recognizedAt || a.correct).length, saved: items.filter(i => s.favorites[i.id]).length, due: items.filter(i => due(i,s,at)).length };
  }
  // Treat a trackpad flick and its momentum as one step. null leaves the
  // event to the page at an edge, 0 absorbs small deltas or momentum.
  function createWheelPager() {
    let last = -Infinity, distance = 0, stepped = false;
    return function (pixels, time, index, count) {
      const direction = Math.sign(pixels);
      if (time - last > 180 || distance * direction < 0) {
        distance = 0;
        stepped = false;
      }
      last = time;
      if (stepped) return 0;
      if (index + direction < 0 || index + direction >= count) return null;
      distance += pixels;
      if (Math.abs(distance) < 28) return 0;
      stepped = true;
      return direction;
    };
  }
  const api = { TOPICS, FOCUS, skills, signals, KEY, day, defaults, normalize, read, write, watched, recordSpeech, targetLevel, rank, review, plan, questionChoices, answer, metrics, due, createWheelPager };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LearningCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
