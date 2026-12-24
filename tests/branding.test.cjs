const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const publicFiles = fs.readdirSync(root).filter(name => /\.(html|css|js|svg)$/.test(name));
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('all page titles, navigation labels, metadata and footers use the same brand', () => {
  assert.match(read('logo.svg'), /<title>tiktalk<\/title>/);
  for (const name of publicFiles.filter(f => f.endsWith('.html'))) {
    const html = read(name);
    assert.match(html, /<title>[^<]+ \| tiktalk<\/title>/, name);
    if (name === 'checkout.html') continue; // Redirect only.
    assert.match(html, /<meta property="og:site_name" content="tiktalk">/, name);
    assert.match(html, /<a class="brand" [^>]*aria-label="tiktalk"><img [^>]*>tiktalk<\/a>/, name);
    assert.match(html, /<span id="year"><\/span> tiktalk<\/small>/, name);
  }
});

test('localized text, resource URLs and share previews stay free of former product names', () => {
  for (const name of publicFiles) {
    const source = read(name);
    const retired = /yep[\s._-]*zan|lingo[\s._-]*tok|wix(?:site|static)\.com|tiktalk\s+academy/i;
    assert.equal(source.match(retired)?.[0], undefined, name);
    for (const [word] of source.matchAll(/\btik[\s._-]*talk\b/gi)) {
      assert.equal(word, 'tiktalk', name);
    }
  }
});
