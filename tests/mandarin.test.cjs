const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mandarin-data.js'), 'utf8'), context);
const lessons = context.window.MANDARIN;
const scripts = { en: /[A-Za-z]/, zh: /\p{Script=Han}/u, ar: /\p{Script=Arabic}/u };

function checkTranslations(copy, label) {
  for (const [lang, script] of Object.entries(scripts)) {
    assert.equal(typeof copy[lang], 'string', label + ' ' + lang);
    assert.match(copy[lang], script, label + ' ' + lang);
    assert.equal(copy[lang], copy[lang].trim(), label + ' ' + lang);
  }
}

test('Mandarin lessons keep their artwork order and the opening sample', () => {
  assert.deepEqual(Array.from(lessons, lesson => lesson.id), ['noodles', 'tea', 'metro', 'market', 'friends', 'photo']);
  assert.equal(lessons[0].lines[lessons[0].focus].zh, '来一碗牛肉面。');
  assert.match(lessons[3].lines[lessons[3].focus].zh, /橘子/);
});

test('each Mandarin lesson has a focus line and four turns in three languages with pinyin', () => {
  for (const { id, title, focus, lines, note } of lessons) {
    checkTranslations(title, id + ' title');
    checkTranslations(note, id + ' note');
    assert.equal(lines.length, 4, id);
    assert.ok(Number.isInteger(focus) && lines[focus], id + ' focus');
    for (const [index, line] of lines.entries()) {
      const label = id + ' line ' + (index + 1);
      checkTranslations(line, label);
      assert.match(line.pinyin, /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/iu, label);
      // These short dialogues have one vowel group per syllable and no erhua.
      const syllables = line.pinyin.normalize('NFD').replace(/\p{M}/gu, '').match(/[aeiou]+/gi);
      assert.equal(syllables.length, line.zh.match(/\p{Script=Han}/gu).length, label);
    }
  }
});

test('every Mandarin check has a translated prompt and explanation, with three distinct choices', () => {
  const expected = ['来两碗牛肉面。', '半糖，去冰。', '请问，火车站怎么走？', '我要两斤。', '六点怎么样？', '能帮我们拍张照吗？'];
  for (const [index, { id, quiz }] of lessons.entries()) {
    checkTranslations(quiz.prompt, id + ' prompt');
    checkTranslations(quiz.why, id + ' explanation');
    assert.equal(quiz.choices.length, 3, id);
    assert.equal(new Set(quiz.choices).size, 3, id);
    for (const choice of quiz.choices) assert.match(choice, scripts.zh, id);
    assert.ok(Number.isInteger(quiz.correct), id);
    assert.equal(quiz.choices[quiz.correct], expected[index], id);
  }
  assert.equal(new Set(lessons.map(({ quiz }) => quiz.correct)).size, 3);
});

test('a local audio track exists for each turn and pronunciation is available for every answer', () => {
  const assets = path.join(__dirname, '..', 'assets');
  for (const { id, lines, quiz } of lessons) {
    lines.forEach((line, index) => {
      const track = fs.readFileSync(path.join(assets, 'audio', id + '-' + index + '.mp3'));
      assert.ok(track.length > 1000 && (track.toString('ascii', 0, 3) === 'ID3' || track[0] === 0xff), id + ' ' + index);
    });
    assert.equal(quiz.pinyin.length, quiz.choices.length);
    quiz.pinyin.forEach((pinyin, i) => {
      const vowels = pinyin.normalize('NFD').replace(/\p{M}/gu, '').match(/[aeiou]+/gi);
      assert.equal(vowels.length, quiz.choices[i].match(/\p{Script=Han}/gu).length, id + ' answer ' + i);
    });
  }
  for (const file of ['noodle-shop.webp', 'scenes.webp']) {
    assert.equal(fs.readFileSync(path.join(assets, file)).toString('ascii', 8, 12), 'WEBP');
  }
});

test('static pages load the welcome before course data, use existing resources and run main last', () => {
  const root = path.join(__dirname, '..');
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^([a-z]+:|#)/i.test(link)) continue;
      assert.ok(fs.existsSync(path.join(root, link.split(/[?#]/)[0])), file + ' → ' + link);
    }
    if (file === 'checkout.html') continue;
    const scripts = Array.from(html.matchAll(/<script defer src="\.\/([\w-]+)\.js/g), m => m[1]);
    const hasWelcome=['index.html','quran.html','chinese.html','learn.html','arabic.html'].includes(file);
    if(hasWelcome){
      assert.deepEqual(scripts.slice(0,3),['experience','learner','welcome'],file);
      assert.equal(scripts.filter(name=>name==='experience').length,1,file);
      assert.equal(scripts.at(-1),'main',file);
    }else assert.deepEqual(scripts.slice(-2), ['experience', 'main'], file);
    if (['index.html', 'mandarin.html'].includes(file)) {
      const offset=hasWelcome?3:0;
      assert.deepEqual(scripts.slice(offset,offset+2), ['mandarin-data', 'mandarin']);
    }
    for (const name of scripts) new vm.Script(fs.readFileSync(path.join(root, name+'.js'), 'utf8'));
  }
});
