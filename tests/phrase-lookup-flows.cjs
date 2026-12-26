const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');

function open(t,route) {
  const url = 'https://tiktalk.ac/'+route+'/';
  const {window:w} = new JSDOM(read(route+'/index.html'),{url,runScripts:'outside-only'});
  const $ = selector => w.document.querySelector(selector);
  const requests = [], errors = [];
  w.fetch = async file => { requests.push(file); return {ok:false}; };
  w.addEventListener('error',e=>errors.push(e.error));
  for (const s of w.document.querySelectorAll('script[src]')) w.eval(read(new URL(s.src).pathname));
  t.after(()=>{
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    assert.equal(url,w.location.href);
    w.close();
  });
  function submit(value) {
    $('#query').value = value;
    $('form').requestSubmit();
    return $('#results strong')?.textContent;
  }
  function check(slug) {
    const root = '/'+route.split('/')[0];
    const word = $('#results a[href="'+root+'/dictionary/'+slug+'/"]');
    assert.ok(word,slug);
    const article = word.closest('article');
    assert.ok(article.querySelector('a[href="'+root+'/translate/#example-'+slug+'"]'));
    const video = article.querySelector('a[href^="'+root+'/watch/"]');
    const term = JSON.parse($('#phrase-data').textContent).find(p=>p.slug===slug);
    assert.equal(video.pathname,root+'/watch/'+term.video.id.toLowerCase()+'/');
    const start = new URL(video.href).searchParams.get('t');
    const cue = read(video.pathname+'index.html').split('<li><a data-seek="'+start+'"')[1];
    assert.ok(cue?.split('</li>')[0].includes('>'+term.word), video.href);
  }
  return {w,$,submit,check};
}

test('English dictionary routes complete headwords, spellings and question forms to the right lesson', t => {
  const {w,$,submit,check} = open(t,'en/dictionary');
  for (const [slug,zh,queries] of [
    ['ni-hao','你好',['你好','nihao','nǐ hǎo','ni hao meaning','What does ni hao mean?']],
    ['ni-hao-ma','你好吗',['ni hao ma meaning','how are you?']],
    ['xie-xie','谢谢',['Xie Xie','thankyou','how to say thank you in Chinese pronunciation']],
    ['bu-ke-qi','不客气',["you're welcome",'bukeqi']],
    ['dui-bu-qi','对不起',['how to say sorry in chinese','duìbuqǐ']],
    ['zao-shang-hao','早上好',['good morning','zaoshanghao']]
  ]) for (const query of queries) {
    assert.equal(submit(query),zh,query);
    check(slug);
  }
  $('#results button').click();
  const detail = open(t,'en/dictionary/zao-shang-hao');
  detail.$('[data-save]').click();
  assert.deepEqual(JSON.parse(JSON.stringify(w.TikStudy.items)),JSON.parse(JSON.stringify(detail.w.TikStudy.items)));
});

test('Arabic searches distinguish courtesy phrases and never send typed text', t => {
  const {w,$,submit,check} = open(t,'ar/translate');
  for (const [slug,zh,query] of [
    ['ni-hao','你好','مرحبا بالصيني نطق'],['ni-hao-ma','你好吗','كيف اقول بالصيني كيف حالك؟'],
    ['xie-xie','谢谢','شُكْرًا بالصيني صوت'],['bu-ke-qi','不客气','عفوًا'],
    ['dui-bu-qi','对不起','كيف أقول أنا آسفة بالصينية؟'],['zao-shang-hao','早上好','كيف اقول بالصيني صباح الخير']
  ]) {
    assert.equal(submit(query).replace(/[。！？]/g,''),zh,query);
    check(slug);
    assert.ok($('#results [lang=zh-Latn]'));
  }
  assert.equal(submit('هل لي أن أسأل؟'),'请问');
  assert.equal($('#results a'),null);
  for (const text of ['كيف أقول شكرا لك على الهدية بالصيني','مرحبا بالصيني نطق <i>private</i>','ni hao meaning']) {
    assert.equal(submit(text),undefined);
    assert.equal($('#results a[href*="/watch/"]'),null);
  }
  assert.equal(w.localStorage.length,0);
});

test('conversation buttons use the active translation direction without changing the URL', t => {
  const {$,check} = open(t,'ar/translate');
  const example = $('[data-use-phrase="ni-hao"]');
  assert.equal(example.hidden,false);
  example.click();
  assert.equal($('#query').value,'مرحبًا');
  assert.match($('#results strong').textContent,/你好/);
  check('ni-hao');
  $('#swap').click();
  example.click();
  assert.equal($('#query').value,'你好');
  assert.match($('#results strong').textContent,/مرحب/);
  check('ni-hao');
});

test('each original dialogue translates both ways and labels the recording as the headword only', t => {
  const {$,submit,check} = open(t,'ar/translate');
  for (const entry of JSON.parse($('#phrase-data').textContent)) {
    for (const line of entry.example) {
      for (const [a,b] of [['ar','zh'],['zh','ar'],['en','zh']]) {
        $('#from').value = a;
        $('#to').value = b;
        assert.equal(submit(line[a]),line[b]);
        assert.equal($('#results a bdi').textContent,entry.word);
        check(entry.slug);
      }
    }
  }
});

test('pronunciation plays the caption only and releases it when changing phrases', t => {
  const {w,$} = open(t,'ar/translate');
  const played=[];
  w.Audio = class extends w.EventTarget {
    constructor(){super();this.currentTime=0;played.push(this);}
    play(){return Promise.resolve();}
    pause(){this.dispatchEvent(new w.Event('pause'));}
    removeAttribute(name){this[name]='';}
  };
  const first = $('#example-ni-hao button[data-pronounce]');
  const second = $('#example-xie-xie button[data-pronounce]');
  first.click();
  assert.equal(played[0].src,'/assets/chinese/C02.mp4#t=4.37,7.23');
  played[0].dispatchEvent(new w.Event('loadedmetadata'));
  assert.equal(played[0].currentTime,4.37);
  second.click();
  assert.equal(first.getAttribute('aria-pressed'),'false');
  assert.equal(played[0].src,'');
  assert.equal(played[1].src,'/assets/chinese/C02.mp4#t=7.23,9.91');
  assert.equal(second.getAttribute('aria-pressed'),'true');
  played[1].currentTime=9.91;
  played[1].dispatchEvent(new w.Event('timeupdate'));
  assert.equal(second.getAttribute('aria-pressed'),'false');
  second.click();
  played[2].dispatchEvent(new w.Event('error'));
  assert.ok($('#example-xie-xie [role=status]').textContent.includes('الفيديو'));
  assert.ok($('#example-xie-xie a[href="/ar/watch/c02/?t=7.23"]'));
});

test('every published phrase, translation and watch page links back to its own teaching path', () => {
  const lessons = require('../scripts/build-phrase-paths.cjs').entries;
  const map = read('sitemap.xml');
  for (const lang of ['en','ar']) {
    const src = read(lang+'/dictionary/index.html');
    const translator = read(lang+'/translate/index.html');
    for (const lesson of lessons) {
      const route = '/'+lang+'/dictionary/'+lesson.slug+'/';
      const context = '/'+lang+'/translate/#example-'+lesson.slug;
      const detail = read(route+'index.html');
      assert.ok(src.includes('href="'+route+'"') && src.includes('href="'+context+'"'));
      assert.ok(detail.includes('href="'+context+'"'));
      assert.ok(map.includes('<loc>https://tiktalk.ac'+route+'</loc>'));
      const dialogue = translator.split('id="example-'+lesson.slug+'"')[1].split('</article>')[0];
      assert.ok(dialogue.includes('href="'+route+'"'));
      for (const turn of lesson.example) assert.ok(dialogue.includes(turn.zh));
      for (const video of lesson.videos) {
        const url='/'+lang+'/watch/'+video.id.toLowerCase()+'/';
        assert.ok(detail.includes('href="'+url+'?t='+video.start+'"'));
        const player=read(url+'index.html');
        assert.ok(player.includes('href="'+route+'"') && player.includes('href="'+context+'"'));
        const line=player.split('data-seek="'+video.start+'" data-end="'+video.end+'"')[1].split('</li>')[0];
        assert.equal(line.match(/<strong[^>]*>([^<]+)<\/strong>/)[1].replace(/[？！。]+$/u,''),lesson.word);
      }
    }
  }
});
