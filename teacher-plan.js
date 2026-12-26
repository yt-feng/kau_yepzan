// One starter plan shared by the Arabic and Quran entry points.
(function (root) {
  'use strict';
  const KEY='tiktalk.teacher.v1';
  const topics={social:'日常社交',travel:'旅行出行',business:'职场商务'};
  const scenes={
    social:[1,2,3,4,5,6,8,9,12,14,17,18,24],
    travel:[2,6,7,10,11,12,13,16,22,23],
    business:[4,9,15,19,20,21]
  };
  const requires={T13:'T10',T16:'T13',T20:'T19',T21:'T20',T22:'T07'};
  const speak=[4,5,9,11,12,14,15,18,21,22,23];
  const today=()=>new Date(Date.now()).toDateString();
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;

  function create(course){
    const originals=new Map((root.ArabicShorts||[]).map(c=>[c.id,c]));
    const rows=(root.TeacherVideos||[]).filter(v=>originals.has(v.source))
      .map(v=>({...v,clip:originals.get(v.source)}));
    const byId=new Map(rows.map(v=>[v.id,v]));
    // Different phrases can teach the same word (e.g. 我饿了 / 我渴了).
    const key=v=>rows.find(r=>r.focus===v.focus).id;
    let saved;
    try{saved=JSON.parse(root.localStorage.getItem(KEY));}catch{}
    const history=Array.isArray(saved?.history)?saved.history.filter(h=>byId.has(h?.id)&&count(h.turn)).slice(-36):[];
    if(!history.length)saved=null;
    const state={
      history, pos:Math.min(count(saved?.pos),history.length-1), step:count(saved?.step),
      words:{},seen:{}, interests:Object.keys(topics).filter(k=>Array.isArray(saved?.interests)&&saved.interests.includes(k)),
      goal:saved?.goal==='speak'?'speak':'listen',
      scores:Array.isArray(saved?.scores)?saved.scores.filter(s=>byId.has(s?.id)&&Number.isFinite(s.score)).slice(-3):[]
    };
    for(const v of rows){
      const old=saved?.words?.[v.id];
      state.seen[v.id]=count(saved?.seen?.[v.id]);
      if(v.id===key(v))state.words[v.id]={turn:count(old?.turn),last:count(old?.last),wait:count(old?.wait),
        wins:count(old?.wins),credit:typeof old?.credit==='string'?old.credit:null,urgent:old?.urgent===true};
    }
    const save=()=>{try{root.localStorage.setItem(KEY,JSON.stringify(state));}catch{}};
    const item=()=>history[state.pos];
    const current=()=>{
      const h=item();
      return h?{...byId.get(h.id),turn:h.turn}:null;
    };
    const word=v=>state.words[key(v)];
    function visit(v){
      const w=word(v);
      state.seen[v.id]=++state.step;
      w.last=state.step;
      history.push({id:v.id,turn:++w.turn,retry:w.urgent});
      w.urgent=false;
      if(history.length>36)history.shift();
      state.pos=history.length-1;
    }
    if(!history.length&&rows.length)visit(rows[0]);

    function choose(){
      if(state.step<6&&rows[state.step])return rows[state.step];
      const recent=history.slice(-6).map(h=>byId.get(h.id));
      const strong=state.scores.length===3&&state.scores.every(s=>s.score>=74);
      const weak=state.scores.some(s=>s.score<48);
      // Leave room for discovery even when every exercise needs another try.
      const review=history.slice(-2).some(h=>h.retry);
      // Age grows without bound so a favourite topic cannot starve the others.
      function rank(v){
        const w=word(v), n=Number(v.id.slice(1)), age=state.step+1-w.last;
        const interest=state.interests.some(k=>scenes[k].includes(n));
        const match=(state.goal==='speak')===speak.includes(n);
        const extra=v.clip.level!=='sound';
        const ready=age>=w.wait;
        return state.step-(state.seen[v.id]||-10)
          +(interest?9:0)+(match?3:0)+(extra?(weak?-22:strong?6:-2):0)
          +(w.urgent&&ready&&!review?40:!ready?-14:0)
          -(recent.some(r=>r.source===v.source)?8:0);
      }
      const available=rows.filter(v=>!byId.has(requires[v.id])||state.seen[requires[v.id]]);
      for(let gap=2;gap>=0;gap--){
        const candidates=available.filter(v=>!gap||!recent.slice(-gap).some(r=>r.focus===v.focus));
        if(candidates.length)return candidates.reduce((a,b)=>rank(b)>rank(a)?b:a);
      }
      return rows[0];
    }
    function next(){
      if(!item())return null;
      if(state.pos<history.length-1)state.pos++;
      else visit(choose());
      save();
      return current();
    }
    function prev(){
      if(state.pos>0){state.pos--;save();}
      return current();
    }
    function heard(){
      if(!item()||item().heard===today())return;
      item().heard=today();
      const w=word(current());
      if(!w.wait)w.wait=5;
      save();
    }
    function revisit(wait){
      const v=current(), w=word(v);
      Object.assign(w,{last:state.step,wait,wins:0,urgent:true});
      save();
      return `过几条再练「${v.focus}」`;
    }
    function success(){
      const v=current(),w=word(v),day=today();
      const fresh=w.credit!==day;
      if(fresh)w.wins++;
      Object.assign(w,{last:state.step,wait:Math.min(32,6*2**Math.min(w.wins,3)),credit:day,urgent:false});
      save();
      const gain=fresh&&root.Journey?.award?.('arabic','teacher-'+key(v),true);
      return `「${v.focus}」${fresh?'练习完成':'今天已练过'}${gain?' · +'+gain+' XP':''}`;
    }
    function rate(value){
      if(!item())return '';
      if(value==='again')return revisit(3);
      if(value!=='known')return '';
      return item().heard===today()?success():'先开声音听完一遍，再标记记住了';
    }
    function scored(result){
      const score=result?.score;
      if(!item()||result?.reliable!==true||!Number.isFinite(score)||score<0||score>100)
        return '这次没听清，靠近麦克风再试一次';
      const id=key(current());
      state.scores=[...state.scores.filter(s=>s.id!==id),{id,score}].slice(-3);
      return score>=74?success():revisit(score<48?3:6);
    }
    function progress(){
      const day=today();
      const done=Object.values(state.words).filter(w=>w.credit===day).length;
      const goal=root.Journey?.summary?.().goal||3;
      return `今天 ${done} / ${goal} 词`;
    }
    async function setup(){
      const dialog=root.document?.createElement('dialog');
      if(!dialog?.showModal)return false;
      dialog.className='teacher-plan';
      dialog.lang='zh';
      dialog.dir='ltr';
      dialog.setAttribute('aria-labelledby','teacher-plan-title');
      dialog.innerHTML=`<form method="dialog">
        <h2 id="teacher-plan-title">想在哪些场景用阿语？</h2>
        <fieldset><legend>兴趣可多选，不选就都看看</legend>
          <div>${Object.entries(topics).map(([k,label])=>`<label>
            <input type="checkbox" name="interest" value="${k}" ${state.interests.includes(k)?'checked':''}>${label}
          </label>`).join('')}</div>
        </fieldset>
        <fieldset><legend>这段时间想先练什么？</legend><div>
          <label><input type="radio" name="goal" value="listen" ${state.goal==='listen'?'checked':''}>听懂意思</label>
          <label><input type="radio" name="goal" value="speak" ${state.goal==='speak'?'checked':''}>开口跟读</label>
        </div></fieldset>
        <p>先用 6 条短片认识 3 个词，之后优先推荐你感兴趣的场景。</p>
        <nav><a href="arabic.html?lang=zh&amp;short=D02">看原版短片</a><a href="arabic.html?lang=zh&amp;mode=listen">从音节练起</a></nav>
        <footer><button value="cancel">取消</button><button value="save">保存并继续</button></footer>
      </form>`;
      root.document.body.append(dialog);
      return new Promise(resolve=>{
        dialog.addEventListener('close',()=>{
          const saved=dialog.returnValue==='save';
          if(saved){
            state.interests=Array.from(dialog.querySelectorAll('[name=interest]:checked'),el=>el.value);
            state.goal=dialog.querySelector('[name=goal]:checked').value;
            save();
          }
          dialog.remove();
          resolve(saved);
        },{once:true});
        dialog.showModal();
      });
    }
    return {current,next,prev,heard,backAvailable:()=>state.pos>0,rate,scored,progress,setup};
  }
  root.TeacherPlan={create};
})(window);
