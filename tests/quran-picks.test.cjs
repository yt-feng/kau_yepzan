const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../quran-catalog.js');
require('../quran-reels.js');
require('../quran-feed.js');
require('../quran-topics.js');

// These are artificial clock boundaries, independent of GPS, astronomy and host time zone.
const minutes=60000, day=1440*minutes;
const at=(h,m=0)=>Date.UTC(2026,5,15,h,m);
const prayers=[['fajr',5*60],['dhuhr',12*60+20],['asr',15*60+45],['maghrib',18*60+10],['isha',20*60+15]];
let calls=0;
globalThis.QuranTimes={
  methods:[{id:'auto'},{id:'fixed'}],
  getCity:id=>['test','unavailable','throws'].includes(id)?{id}:null,
  calculate({now,cityId}){
    calls++;
    if(cityId==='throws')throw Error('No timetable');
    if(cityId==='unavailable')return {ok:false};
    const d=new Date(now),hour=d.getUTCHours(),minute=d.getUTCMinutes(),m=hour*60+minute;
    const [prev,start]=prayers.filter(([,t])=>t<=m).at(-1)||prayers.at(-1);
    const [next,end]=prayers.find(([,t])=>t>m)||prayers[0];
    return {ok:true,date:d.toISOString().slice(0,10),hour,minute,
      current:{id:prev,minutes:(m-start+1440)%1440},next:{id:next,minutes:(end-m+1440)%1440}};
  }
};
require('../quran-picks.js');
const P=globalThis.QuranPicks,{profileKey,locationKey}=P;
const clips=new Map(globalThis.QuranReels.map(r=>[r.key,r]));
const reel=key=>{assert.ok(clips.has(key),key);return clips.get(key);};
const keys=globalThis.QuranReels;
const city={cityId:'test',method:'fixed',madhab:'hanafi'};
const coords=now=>({lat:25.274,lon:55.296,timeZone:'Asia/Dubai',until:now+day});
const steady=()=>.5;
function memory(){
  const db=new Map();
  return {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),
    read:k=>JSON.parse(db.get(k)??'null'),put:(k,v)=>db.set(k,JSON.stringify(v))};
}
function session(time=at(10)){
  const store=memory(),clock=()=>time,open=()=>P.open(store,clock);
  const p=open();
  assert.ok(p.setPlace(city));
  return {p,store,clock,open,move:t=>{time=t;}};
}

test('without a place, the device clock selects each part of the day at its edges',()=>{
  const expected=['night','night','night','night','morning','morning','morning','morning','morning',
    'day','day','day','noon','noon','noon','afternoon','afternoon','afternoon',
    'evening','evening','evening','sleep','sleep','sleep'];
  for(const [h,slot] of expected.entries()){
    for(const m of [0,59]){
      const p=P.open(memory(),()=>+new Date(2026,5,15,h,m));
      const c=p.context();
      assert.equal(c.slot,slot);
      assert.equal(c.clock,[h,m].map(x=>String(x).padStart(2,'0')).join(':'));
      assert.equal(c.prayer,null);
      assert.equal(c.window,null);
    }
  }
});

test('all five prayers use inclusive 30-minute lead and 45-minute follow windows',()=>{
  const {p,move}=session();
  for(const [id,t] of prayers){
    const prayerTime=at(0,t);
    for(const [offset,window] of [[-31,null],[-30,'before'],[-1,'before'],[0,'after'],[45,'after'],[46,null]]){
      move(prayerTime+offset*minutes);
      const c=p.context(),msg=id+' '+offset;
      assert.equal(c.window,window,msg);
      assert.equal(c.prayer,window?id:null,msg);
      const prep=p.evaluate(reel('OD-034'));
      if(window==='before'){
        assert.equal(prep.tag,'prayer',msg);
        assert.equal(prep.reason,'time',msg);
        assert.ok(prep.value>p.evaluate(reel('OD-073')).value,msg);
      }
      const morning=p.evaluate(reel('OD-073'));
      if(id==='fajr'&&window==='after'){
        assert.equal(morning.reason,'time');
        assert.equal(morning.tag,'fajr');
        assert.equal(p.pick(keys,[],steady).key,'OD-073');
      }else assert.ok(morning.value<0,msg);
    }
  }
});

test('scheduled periods refresh on the minute and track the local date across midnight',()=>{
  const {p,move}=session(at(23,59));
  const before=calls,first=p.stamp;
  assert.equal(p.context().clock,'23:59');
  assert.equal(p.context().slot,'sleep');
  move(at(23,59)+59000);
  assert.equal(p.stamp,first);
  assert.equal(calls,before+1);
  move(at(24));
  assert.equal(p.context().slot,'night');
  assert.equal(p.context().clock,'00:00');
  assert.notEqual(p.stamp,first);
  assert.equal(calls,before+2);
  assert.equal(p.context().schedule.next.id,'fajr');
  assert.equal(p.context().schedule.current.id,'isha');
  const midnight=p.stamp;
  move(at(48));
  assert.notEqual(p.stamp,midnight);
});

test('a neutral profile changes its first suggestion with the time of day',()=>{
  const {p,move}=session();
  const candidates=['OD-094','96-1-5','OD-180','103-1-3','OD-097','OD-112','OD-105'].map(reel);
  for(const [h,m,k] of [[7,0,'OD-094'],[10,0,'96-1-5'],[14,0,'OD-180'],[16,55,'103-1-3'],
    [19,15,'OD-097'],[22,0,'OD-105'],[1,0,'OD-112']]){
    move(at(h,m));
    assert.equal(p.pick(candidates,[],steady).key,k);
    assert.equal(p.evaluate(reel(k)).reason,'time');
  }
});

test('manual focus is temporary and steers selection even without learned preferences',()=>{
  const {p,store,open}=session();
  p.setEnabled(false);
  for(const focus of P.focusOptions){
    p.setFocus(focus);
    const chosen=p.pick(keys,[],steady);
    assert.ok(globalThis.QuranTopics.tags[chosen.key].includes(focus),focus);
    assert.equal(p.evaluate(chosen).reason,'focus');
    assert.equal(p.evaluate(chosen).tag,focus);
  }
  assert.equal(open().focus,'');
  p.setFocus('unknown');
  assert.equal(p.focus,'');
  assert.deepEqual(store.read(profileKey),{enabled:false});
});

test('a pinned reel, peeking and rewinding preserve the 16-scene window and separate similar shots',()=>{
  const {p}=session();
  p.setFocus('travel');
  const pin=reel('94-5-6');
  const feed=globalThis.QuranFeed.create('all',pin.key,steady,p);
  assert.equal(feed.at(),pin);
  const seen=[pin.scene];
  for(let i=0;i<45;i++){
    const next=feed.at(1);
    assert.ok(!seen.slice(-16).includes(next.scene),next.key);
    const group=k=>globalThis.QuranSights[k]?.group||k;
    assert.notEqual(group(next.scene),group(seen.at(-1)));
    assert.equal(feed.move(1),next);
    seen.push(next.scene);
  }
  const current=feed.at();
  assert.equal(feed.move(-1).scene,seen.at(-2));
  assert.equal(feed.move(1),current);
});

test('prefer a different shot group, then a fresh scene even if only its group remains',t=>{
  const {p}=session(at(5));
  const previous=globalThis.QuranSights;
  t.after(()=>{if(previous)globalThis.QuranSights=previous;else delete globalThis.QuranSights;});
  globalThis.QuranSights={
    a:{group:'kaaba-day',place:'makkah'},b:{group:'kaaba-day',place:'makkah'},
    c:{group:'nabawi',place:'madinah'}
  };
  const a={...reel('94-5-6'),scene:'a'},b={...reel('OD-073'),scene:'b'},c={...reel('OD-211'),scene:'c'};
  assert.equal(p.pick([b,c],[],steady),b);
  assert.equal(p.pick([b,c],[a],steady),c);
  assert.equal(p.pick([b,c],[c,a],steady),b);
  assert.equal(p.pick([b,c],[b,c,a],steady),c);
  assert.equal(p.pick([b],[b,c,a],steady),b);
});

test('a lone fresh scene still wins outside the rotating sample',()=>{
  const {p}=session();
  const bag=keys.filter(r=>!r.key.startsWith('OD-')&&!r.featured).slice(0,341)
    .map((r,i)=>({...r,scene:i===340?'fresh':'seen'}));
  assert.equal(p.pick(bag,[{...reel('OD-073'),scene:'seen'}],steady),bag.at(-1));
});

test('previous listens exclude the same scene on return until cleared or disabled',()=>{
  const {p,open}=session(at(5));
  const fajr=reel('OD-073'),sibling=keys.find(r=>r.scene===fajr.scene&&r!==fajr);
  const other=keys.find(r=>r.scene!==fajr.scene),pool=[fajr,other];
  assert.equal(p.pick(pool,[],steady),fajr);
  p.note(sibling,'listen',1);
  const resumed=open();
  assert.equal(resumed.pick(pool,[],steady),other);
  resumed.clear();
  assert.equal(resumed.pick(pool,[],steady),fajr);
  resumed.note(sibling,'listen',1);
  resumed.setEnabled(false);
  assert.equal(resumed.pick(pool,[],steady),fajr);
});

test('a short deck falls back to older scenes and still exhausts every reel once',()=>{
  const {p}=session();
  const [a,b,c]=keys.slice(0,3).map((r,i)=>({...r,scene:'scene-'+i}));
  assert.equal(p.pick([c,b,a],[a,b,c],steady),a);
  const feed=globalThis.QuranFeed.create('dua',null,steady,p);
  const seen=new Set();
  for(let i=0;i<feed.size;i++){
    seen.add(feed.at().key);
    feed.move(1);
  }
  assert.equal(seen.size,feed.size);
  assert.notEqual(feed.at(),feed.at(-1));
});

test('votes influence related reels, persist once, and reverse on less-like-this',()=>{
  const {p,store,open}=session();
  const target=reel('OD-211'),related=reel('OD-212'),different=reel('94-5-6');
  const pool=[different,related];
  const previous=p.evaluate(related).value;
  assert.equal(p.pick(pool,[],steady),different);
  p.note(target,'more');
  assert.equal(p.vote(target),1);
  assert.ok(p.favorites().includes('travel'));
  assert.equal(p.evaluate(related).reason,'taste');
  assert.ok(p.evaluate(related).value>previous);
  assert.equal(p.pick(pool,[],steady),related);
  const value=store.getItem(profileKey),stamp=p.stamp;
  p.note(target,'more');
  assert.equal(p.stamp,stamp);
  assert.equal(store.getItem(profileKey),value);
  const restored=open();
  assert.equal(restored.vote(target),1);
  assert.equal(restored.pick(pool,[],steady),related);
  restored.note(target,'less');
  assert.equal(restored.vote(target),-1);
  assert.ok(restored.evaluate(target).value<restored.evaluate(related).value);
  assert.equal(restored.pick(pool,[],steady),different);
});

test('completion and skipping affect similar clips differently while recent clips receive a penalty',()=>{
  const {p,store}=session(),target=reel('94-5-6'),sibling=reel('94-1-4');
  const base=p.evaluate(sibling).value;
  p.note(target,'listen',1);
  assert.ok(p.evaluate(sibling).value>base);
  assert.ok(p.evaluate(target).value<p.evaluate(sibling).value);
  assert.deepEqual(store.read(profileKey).recent,[target.key]);
  p.clear();
  p.note(target,'listen',0);
  assert.ok(p.evaluate(sibling).value<base);
  p.clear();
  p.note(target,'save');
  const saved=p.evaluate(target).value;
  p.note(target,'unsave');
  assert.ok(p.evaluate(target).value<saved);
  p.note(target,'replay');
  assert.equal(p.pick([target,sibling],[target],steady),sibling);
  for(const entry of keys.slice(0,26))p.note(entry,'listen',1.2);
  const {recent,bands,weights}=store.read(profileKey);
  assert.equal(recent.length,24);
  assert.equal(recent[0],keys[25].key);
  assert.ok(Object.values(bands).every(x=>x.mean<=1&&x.n<=20));
  assert.ok(Object.values(weights).every(x=>Math.abs(x)<=6));
});

test('disabling erases learning, rejects new events and survives both clear operations',()=>{
  const {p,store,open}=session();
  const r=reel('OD-211');
  p.note(r,'more');
  p.setEnabled(false);
  assert.deepEqual(store.read(profileKey),{enabled:false});
  p.note(r,'more');
  p.note(r,'listen',1);
  assert.equal(p.vote(r),0);
  assert.equal(p.evaluate(r).familiarity,0);
  assert.deepEqual(p.favorites(),[]);
  assert.equal(open().enabled,false);
  p.setFocus('travel');
  p.clear();
  assert.equal(p.focus,'');
  assert.deepEqual(p.place,city);
  assert.equal(open().enabled,false);
  p.clear(true);
  assert.equal(p.place,null);
  assert.equal(store.read(locationKey),null);
  assert.equal(open().enabled,false);
  p.setEnabled(true);
  assert.equal(p.vote(r),0);
  p.note(r,'more');
  p.clear();
  assert.equal(store.read(profileKey),null);
  assert.equal(open().enabled,true);
});

test('invalid locations cannot replace an existing city and accepted coordinates are rounded',()=>{
  const {p,clock,store,open}=session();
  const valid=coords(clock());
  for(const bad of [{cityId:'unknown'},{...valid,lat:'1'},{...valid,lon:181},{...valid,lat:-91},
      {...valid,until:clock()},{...valid,until:clock()+2*day},{...valid,timeZone:'Invalid/TimeZone'}]){
    assert.equal(p.setPlace(bad),false);
    assert.deepEqual(p.place,city);
  }
  assert.ok(p.setPlace({...valid,method:'unknown',madhab:'unknown',extra:'ignored'}));
  assert.deepEqual(store.read(locationKey),{lat:25.3,lon:55.3,until:valid.until,timeZone:'Asia/Dubai',
    method:'auto',madhab:'standard'});
  assert.deepEqual(open().place,p.place);
  assert.ok(p.setPlace(null));
  assert.equal(p.context().schedule,null);
  assert.equal(store.read(locationKey),null);
});

test('a one-day location is deleted at expiry during use and on a later visit',()=>{
  const {p,store,clock,open,move}=session();
  const loc=coords(clock());
  assert.ok(p.setPlace(loc));
  move(loc.until-1);
  assert.ok(p.context().schedule.ok);
  move(loc.until);
  assert.equal(p.place,null);
  assert.equal(store.read(locationKey),null);
  store.put(locationKey,loc);
  const later=open();
  assert.equal(later.place,null);
  assert.equal(store.read(locationKey),null);
});

test('unavailable schedules, broken JSON and denied storage degrade to local, in-memory use',()=>{
  const now=+new Date(2026,5,15,13,17),store=memory();
  for(const k of [profileKey,locationKey])store.setItem(k,'{');
  const p=P.open(store,()=>now);
  assert.equal(p.place,null);
  assert.deepEqual(p.favorites(),[]);
  for(const cityId of ['unavailable','throws']){
    assert.ok(p.setPlace({cityId}));
    assert.equal(p.context().clock,'13:17');
    assert.equal(p.context().slot,'noon');
    assert.equal(p.context().prayer,null);
  }
  const fail=()=>{throw Error('storage blocked');};
  const blocked=P.open({getItem:fail,setItem:fail,removeItem:fail},()=>now);
  assert.ok(blocked.setPlace(city));
  blocked.note(reel('94-5-6'),'more');
  assert.equal(blocked.temporary,true);
  assert.equal(blocked.vote(reel('94-5-6')),1);
  blocked.clear(true);
  assert.equal(blocked.place,null);
  assert.equal(blocked.vote(reel('94-5-6')),0);
});

test('corrupt profile fields and unknown events are discarded, remaining scores stay finite',()=>{
  const {store,open,clock}=session();
  store.put(profileKey,{updated:clock(),weights:{'topic:travel':999,'topic:family':-900,
    'topic:faith':'broken',unsupported:12},recent:['missing','OD-212'],
    votes:{missing:1,'OD-211':2,'OD-212':-1},bands:{short:{mean:'broken',n:2},long:{mean:3,n:45}}});
  const p=open(),r=reel('OD-211');
  assert.deepEqual(p.favorites(),['travel']);
  assert.equal(p.vote(r),0);
  assert.equal(p.vote(reel('OD-212')),-1);
  assert.ok(Number.isFinite(p.evaluate(r).value));
  const before=p.stamp;
  p.note(r,'unknown');
  p.note({key:'missing'},'more');
  p.note(null,'save');
  p.note(r,'listen',NaN);
  assert.equal(p.stamp,before);
  p.note(reel('94-5-6'),'replay');
  const saved=store.read(profileKey);
  assert.deepEqual(saved.recent,['OD-212']);
  assert.deepEqual(saved.votes,{'OD-212':-1});
  assert.equal(saved.weights['topic:travel'],6);
  assert.equal(saved.weights['topic:family'],-6);
  assert.equal(saved.weights['topic:faith'],undefined);
  assert.equal(saved.weights.unsupported,undefined);
  assert.deepEqual(saved.bands,{long:{mean:1,n:20}});
});

test('preference weights decay after two weeks and stale profiles no longer affect picks',()=>{
  const {store,open,clock,move}=session();
  const start=clock(),r=reel('OD-211');
  store.put(profileKey,{updated:start,weights:{'topic:travel':2},votes:{'OD-211':1}});
  const initial=open().evaluate(r);
  move(start+14*day);
  assert.ok(Math.abs(open().evaluate(r).familiarity-initial.familiarity/2)<1e-8);
  move(start+91*day);
  const old=open();
  assert.equal(old.evaluate(r).familiarity,0);
  assert.equal(old.vote(r),0);
  assert.deepEqual(old.favorites(),[]);
});
