// No calendar streak resets. A postcard stays in the album after its first round.
(function(root) {
  'use strict';
  // The picture is a keepsake. Only these editorial pairings offer a Mandarin continuation.
  const pairs = {A010:'tea', A022:'noodles', A018:'market', A001:'friends', A024:'photo', A017:'metro'};
  const art = {
    noodles:['A012','A016','A022','A026'], tea:['A010','A011','A013','A023'],
    friends:['A001','A002','A004','A005','A006','A021','A025'],
    market:['A000','A009','A018','A019'], metro:['A007','A014','A017','A020','A028'],
    photo:['A003','A024','A027','A029']
  };
  const picture = id => Object.keys(art).find(s=>art[s].includes(id));
  const words = text => text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'")
    .replace(/\bfive hundred\b/g,'500').match(/[a-z0-9]+(?:'[a-z]+)*/g) || [];
  // Keep contractions intact. Identical words are interchangeable, including "I ... I".
  function compare(example, response) {
    const want=words(example), got=words(response);
    let match=0;
    while (match<want.length && want[match]===got[match]) match++;
    return {match, ok:match===want.length && match===got.length, next:want[match]};
  }
  function scramble(example, random=Math.random) {
    const order=words(example);
    for(let n=order.length-1;n>0;n--){
      const r=Math.floor(random()*(n+1));
      [order[r],order[n]]=[order[n],order[r]];
    }
    if(compare(example,order.join(' ')).ok) order.push(order.shift());
    return order;
  }
  function collected(items,state) { return items.filter(x=>state.postcards?.[x.id]?.earned>0); }
  function finish(state,item,assisted,at=Date.now()) {
    const id=item.id, card=state.postcards[id], fresh=!card?.earned;
    state.postcards[id]={earned:card?.earned || at, last:at, assisted:!!assisted};
    // The independent context question drives regular review. A clue or a retry
    // brings this expression back sooner without adding another recognition.
    const a=state.answers[id];
    if(assisted && a?.correct) {
      a.dueAt=Math.min(a.dueAt,at+10*60*1000);
      a.reviews=0;
    }
    return fresh;
  }
  function recommend(queue,state,except,at=Date.now()) {
    const options=queue.filter(x=>x.id!==except);
    const due=options.filter(x=>state.answers[x.id]?.dueAt<=at)
      .sort((a,b)=>state.answers[a.id].dueAt-state.answers[b.id].dueAt);
    return due[0] || options.find(x=>!state.postcards?.[x.id]?.earned) ||
      options.sort((a,b)=>state.postcards[a.id].last-state.postcards[b.id].last)[0];
  }
  const api={pairs,picture,words,compare,scramble,finish,collected,recommend};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.TikRounds=api;
})(typeof window!=='undefined'?window:globalThis);
