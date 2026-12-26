const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['catalog','reels','readings','dua-latin','reading'])require('../quran-'+name+'.js');

test('Each Arabic cue has Latin, Chinese and English, including the opening and the 67 invocations',()=>{
  let verses=0,prayers=0,timed=0,pages=0;
  for(const x of QuranCatalog)for(const c of x.cues){
    const data=QuranReading.lookup(x.id,c);
    const ref=x.id+':'+c.n;
    assert.ok(data.zh.trim()&&data.en.trim(),ref);
    assert.ok(data.tokens.every(t=>t.trim()),ref);
    assert.equal(data.tokens.length,c.ar.trim().split(/\s+/).length,ref);
    if(x.kind==='dua')prayers++;
    else if(c.n)verses++;
    if(data.times.length){
      timed++;
      assert.equal(data.times.length,data.tokens.length,ref);
      assert.ok(data.times.every((t,i,list)=>t>=0&&t<1000*(c.end-c.start)&&(!i||list[i-1]<t)),ref);
    }
    if(c.pages){
      pages++;
      const all=[];
      for(const [i,[,ar]] of c.pages.entries()){
        const tokens=data.tokens.slice(data.offsets[i],data.offsets[i+1]);
        assert.equal(tokens.length,ar.split(/\s+/).length,ref);
        all.push(...tokens);
      }
      assert.deepEqual(all,data.tokens,ref);
    }
  }
  assert.deepEqual({verses,prayers,timed,pages},{verses:6236,prayers:67,timed:5270,pages:3138});
});
