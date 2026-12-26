const test = require('node:test');
const assert = require('node:assert/strict');
const {build: tools, entries} = require('../scripts/build-tool-pages.cjs');
const {build: watch} = require('../scripts/build-watch.cjs');

test('term videos link both ways at an exact question, in the current interface language', () => {
  const pages = tools();
  const lessons = watch();
  const expected = [
    ['duoshao-qian','多少钱','c02','17.06','ar'],
    ['duoshao-qian','多少钱','e02','5.79','en'],
    ['duoshao-qian','多少钱','e08','8.2','en'],
    ['ji-dian','几点','e05','12.1','en']
  ];
  for (const lang of ['en','ar']) {
    const examples = pages.get(lang+'/translate/index.html');
    for (const [slug,word,id,time,teach] of expected) {
      const lesson = lessons.get(lang+'/watch/'+id+'/index.html');
      const term = pages.get(lang+'/dictionary/'+slug+'/index.html');
      const link = `href="/${lang}/watch/${id}/?t=${time}"`;
      const anchor = term.split(link)[1]?.split('</a>')[0];
      assert.ok(anchor, link);
      const caption = lang==='ar' ? {ar:'شرح بالعربية',en:'شرح بالإنجليزية'} :
        {ar:'Arabic explanation',en:'English explanation'};
      assert.ok(anchor.includes(caption[teach]));
      assert.ok(lesson.includes(`href="/${lang}/dictionary/${slug}/"`));
      assert.ok(lesson.includes(`href="/${lang}/translate/#example-${slug}"`));
      const cue = lesson.split(`<li><a data-seek="${time}"`)[1]?.split('</a>')[0];
      assert.ok(cue?.includes('>'+word+'？</strong>'),link);
      const sample = examples.split(`id="example-${slug}"`)[1]?.split('</article>')[0];
      assert.ok(sample);
      assert.equal(sample.includes(link), id==='e05' || id===(lang==='ar'?'c02':'e02'));
    }
    for (const entry of entries.filter(e => !e.videos.length)) {
      assert.doesNotMatch(pages.get(lang+'/dictionary/'+entry.slug+'/index.html'), /\/watch\/[ce]\d+\//);
    }
  }
});

test('next video traverses the entire course once before repeating in either interface', () => {
  const pages = watch();
  for (const lang of ['en','ar']) {
    for (const track of ['c','e']) {
      const prefix = lang+'/watch/'+track;
      const lessons = [...pages.keys()].filter(p => p.startsWith(prefix) && p.endsWith('/index.html'));
      const seen = new Set();
      let file = lessons[0];
      while (!seen.has(file)) {
        assert.ok(lessons.includes(file));
        seen.add(file);
        const nav = pages.get(file).split('<nav class="watch-next"')[1];
        file = nav.match(/href="\/([^"]+)"/)[1]+'index.html';
      }
      assert.equal(seen.size,lessons.length);
      assert.equal(file,lessons[0]);
    }
  }
});
