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
  function wrap(picks,getLevel){
    return {
      // Invalidate only an unplayed preview when the learner changes level.
      get stamp(){return picks.stamp+'#'+getLevel();},
      pick(pool,history,random){
        const level=getLevel();
        if(level!=='starter'&&level!=='guided')return picks.pick(pool,history,random);
        const firstSteps=level==='starter'&&history.length<6&&!picks.focus&&!picks.context?.().prayer;
        let limit=level==='guided'?2:firstSteps?0:1;
        const recent=new Set(history.slice(-16).map(r=>r.scene));
        let eligible;
        // Widen one band at a time near exhaustion. Never reinsert earlier
        // clips, break an ayah in half, or override an explicitly opened link.
        do{
          eligible=pool.filter(r=>grade(r)<=limit);
          if(eligible.some(r=>!recent.has(r.scene)))break;
        }while(++limit<=5);
        return picks.pick(eligible,history,random);
      }
    };
  }
  function fits(reel,level){
    return level==='independent'||grade(reel)<=(level==='guided'?2:1);
  }
  root.QuranDifficulty={wrap,fits};
})(typeof window==='undefined'?globalThis:window);
