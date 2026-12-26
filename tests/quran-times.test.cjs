const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=p=>fs.readFileSync(path.join(__dirname,'..',p+'.js'),'utf8');

function load(withLibrary=true) {
  // Model a classic browser script with neither network nor location/storage APIs.
  const window={};
  window.window=window;
  const ctx=vm.createContext(window);
  if(withLibrary) vm.runInContext(source('assets/vendor/adhan'),ctx);
  vm.runInContext(source('quran-times'),ctx);
  return window.QuranTimes;
}
const T=load();
const at=(cityId,date,overrides={})=>T.calculate({cityId,now:new Date(date),...overrides});
const ids=['fajr','dhuhr','asr','maghrib','isha'];
const minute=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const minuteMs=60000;

test('MUIS 2026 published Singapore prayer timetable agrees within one minute on three sample days',()=>{
  // https://www.muis.gov.sg/resources/islamic-calendar/
  // https://isomer-user-content.by.gov.sg/48/f989baef-c5eb-440e-b3bb-874626a0664e/Prayer%20timetable%202026.pdf
  // Pages 1, 6 and 12. Skip Syuruk (sunrise). Government table uses a 12-hour clock.
  const samples={
    '2026-01-01':['05:44','13:10','16:34','19:11','20:25'],
    '2026-06-21':['05:37','13:08','16:33','19:13','20:28'],
    '2026-12-21':['05:38','13:05','16:29','19:05','20:20']
  };
  for(const [date,expected] of Object.entries(samples)) {
    const x=at('singapore',date+'T04:00:00Z');
    assert.equal(x.date,date);
    assert.equal(x.method,'Singapore');
    assert.deepEqual(Array.from(x.prayers,p=>p.id),ids);
    x.prayers.forEach(({id,time},i)=>{
      assert.ok(Math.abs(minute(time)-minute(expected[i]))<=1,date+' '+id+' '+time);
    });
  }
});

test('city and method presets are localized, unique and usable without network access',()=>{
  for(const items of [T.methods,T.cities]) {
    assert.equal(new Set(items.map(x=>x.id)).size,items.length);
    for(const x of items) assert.ok(x.en && x.zh && x.ar);
  }
  for(const city of T.cities) {
    assert.equal(T.getCity(city.id),city);
    const x=at(city.id,'2026-05-17T07:05:00Z',{method:'auto'});
    assert.equal(x.ok,true,city.id);
    assert.equal(x.method,city.method);
    assert.equal(x.timeZone,city.timeZone);
    assert.equal(x.prayers.length,5);
    assert.ok(x.prayers.every((p,i)=>!i || p.at>x.prayers[i-1].at));
  }
  for(const method of T.methods) {
    const x=at('cairo','2026-05-17T07:05:00Z',{method:method.id});
    assert.equal(x.method,method.id);
  }
});

test('earlier and Hanafi Asr differ while the four other starts remain unchanged',()=>{
  const now='2026-01-10T10:00:00Z';
  const standard=at('karachi',now), hanafi=at('karachi',now,{madhab:'hanafi'});
  assert.equal(standard.madhab,'standard');
  assert.equal(hanafi.madhab,'hanafi');
  standard.prayers.forEach((p,i)=>{
    if(p.id==='asr') assert.ok(p.at<hanafi.prayers[i].at);
    else assert.equal(p.at,hanafi.prayers[i].at);
  });
});

test('custom point uses its supplied zone and preset, with explicit method taking precedence',()=>{
  const options={lat:28.61,lon:77.21,timeZone:'Asia/Kolkata',now:Date.parse('2026-01-31T18:33:00Z')};
  const x=T.calculate(options);
  assert.equal(x.method,'Karachi');
  assert.deepEqual([x.year,x.month,x.day,x.hour,x.minute],[2026,2,1,0,3]);
  assert.equal(x.date,'2026-02-01');
  assert.equal(x.current.id,'isha');
  assert.equal(x.current.date,'2026-01-31');
  assert.equal(x.next.id,'fajr');
  assert.equal(x.next.at,x.prayers[0].at);
  assert.equal(T.calculate({...options,method:'Egyptian'}).method,'Egyptian');
  const tonga=T.calculate({lat:-21.139,lon:-175.2,timeZone:'Pacific/Tongatapu',now:options.now});
  assert.equal(tonga.date,'2026-02-01');
  assert.equal(tonga.method,'MuslimWorldLeague');
  assert.ok(tonga.prayers.every(p=>p.date===tonga.date));
});

test('an exact start rolls over to the new prayer, including Isha and next year’s Fajr',()=>{
  const day=at('singapore','2026-12-31T04:00:00Z');
  for(const [i,p] of day.prayers.entries()) {
    const before=T.calculate({cityId:'singapore',now:p.at-1});
    assert.equal(before.next.minutes,1);
    assert.equal(before.next.id,p.id);
    const start=T.calculate({cityId:'singapore',now:p.at});
    assert.equal(start.current.id,p.id);
    assert.equal(start.current.minutes,0);
    assert.equal(start.next.id,ids[(i+1)%5]);
    const after=T.calculate({cityId:'singapore',now:p.at+119999});
    assert.equal(after.current.minutes,1);
  }
  const evening=at('singapore','2026-12-31T15:58:00Z');
  assert.equal(evening.next.date,'2027-01-01');
  assert.equal(evening.next.at,at('singapore','2026-12-31T16:00:00Z').prayers[0].at);
});

test('Isha after local midnight stays upcoming until its actual start',()=>{
  const before=at('urumqi','2026-06-21T16:01:00Z');
  assert.equal(before.date,'2026-06-22');
  assert.equal(before.current.id,'maghrib');
  assert.equal(before.next.id,'isha');
  assert.equal(before.next.date,before.date);
  const after=T.calculate({cityId:'urumqi',now:before.next.at});
  assert.equal(after.current.id,'isha');
  assert.equal(after.next.id,'fajr');
});

test('New York spring forward and repeated autumn hour use elapsed time, not wall minutes',()=>{
  for(const [date,hourBefore,hourAfter] of [['2026-03-08',1,3],['2026-11-01',1,1]]) {
    const early=at('new-york',date+(hourAfter===3?'T06:30:00Z':'T05:30:00Z'));
    const late=at('new-york',date+(hourAfter===3?'T07:30:00Z':'T06:30:00Z'));
    assert.deepEqual([early.hour,late.hour],[hourBefore,hourAfter]);
    assert.equal(early.next.id,'fajr');
    assert.equal(early.next.at,late.next.at);
    assert.equal(early.next.minutes-late.next.minutes,60);
    assert.equal(late.current.minutes-early.current.minutes,60);
  }
});

test('Umm al-Qura Ramadan Isha estimate uses a 120 minute interval, ordinarily 90',()=>{
  for(const [date,gap] of [['2026-03-01',120],['2026-06-01',90]]){
    const x=at('makkah',date+'T00:00:00Z');
    assert.equal((x.prayers[4].at-x.prayers[3].at)/minuteMs,gap);
  }
});

test('polar day/night and invalid inputs fail closed with no manufactured schedule',()=>{
  const polar={lat:69.6492,lon:18.9553,timeZone:'Europe/Oslo'};
  for(const options of [{...polar,now:Date.UTC(2026,5,21)}, {...polar,now:Date.UTC(2026,11,21)},
    {...polar,timeZone:'Invalid/Zone'}, {...polar,timeZone:undefined}, {...polar,lat:91},
    {...polar,lon:-181}, {...polar,lon:null}, {cityId:'missing'}, {cityId:'london',now:NaN},
    {cityId:'riyadh',method:'constructor'}, {cityId:'makkah',madhab:'unknown'}]) {
    const x=T.calculate(options);
    assert.equal(x.ok,false);
    assert.ok(x.reason);
    assert.equal(x.prayers.length,0);
    assert.equal(x.current,null);
    assert.equal(x.next,null);
  }
  assert.equal(load(false).calculate({cityId:'makkah'}).reason,'library');
});
