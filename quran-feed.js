// Lazily choose the next unseen reel. Rewinding walks the actual viewing history.
(function(root){
  'use strict';
  const rows=root.QuranReels, byId=new Map(root.QuranCatalog.map(x=>[x.id,x]));
  const byKey=new Map(rows.map(r=>[r.key,r]));
  function cut(reel){
    const source=byId.get(reel.id);
    return {...source,reel,cues:source.cues.filter(c=>c.n>=reel.first&&c.n<=reel.last)};
  }
  function create(mode='all',initial,random=Math.random,picks=null){
    const pool=rows.filter(r=>mode==='all'||byId.get(r.id).kind===mode);
    if(!pool.length)throw new RangeError('Unknown feed');
    let bag=pool.slice(),index=0,peek;
    function randomPick(choices,neighbor){
      const other=choices.filter(x=>x.id!==neighbor?.id);
      const variety=other.filter(x=>x.scene!==neighbor?.scene);
      const options=variety.length?variety:other.length?other:choices;
      return options[Math.floor(random()*options.length)];
    }
    function choose(history){
      if(!bag.length)bag=pool.slice();
      return picks?picks.pick(bag,history,random):randomPick(bag,history.at(-1));
    }
    function take(r){bag.splice(bag.indexOf(r),1);return r;}
    const pinned=byKey.get(initial);
    const trail=[take(pool.includes(pinned)?pinned:choose([]))];
    function at(delta=0){
      if(![-1,0,1].includes(delta))throw new RangeError('Step one card at a time');
      if(index+delta<0){
        // Allow a downward swipe even at the very beginning, without consuming the next deck.
        const earlier=pool.slice();
        for(let i=earlier.length-1;i>0;i--){
          const j=Math.floor(random()*(i+1));
          [earlier[i],earlier[j]]=[earlier[j],earlier[i]];
        }
        if(earlier.at(-1)===trail[0])earlier.reverse();
        trail.unshift(...earlier);index+=earlier.length;
      }
      if(index+delta<trail.length)return trail[index+delta];
      const stamp=picks?.stamp||'random';
      if(!peek||peek.stamp!==stamp)peek={stamp,r:choose(trail)};
      return peek.r;
    }
    function move(delta){
      const r=at(delta);
      if(index+delta===trail.length){
        trail.push(take(r));peek=null;
      }
      index+=delta;
      if(index>=3*pool.length){trail.splice(0,pool.length);index-=pool.length;}
      return r;
    }
    return {mode,at,move,size:pool.length};
  }
  root.QuranFeed={create,cut,byKey};
})(typeof window==='undefined'?globalThis:window);
