const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function open(t, route, {suffix='', referrer, privacy, blocked, origin='https://tiktalk.ac'}={}) {
  const {window:w} = new JSDOM(read(route+'index.html'),{
    url:origin+route+suffix,referrer,pretendToBeVisual:true,runScripts:'outside-only'
  });
  const d=w.document;
  if (privacy) Object.defineProperty(w.navigator,privacy,{value:privacy==='doNotTrack'?'1':true});
  const rows=[], requests=[], errors=[];
  w.addEventListener('error',e=>errors.push(e.message));
  w.fetch = async (url,options) => {
    if (url !== '/_growth/events') return {ok:false,status:404};
    requests.push({url,...options});
    if (blocked) throw Error('blocked');
    rows.push(JSON.parse(options.body));
    return {ok:true,status:204};
  };
  for (const s of d.querySelectorAll('script[src]')) w.eval(read(new URL(s.src).pathname));
  const submit = text => {
    d.querySelector('#query').value = text;
    d.querySelector('form').requestSubmit();
  };
  t.after(()=>{
    assert.deepEqual(errors,[]);
    assert.equal(w.localStorage.length,0);
    assert.equal(w.sessionStorage.length,0);
    w.close();
  });
  return {w,d,rows,requests,submit,events:()=>rows.flatMap(r=>r.events)};
}

test('first attempt and correction stay on one result, never transmit words or identifiers',async t=>{
  const {w,d,rows,requests,submit,events}=open(t,'/en/dictionary/',{
    referrer:'https://www.google.com/search?q=sensitive',suffix:'?tt_qa=1&private=secret#test'});
  submit('   ');
  await tick();
  assert.deepEqual(events(),['view']);
  submit('ni hao meaning');
  const hit = d.querySelector('#results article');
  hit.querySelector('[data-correct=false]').click();
  hit.querySelector('[data-correct=true]').click();
  const link=hit.querySelector('a[href*="/watch/"]');
  w.addEventListener('click',e=>e.preventDefault());
  link.click();
  const play=hit.querySelector('[data-pronounce]');
  for(let i=0;i<2;i++) play.dispatchEvent(new w.CustomEvent('tiktalk:sound',{bubbles:true,detail:{action:'playing',secret:'bad'}}));
  submit('thank you');
  d.querySelector('#results [data-correct=true]').click();
  await tick();
  assert.deepEqual(events().sort(),['view','shown','start','result','first_wrong','corrected','result_check',
    'to_video','result_video','audio','result_audio'].sort());
  for(const r of rows) assert.deepEqual({...r,events:[]},{qa:1,lang:'en',page:'dictionary',source:'search',events:[]});
  for (const req of requests) {
    assert.equal(req.credentials,'omit');
    assert.equal(req.referrerPolicy,'strict-origin');
    assert.equal(req.redirect,'error');
    assert.equal(req.mode,'same-origin');
    assert.doesNotMatch(JSON.stringify(req),/secret|sensitive|ni hao|你好|thank you|bad|google\.com|tt_qa/);
  }
});

test('a different question cannot earn correction credit and a blocked transport never breaks practice',async t=>{
  for(const blocked of [false,true]) {
    const {d,submit,events,rows}=open(t,'/ar/translate/',{blocked,referrer:'https://chatgpt.com/private'});
    submit('شكرا بالصيني صوت');
    d.querySelector('#results [data-correct=false]').click();
    submit('مرحبا بالصيني نطق');
    d.querySelector('#results [data-correct=false]').click();
    d.querySelector('#results [data-correct=true]').click();
    assert.match(d.querySelector('#results [role=status]').textContent,/أحسنت/);
    await tick();
    if (blocked) assert.deepEqual(events(),[]);
    else {
      assert.equal(rows[0].source,'ai');
      assert.deepEqual(events().sort(),['view','start','result','shown','first_wrong','result_check'].sort());
    }
  }
});

test('miss, unavailable, later recovery, privacy opt-outs and non-production origins',async t=>{
  for(const options of [{privacy:'globalPrivacyControl'},{privacy:'doNotTrack'},{origin:'https://preview.invalid'}]) {
    const {submit,requests}=open(t,'/ar/translate/',options);
    submit('شكرا');
    await tick();
    assert.equal(requests.length,0);
  }
  const d=open(t,'/en/dictionary/',{referrer:'https://google.com.unknown.example/'});
  d.submit('نصغيرموجود');
  d.submit('imaginarydictionaryterm');
  await tick();
  d.submit('hello');
  await tick();
  assert.equal(d.rows[0].source,'other');
  for(const event of ['view','start','miss','unavailable','result']) assert.ok(d.events().includes(event),event);
  const a=open(t,'/ar/translate/');
  a.submit('خارج الدرس');
  await tick();
  assert.deepEqual(a.events(),['view','start','unavailable']);
});

test('a word, guide and native video each have their own denominator',async t=>{
  const term=open(t,'/en/dictionary/ni-hao/',{referrer:'https://tiktalk.ac/en/dictionary/'});
  term.d.querySelector('[data-correct=true]').click();
  const guide=open(t,'/en/mandarin/asking-prices/');
  guide.d.querySelector('.guide-quiz details').open=true;
  guide.d.querySelector('.guide-quiz li button').click();
  const clip=open(t,'/ar/watch/c02/',{suffix:'?t=7.23'});
  const video=clip.d.querySelector('video');
  for (const name of ['playing','playing','ended']) video.dispatchEvent(new clip.w.Event(name));
  await tick();
  assert.equal(term.rows[0].source,'internal');
  assert.deepEqual(term.events(),['view','shown','first_right']);
  assert.ok(guide.events().includes('assisted'));
  assert.ok(!guide.events().includes('first_right'));
  assert.deepEqual(clip.events(),['view','video','ended']);
  assert.equal(clip.rows[0].page,'video');
});
