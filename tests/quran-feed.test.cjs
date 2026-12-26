const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
require('../quran-catalog.js');
require('../quran-reels.js');
require('../quran-feed.js');
require('../quran-core.js');
const {QuranFeed:F,QuranStudy:Q,QuranCatalog:catalog,QuranReels:rows}=globalThis;
const entries=new Map(catalog.map(x=>[x.id,x]));
const asset=p=>path.join(__dirname,'..',p);
test('each numbered verse and prayer has exactly one short film and a full source',()=>{
  assert.equal(entries.size,catalog.length);
  assert.equal(F.byKey.size,rows.length);
  assert.equal(catalog.filter(x=>x.kind==='dua').length,67);
  assert.equal(catalog.filter(x=>x.kind==='surah').length,38);
  const segments=new Set();
  for(const r of rows){
    const x=F.cut(r);
    assert.equal(x.cues.length,r.last-r.first+1);
    for(const ext of ['mp4','jpg'])assert.ok(fs.existsSync(asset('assets/quran/'+r.scene+'.'+ext)));
    for(const c of x.cues){
      assert.ok(c.n>0 && !segments.has(c));
      segments.add(c);
    }
  }
  for(const x of catalog){
    assert.ok(fs.statSync(asset(x.audio)).size>10000);
    assert.ok(x.commons?.startsWith('https://commons.wikimedia.org/')||x.slug);
    for(const [i,c] of x.cues.entries()){
      assert.ok(c.end>c.start&&c.start>=0&&c.ar.length);
      assert.equal(c.hint.length,3);
      assert.equal(segments.has(c),c.n>0);
      if(i)assert.equal(x.cues[i-1].end,c.start);
    }
  }
  assert.equal(segments.size,571+67);
  assert.ok(F.byKey.has('107-4-7'));
});
test('Tanzil lines reconstruct byte for byte when a separate opening rejoins verse one',()=>{
  const original=fs.readFileSync(asset('assets/quran/Tanzil.txt'),'utf8').split('\n').filter(x=>/^\d+\|/.test(x));
  const reconstructed=[];
  for(const x of catalog.filter(x=>x.commons)){
    for(const c of x.cues.slice(1)){
      const intro=c.n===1&&x.id!=='1'?x.cues[0].ar+' ':'';
      reconstructed.push([x.id,c.n,intro+c.ar].join('|'));
    }
  }
  assert.deepEqual(reconstructed,original);
});
test('fresh decks do not repeat a clip within a round or when crossing a seam',()=>{
  let seed=1234;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  for(const mode of ['all','dua','surah']){
    const deck=F.create(mode,'94-5-6',random);
    if(mode!=='dua')assert.equal(deck.at().key,'94-5-6');
    const first=deck.at();
    deck.move(-1);
    assert.equal(deck.move(1),first);
    for(let i=0;i<5;i++){
      const keys=new Set();
      for(let j=0;j<deck.size;j++){
        const before=deck.at(),next=deck.at(1);
        if(mode!=='all')assert.equal(entries.get(before.id).kind,mode);
        assert.notEqual(before.key,next.key);
        assert.equal(deck.move(1),next);
        assert.equal(deck.at(-1),before);
        keys.add(before.key);
      }
      assert.equal(keys.size,deck.size);
    }
  }
});
test('all word links point into actual cues, including the landing excerpt',()=>{
  for(const m of Q.motifs){
    assert.ok(m.refs.length>=2);
    for(const [id,n] of m.refs){
      const c=entries.get(id).cues.find(x=>x.n===n);
      assert.ok(n&&Q.locate(c.ar,m.ar));
    }
  }
  const x=F.cut(F.byKey.get('94-5-6'));
  assert.deepEqual(Q.pair(Q.motifs.find(m=>m.id==='ease'),x.id,0,x.cues),[['94',5],['94',6]]);
  assert.equal(Q.cueAt(x,34.11).n,6);
});
