// A shuffled deck with stable back/forward navigation. Keep only three rounds in memory.
(function(root){
  'use strict';
  const rows=root.QuranReels, byId=new Map(root.QuranCatalog.map(x=>[x.id,x]));
  const byKey=new Map(rows.map(r=>[r.key,r]));
  function cut(reel){
    const source=byId.get(reel.id);
    return {...source,reel,cues:source.cues.filter(c=>c.n>=reel.first&&c.n<=reel.last)};
  }
  function create(mode='all',initial,random=Math.random){
    const pool=rows.filter(r=>mode==='all'||byId.get(r.id).kind===mode);
    if(!pool.length) throw new RangeError('Unknown feed');
    let rounds=[],index=0,round=0;
    function draw(neighbor,front=false){
      let bag=pool.slice(),result=[];
      const take=r=>{result.push(r);bag.splice(bag.indexOf(r),1);neighbor=r;};
      if(!rounds.length){
        const pinned=byKey.get(initial);
        if(pool.includes(pinned)) take(pinned);
      }
      while(bag.length){
        // Prefer a new chapter and setting, even across the edge of a deck.
        const other=bag.filter(x=>x.id!==neighbor?.id);
        const variety=other.filter(x=>x.scene!==neighbor?.scene);
        const options=variety.length?variety:other.length?other:bag;
        take(options[Math.floor(random()*options.length)]);
      }
      return front?result.reverse():result;
    }
    rounds.push(draw());
    function at(delta=0){
      if(![-1,0,1].includes(delta))throw new RangeError('Step one card at a time');
      const i=index+delta;
      if(i<0){
        if(!round){rounds.unshift(draw(rounds[0][0],true));round++;if(rounds.length>3)rounds.pop();}
        return rounds[round-1].at(-1);
      }
      if(i===pool.length){
        if(!rounds[round+1]){
          rounds.push(draw(rounds[round].at(-1)));
          if(rounds.length>3){rounds.shift();round--;}
        }
        return rounds[round+1][0];
      }
      return rounds[round][i];
    }
    function move(delta){
      at(delta);
      index+=delta;
      if(index<0){round--;index=pool.length-1;}
      if(index===pool.length){round++;index=0;}
      return at();
    }
    return {mode,at,move,size:pool.length};
  }
  root.QuranFeed={create,cut,byKey};
})(typeof window==='undefined'?globalThis:window);
