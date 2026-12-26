const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const script = path.join(__dirname, '..', 'scripts', 'search-review.py');
const now = ['2025-01-03', '2025-01-04'];
const prior = ['2025-01-01', '2025-01-02'];
const header = 'Page,Clicks,Impressions\n';

function review(t, { current, previous, ai, window = now, previousWindow = prior, output } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktalk-review-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const args = [script, '--window', ...window];
  for (const [name, csv] of Object.entries({ current, previous, ai })) {
    if (csv === undefined) continue;
    const file = path.join(dir, name + '.csv');
    fs.writeFileSync(file, csv);
    args.push('--' + name, file);
  }
  if (previous !== undefined && previousWindow) args.push('--previous-window', ...previousWindow);
  const dest = output && path.resolve(dir, output);
  if (dest) args.push('--output', dest);
  const result = spawnSync('python3', args, { encoding: 'utf8', cwd: dir });
  assert.ifError(result.error);
  return { ...result, dest };
}

test('groups by language and feature, recomputes CTR and weighted position, and keeps AI separate', t => {
  const { status, stdout, stderr } = review(t, {
    current: '\ufeffTop pages,Clicks,Impressions,CTR,Position\n' +
      'https://tiktalk.ac/ar/dictionary/tea/?q=PRIVATE#fragment,2.0,20.0,10%,2\n' +
      'https://tiktalk.ac/ar/dictionary/milk/,2,80,2.5%,4\n' +
      '/en/dictionary/,10,"1,000",1%,7\n' +
      '/ar/translate/,0,3,0%,—\n' +
      '/en/watch/test/,1,7,14%,3\n' +
      '/ar/mandarin/tea/,3,9,33%,2\n' +
      '/en/watchlist/,2,10,20%,3\n',
    previous: '热门网页;点击次数;展示次数;平均排名\n' +
      '/ar/dictionary/tea/;4;25;2,1\n' +
      '/ar/dictionary/water/;5;30;3\n',
    ai: 'أهم الصفحات\tالنقرات\tمرات الظهور\n/ar/dictionary/milk/?s=PRIVATE\t١\t٢\n'
  });
  assert.equal(status, 0, stderr);
  assert.match(stdout, /\| \/ar\/dictionary\/ \| 2 \| 4 \| 100 \| 4.00% \| 3.60 \| 1 \| -2 \| -5 \|/);
  assert.match(stdout, /\/en\/dictionary\/ \| 1 \| 10 \| 1000 \| 1.00%/);
  assert.match(stdout, /\/ar\/translate\/ \| 1 \| 0 \| 3 \| 0.00% \| —/);
  assert.match(stdout, /\/en\/watch\/ \| 1 \| 1 \| 7/);
  assert.match(stdout, /\/ar\/mandarin\/ \| 1 \| 3 \| 9/);
  assert.match(stdout, /其他 \| 1 \| 2 \| 10/);
  assert.match(stdout, /仅本期出现 6 页，仅上期出现 1 页/);
  assert.match(stdout, /本期生成式搜索[\s\S]*\/ar\/dictionary\/ \| 1 \| 1 \| 2 \| 50.00%/);
  assert.doesNotMatch(stdout + stderr, /PRIVATE|fragment/);
});

test('only non-overlapping same-page CTR intervals flag a decline, including zero-click pages', t => {
  const { status, stdout, stderr } = review(t, {
    current: header + '/en/watch/a/?token=PRIVATE,0,1000\n/en/watch/b/,0,5000\n/ar/dictionary/c/,0,2\n',
    previous: header + '/en/watch/a/,111,1000\n/ar/dictionary/c/,1,2\n'
  });
  assert.equal(status, 0, stderr);
  assert.match(stdout, /\*\*优先核查\*\* <https:\/\/tiktalk.ac\/en\/watch\/a\/>.*0\/1000.*111\/1000.*视频索引/);
  assert.match(stdout, /\*\*继续观察\*\* .*dictionary\/c\/.*0\/2.*1\/2.*查词/);
  assert.doesNotMatch(stdout, /PRIVATE|watch\/b\//);
});

test('missing rows, unknown position and no impressions never become inferred changes or CTR', t => {
  const empty = review(t, { current: header, previous: header, ai: header });
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /无可用页面行/);
  assert.doesNotMatch(empty.stdout, /0\.00%|优先核查|本期出现 0/);
  const baseline = review(t, {
    current: 'Date,Page,Clicks,Impressions,Position\n' +
      '2025-01-03,/en/translate/,0,2,3\n2025-01-04,/en/translate/,1,10,-\n' +
      '2025-01-04,/ar/watch/,0,0,0\n'
  });
  assert.equal(baseline.status, 0, baseline.stderr);
  assert.match(baseline.stdout, /\/en\/translate\/ \| 1 \| 1 \| 12 \| 8.33% \| —/);
  assert.match(baseline.stdout, /\/ar\/watch\/ \| 1 \| 0 \| 0 \| — \| —/);
  assert.match(baseline.stdout, /未提供生成式导出，表现未知/);
  assert.doesNotMatch(baseline.stdout, /优先核查|上期 Web/);
});

test('disallows overlapping, incomplete, open or unequal windows', t => {
  const current = header + '/,0,2\n';
  for (const previousWindow of [null, ['2025-01-01', '2025-01-03'], ['2025-01-02', '2025-01-03']]) {
    const result = review(t, { current, previous: current, previousWindow });
    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /等长/);
  }
  const incomplete = review(t, { current: 'Date,Page,Clicks,Impressions\n2025-01-03,/,0,1\n' });
  assert.equal(incomplete.status, 2);
  assert.match(incomplete.stderr, /缺少日期/);
  const future = review(t, { current, window: ['2999-01-01', '2999-01-02'] });
  assert.equal(future.status, 2);
  assert.match(future.stderr, /已结束/);
});

test('rejects malformed counts, credential-bearing or foreign URLs, duplicates and mixed dimensions privately', t => {
  for (const current of [
    header + '/?key=PRIVATE,,2\n',
    header + 'https://PRIVATE@tiktalk.ac/,0,2\n',
    header + 'https://tiktalk.ac.example.com/PRIVATE,0,2\n',
    header + '/,0,2\n/,1,3\n',
    'Page,Query,Clicks,Impressions\n/,PRIVATE,0,2\n'
  ]) {
    const { status, stderr, stdout } = review(t, { current });
    assert.equal(status, 2);
    assert.equal(stdout, '');
    assert.doesNotMatch(stderr, /PRIVATE|Traceback/);
  }
  const wrongScope = review(t, { current: header, ai: 'Page,Clicks,Impressions,Position\n/,1,3,2\n' });
  assert.equal(wrongScope.status, 2);
});

test('writes an owner-only Markdown report and refuses publication under the site root', t => {
  const current = header + '/en/translate/?text=PRIVATE,2,9\n';
  const report = review(t, { current, output: 'private/report.md' });
  assert.equal(report.status, 0, report.stderr);
  assert.equal(report.stdout, '');
  assert.equal(fs.statSync(report.dest).mode & 0o777, 0o600);
  assert.doesNotMatch(fs.readFileSync(report.dest, 'utf8'), /PRIVATE/);
  const blocked = review(t, { current, output: path.join(__dirname, '..', 'public-report.md') });
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /仓库外/);
});

test('reads the Pages export in a Google CSV download without unpacking the other tables', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktalk-download-'));
  t.after(() => fs.rmSync(dir, {recursive:true,force:true}));
  const fixture = `from zipfile import ZipFile
with ZipFile('export.zip','w') as z:
    z.writestr('Pages.csv','Top pages,Clicks,Impressions,CTR,Position\\nhttps://tiktalk.ac/en/watch/e02/,1,10,10%,4\\n')
    z.writestr('Queries.csv','Top queries,Clicks,Impressions\\nPRIVATE,1,10\\n')`;
  const zip = spawnSync('python3',['-c',fixture],{cwd:dir,encoding:'utf8'});
  assert.equal(zip.status,0,zip.stderr);
  const run = spawnSync('python3',[script,'--current','export.zip','--window',...now],{cwd:dir,encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.match(run.stdout,/\/en\/watch\/e02\//);
  assert.doesNotMatch(run.stdout,/PRIVATE/);
  assert.deepEqual(fs.readdirSync(dir),['export.zip']);
});
