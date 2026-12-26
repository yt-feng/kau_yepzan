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
const surahs=catalog.filter(x=>x.kind==='surah').sort((a,b)=>Number(a.id)-Number(b.id));
const locked=require('../scripts/reels/verses.lock.json');
const points=require('../scripts/reels/breakpoints.json');
const commons=require('../scripts/reels/audio.json');
const extended=x=>Number(x.id)>=2&&Number(x.id)<=77;
const artNames='makkah rain madinah night dunes dawn dusk mina courtyard lantern harbor palms terraces peaks forest aurora garden village coast'.split(' ');

test('114 surahs and 67 duas cover all 6,236 numbered ayahs and each supplication exactly once',()=>{
  assert.equal(entries.size,catalog.length);
  assert.equal(F.byKey.size,rows.length);
  assert.equal(catalog.length,114+67);
  assert.equal(catalog.filter(x=>x.kind==='dua').length,67);
  assert.deepEqual(surahs.map(x=>x.id),Array.from({length:114},(_,i)=>String(i+1)));
  assert.equal(rows.filter(r=>!extended(r)).length,213);
  const segments=new Set();
  for(const r of rows){
    const x=F.cut(r);
    assert.equal(r.key,x.kind==='surah'?`${x.id}-${r.first}-${r.last}`:x.id);
    assert.equal(x.cues.length,r.last-r.first+1,r.key);
    for(const c of x.cues){
      assert.ok(c.n>0 && !segments.has(c),r.key);
      segments.add(c);
    }
  }
  for(const x of catalog){
    const first=x.kind==='dua'||x.id==='9'?1:0;
    assert.ok(x.cues.length>0,x.id);
    for(const [i,c] of x.cues.entries()){
      assert.equal(c.n,first+i,x.id);
      assert.ok(c.end>c.start&&c.start>=0&&c.ar.length,x.id);
      assert.equal(c.hint.length,3);
      assert.ok(c.hint.every(h=>typeof h==='string'&&h.trim().length),x.id);
      assert.equal(segments.has(c),c.n>0);
      if(i)assert.equal(x.cues[i-1].end,c.start,x.id);
    }
  }
  assert.equal(segments.size,6236+67);
  assert.ok(F.byKey.has('107-4-7'));
});

test('the 19 illustrations and distinct real locations all have motion and poster assets and are used by the feed',()=>{
  const shots=globalThis.QuranSights;
  const originals=Object.values(shots);
  assert.ok(originals.length>=68);
  assert.equal(new Set(originals.map(x=>x.page)).size,originals.length);
  for(const x of originals){
    assert.match(x.page,/^https:\/\/(www\.pexels\.com\/video\/|commons\.wikimedia\.org\/wiki\/File:)/);
    assert.ok(x.group&&x.author&&x.license&&x.licenseUrl.startsWith('https://')&&x.seconds>3);
  }
  assert.equal(F.byKey.get('2-158-158').scene,'px35155729');
  assert.equal(F.byKey.get('22-26-27').scene,'wm69578526');
  const filmed=rows.filter(r=>shots[r.scene]);
  assert.ok(filmed.length>rows.length*.8);
  assert.equal(new Set(filmed.filter(r=>+r.id).map(r=>r.id)).size,114);
  const sceneNames=[...artNames,...Object.keys(shots)];
  assert.deepEqual([...new Set(rows.map(r=>r.scene))].sort(),sceneNames.slice().sort());
  for(const scene of sceneNames){
    for(const ext of ['mp4','jpg']){
      const file=asset('assets/quran/'+scene+'.'+ext);
      assert.ok(fs.statSync(file).size>0,file);
    }
  }
});

test('the original 35 CC0 recordings and OpenDua tracks keep their local files and credits',()=>{
  const local=catalog.filter(x=>!extended(x));
  assert.equal(local.filter(x=>x.commons).length,35);
  for(const x of local){
    assert.ok(!x.verseFiles,x.id);
    assert.ok(fs.statSync(asset(x.audio)).size>10000,x.id);
    if(x.kind==='surah'&&Number(x.id)<112){
      assert.equal(x.source,'Aaqib Azeez · CC0');
      assert.equal(x.commons,commons[x.id].source);
      assert.equal(commons[x.id].license,'CC0');
      assert.match(x.commons,/^https:\/\/commons\.wikimedia\.org\//);
      assert.equal(x.audio,'assets/quran/AA-'+x.id.padStart(3,'0')+'.mp3');
    }else{
      assert.ok(!x.commons&&x.slug,x.id);
      if(x.kind==='surah'){
        assert.equal(x.audio,'assets/quran/OD-099.mp3');
        assert.equal(x.slug,'before-sleeping-1');
        assert.match(x.source,/Hisn al-Muslim 99$/);
      }
    }
  }
});

test('Alafasy cues follow the locked source durations, with 1:1 as opening except in chapter 9',()=>{
  const chapters=surahs.filter(extended);
  assert.equal(chapters.length,76);
  assert.deepEqual(Object.keys(locked),['1',...chapters.map(x=>x.id)]);
  assert.equal(locked['1'].length,1);
  const opening=entries.get('1').cues.find(c=>c.n===1);
  for(const x of chapters){
    assert.equal(x.verseFiles,true,x.id);
    assert.equal(x.source,'Mishary Rashid Alafasy · EveryAyah');
    assert.equal(x.audio,'https://everyayah.com/data/Alafasy_128kbps/'+x.id.padStart(3,'0')+'001.mp3');
    assert.ok(!x.commons&&!x.slug,x.id);
    assert.equal(x.cues[0].start,0);
    assert.equal(x.cues.length,locked[x.id].length+(x.id==='9'?0:1));
    if(x.id!=='9')assert.equal(x.cues[0].ar,opening.ar,x.id);
    for(const c of x.cues){
      const [ms,bytes,sha]=c.n?locked[x.id][c.n-1]:locked['1'][0];
      assert.ok(Number.isInteger(ms)&&ms>0&&Number.isInteger(bytes)&&bytes>0);
      assert.match(sha,/^[a-f0-9]{64}$/);
      assert.equal(Math.round((c.end-c.start)*1000),ms,x.id+':'+c.n);
    }
  }
});

test('long verse pages preserve the entire Arabic line and use monotonic times within each cue',()=>{
  let aligned=0;
  for(const x of surahs.filter(extended)){
    for(const c of x.cues){
      const ref=x.id+':'+c.n;
      if(!c.pages){
        assert.ok(c.ar.length<=88&&!c.estimated,ref);
        continue;
      }
      assert.ok(c.pages.length>1,ref);
      assert.equal(c.pages.map(p=>p[1]).join(' '),c.ar,ref);
      assert.equal(c.pages[0][0],c.start,ref);
      let word=0;
      for(const [i,[at,ar]] of c.pages.entries()){
        const until=c.pages[i+1]?.[0]??c.end;
        assert.ok(ar.trim()&&c.start<=at&&at<until&&until<=c.end,ref);
        if(i&&!c.estimated){
          assert.equal(Math.round((at-c.start)*1000),points[ref][word],ref);
          aligned++;
        }
        word+=ar.split(' ').length;
      }
    }
  }
  assert.ok(aligned>0);
  assert.ok(entries.get('2').cues.find(c=>c.n===282).pages.length>2);
});

test('Tanzil lines reconstruct verbatim, with separate OpenDua spelling for 112–114',()=>{
  const original=fs.readFileSync(asset('assets/quran/Tanzil.txt'),'utf8').split('\n').filter(x=>/^\d+\|/.test(x));
  assert.equal(original.length,6236);
  const bare=line=>line.replace(/[\p{M}\s]/gu,'');
  let i=0;
  for(const x of surahs){
    for(const c of x.cues.filter(c=>c.n>0)){
      const intro=c.n===1&&x.id!=='1'&&x.id!=='9'?x.cues[0].ar+' ':'';
      const line=[x.id,c.n,intro+c.ar].join('|');
      // OD-099 has its own transcription, checked against its original hash
      // in quran-catalog.test.cjs. Compare base letters without replacing it.
      if(Number(x.id)>=112)assert.equal(bare(line),bare(original[i]));
      else assert.equal(line,original[i]);
      i++;
    }
  }
  assert.equal(i,original.length);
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
