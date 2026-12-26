const assert=require('node:assert/strict');
for(const file of ['catalog','reels','feed','times','topics','picks'])require('../../quran-'+file+'.js');
const shots=globalThis.QuranSights;
const group=id=>shots[id]?.group||id;
for(const hour of [5,12,17,22]){
  const clock=()=>new Date(2026,11,26,hour,0,0).getTime();
  const profile=globalThis.QuranPicks.open(null,clock);
  let seed=hour*23011;
  const deck=globalThis.QuranFeed.create('all',null,()=>((seed=seed*16807%2147483647)/2147483647),profile);
  const history=[];
  for(let n=0;n<100;n++){
    const reel=n?deck.move(1):deck.at();
    assert(!history.slice(-16).includes(reel.scene));
    assert.notEqual(group(history.at(-1)),group(reel.scene));
    history.push(reel.scene);
    profile.note(reel,'listen',n%3?.95:.08);
  }
  console.log(hour+'h', '100 swipes,',new Set(history).size,'distinct scenes,',
      history.filter(id=>shots[id]).length,'real shots, no repeats within 16 or adjacent similar groups.');
}
