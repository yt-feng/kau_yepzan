const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { scenes, normalize, checkReply, sequence } = require('../coach.js');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mandarin-data.js'), 'utf8'), context);
const lessons = context.window.MANDARIN;
const byID = Object.fromEntries(lessons.map(l => [l.id, l]));
const accepts = (id, n, input) => checkReply(byID[id], n, input).matched;

test('both practice roles cover the entire catalog with a second way to say each line', () => {
  assert.deepEqual(Object.keys(scenes), Object.keys(byID));
  for (const lesson of lessons) {
    const {roles,turns} = scenes[lesson.id];
    assert.equal(roles.length,2);
    for (const role of roles) for (const lang of ['en','zh','ar']) assert.ok(role[lang]);
    assert.equal(turns.length,lesson.lines.length);
    for (const n of [...sequence(0),...sequence(1)]) {
      const line = lesson.lines[n];
      const spec = turns[n];
      const label = lesson.id + '-' + n;
      assert.ok(spec.cue && spec.alternative && spec.pronunciation, label);
      assert.notEqual(normalize(line.zh), normalize(spec.alternative));
      for (const text of [line.zh, line.pinyin, normalize(line.pinyin).toUpperCase()]) {
        assert.deepEqual(checkReply(lesson,n,text), {matched:true, model:true}, label + ' ' + text);
      }
      for (const text of [spec.alternative,spec.pronunciation]) {
        assert.deepEqual(checkReply(lesson,n,text), {matched:true, model:false}, label + ' ' + text);
      }
      assert.equal(spec.variants.length % 2, 0);
      for (let i=0; i < spec.variants.length; i+=2) {
        assert.match(spec.variants[i], /\p{Script=Han}/u);
        assert.match(spec.variants[i+1], /^[a-z ]+$/);
        for (const text of spec.variants.slice(i,i+2)) assert.equal(accepts(lesson.id,n,text),true,text);
      }
      for (const part of spec.parts) {
        assert.ok(normalize(line.zh).includes(part.zh),label + ' ' + part.zh);
        assert.ok(normalize(line.pinyin).includes(normalize(part.pinyin)),label + ' ' + part.pinyin);
      }
      for (const other of lesson.lines) {
        if (line !== other) assert.equal(accepts(lesson.id,n,other.zh),false);
      }
    }
  }
});
test('spoken numbers, traditional Chinese, bare and numbered pinyin are understood', () => {
  for (const [id,n,input] of [
    ['market',1,'8块钱1斤。'], ['friends',1,'３點怎麼樣？'], ['noodles',0,'來一碗牛肉麵！'],
    ['metro',3,'Dui4 wang3 zuo3 guai3 jiu4 dao4 le5'], ['friends',1,'3 dian zenmeyang'],
    ['friends',3,'那就4点吧！'], ['tea',1,'您要几分糖？'], ['photo',1,'heng pai hai shi shu pai'],
    ['noodles',1,'YAO FANG LA JIAO MA?'], ['metro',2,'到路口要轉彎嗎？']
  ]) assert.ok(accepts(id,n,input),input);
});
test('wrong directions, times and prices prompt the relevant chunk, not a speech score', () => {
  for (const [id,n,input,chunk] of [
    ['metro',3,'对，往右拐就到了。','往左'], ['friends',3,'那就三点吧','四点'],
    ['market',1,'六块钱一斤','八块钱'], ['photo',2,'hengzhe pai xiexie','竖着'],
    ['tea',2,'全糖就好','半糖'], ['noodles',2,'要辣，谢谢。','不要']
  ]) {
    const result = checkReply(byID[id],n,input);
    assert.equal(result.matched,false);
    assert.equal(result.missing.zh,chunk);
    assert.equal(result.score,undefined);
  }
  for (const text of ['', '！？', '不要辣椒了不对要辣椒', '不要辣谢谢谢谢','1234','<b>不要辣</b>']) {
    assert.equal(accepts('noodles',2,text),false,text);
  }
});
test('targeted practice is ordered and only includes the chosen role’s flagged turns', () => {
  assert.deepEqual(sequence(1), [1,3]);
  assert.deepEqual(sequence(0), [0,2]);
  assert.deepEqual(sequence(1,new Set([3,0])), [3]);
  assert.deepEqual(sequence(0,new Set([2,0])), [0,2]);
  assert.deepEqual(sequence(0,new Set()), []);
});
test('known confusions get a concrete explanation, unfamiliar alternatives stay neutral', () => {
  for (const [id,n,phrase] of [['metro',3,'wang you guai'],['tea',2,'全糖'],['friends',3,'3点见吧'],['photo',2,'横着拍']]) {
    const {note} = checkReply(byID[id],n,phrase);
    assert.match(note.en, /[A-Za-z]/);
    assert.match(note.zh, /\p{Script=Han}/u);
    assert.match(note.ar, /\p{Script=Arabic}/u);
  }
  assert.equal(checkReply(byID.friends,3,'下午见').note, undefined);
});
