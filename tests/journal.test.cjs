const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const context = vm.createContext({window:{}});
for (const script of ['mandarin-data','study-data','journal-data']) {
  vm.runInContext(fs.readFileSync(path.join(root,script+'.js'),'utf8'),context);
}
const {YepzanStories:stories, MANDARIN, TikStudyData} = context.window;

test('each Mandarin lesson has a distinct trilingual journal story and original source', () => {
  assert.equal(stories.length, MANDARIN.length);
  assert.deepEqual(new Set(stories.map(s=>s.scene)),new Set(MANDARIN.map(l=>l.id)));
  for(const key of ['id','source']) assert.equal(new Set(stories.map(s=>s[key])).size,stories.length);
  for (const story of stories) {
    assert.match(story.id,/^[a-z]+$/);
    assert.match(story.source,/^https:\/\/y-feng\.wixsite\.com\/yepzan\/post\/[a-z0-9-]+$/);
    assert.equal(new Date(story.date).toISOString().slice(0,10),story.date);
    for (const [lang,pattern] of Object.entries({zh:/\p{Script=Han}/u,en:/[a-z]/i,ar:/\p{Script=Arabic}/u})) {
      const copy=story[lang];
      assert.ok(copy.category && copy.paragraphs.length>=2);
      for(const text of [copy.title,copy.intro,...copy.paragraphs]) {
        assert.match(text,pattern,story.id+' '+lang);
        assert.doesNotMatch(text,/[<>]/);
      }
    }
  }
  assert.equal(stories.find(story=>story.id==='fifteen').scene,'noodles');
});

test('journal listening pairs have two different recordings and contextual word meanings in their own scene', () => {
  for(const story of stories) {
    assert.equal(story.pair.length,2);
    assert.notEqual(story.pair[0],story.pair[1]);
    for(const id of story.pair) {
      const line=TikStudyData.all.find(l=>l.id===id);
      assert.equal(line.scene,story.scene);
      const audio=path.join(root,'assets',id.startsWith('v')?'study':'audio',id+'.mp3');
      assert.ok(fs.statSync(audio).size>1000);
      for(const word of line.parts) {
        if(/\p{Script=Han}/u.test(word.text)) assert.ok(word.en && word.ar && word.pinyin,word.text);
      }
    }
  }
});
