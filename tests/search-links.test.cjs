const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {build} = require('../scripts/build-guides.cjs');

const root = path.join(__dirname, '..');
const script = path.join(root, 'scripts/search-links.py');
const state = require('../scripts/search-links.json');
const catalog = (target) => build([],target);

test('a single catalog link only changes its own directory with local editorial copy', () => {
  const baseline = catalog(null);
  for (const target of ['/en/dictionary/naicha/','/ar/watch/c02/','/en/translate/','/ar/dictionary/','/en/dictionary/ni-hao/','/ar/dictionary/ni-hao-ma/']) {
    const lang = target.split('/')[1];
    const directory = lang+'/mandarin/index.html';
    const next = catalog(target);
    assert.deepEqual([...next.keys()].filter(p => baseline.get(p) !== next.get(p)),[directory]);
    const intro = next.get(directory).split('<section class="guide-intro">')[1].split('</section>')[0];
    assert.equal(intro.split('href="'+target+'"').length,2);
    assert.ok(intro.includes(lang==='ar'?'جرّب هذا التمرين':'Try this exercise'));
    assert.ok(fs.existsSync(path.join(root,target,'index.html')));
    assert.doesNotMatch(intro,/CTR|impressions|Search Console/i);
  }
  for (const url of ['https://elsewhere.invalid/','/en/watch/c02/','/ar/translate/?text=test','/en/dictionary/unknown/']) {
    assert.throws(()=>catalog(url));
  }
  assert.deepEqual(Object.keys(state).sort(),['target','updated']);
  if (state.target!==null) assert.match(state.target,/^\/(ar|en)\/(translate|dictionary|watch)\//);
  if (state.updated!==null) assert.match(state.updated,/^\d{4}-\d{2}-\d{2}$/);
  for (const lang of ['en','ar']) {
    const dir = lang+'/mandarin/index.html';
    assert.equal(catalog(state.target).get(dir),fs.readFileSync(path.join(root,dir),'utf8'));
  }
});

test('no token means no read or write and no credential echo', () => {
  const result = spawnSync('python3',[script,'--apply'],{encoding:'utf8',env:{PATH:process.env.PATH}});
  assert.equal(result.status,2);
  assert.match(result.stderr,/short-lived/);
});

test('final dates, two-window stability, sparse signals, cooldown and retirement', () => {
  const code = String.raw`
from datetime import date, timedelta
import json, runpy, sys
from unittest.mock import patch
s = runpy.run_path(sys.argv[1])
choose, allowed, origin = s['select'], s['targets'](), s['ORIGIN']
today = date(2026, 12, 24)
last = today - timedelta(days=3)
blank = {'target': None, 'updated': None}
en, ar = '/en/watch/e02/', '/ar/dictionary/naicha/'
assert {en, ar, '/en/dictionary/', '/ar/translate/'} <= allowed
assert '/en/watch/c02/' not in allowed

def stamp(n):
    return (last - timedelta(days=n)).isoformat()

dates = [dict(keys=[stamp(n)]) for n in range(56)]

def page(target, recent, prior, count=5, days=range(56)):
    return [dict(keys=[stamp(n),origin+target], impressions=count,
                 clicks=int(n%28 < (recent if n<28 else prior))) for n in days]

def evaluate(rows, state=blank, calendar=dates):
    def read(start, end, pages):
        if pages:
            assert start.isoformat()==stamp(55) and end==last
            return rows
        assert start==today-timedelta(days=63) and end==today-timedelta(days=1)
        return calendar
    return choose(state, today, allowed, read)

stable = page(en, 7, 7)
for dateset in ([], dates[:-1], dates[6:], [row for i,row in enumerate(dates) if i!=18]):
    assert evaluate(stable,calendar=dateset)==blank
for rows in [[], page(en,3,3), page(en,7,13), page(en,25,0), page(en,7,7,3),
             page(en,7,7,10,[i for i in range(56) if i%28<15]),
             page('/en/translate/?secret',20,20), page('/en/watch/c02/',20,20)]:
    assert evaluate(rows)==blank
assert evaluate(stable+page(ar,12,6)) == {'target':en, 'updated':today.isoformat()}
assert evaluate(stable+page(ar,8,9))['target'] == ar
live = {'target':en, 'updated':stamp(56)}
stale = page(en,1,0)
for rows in [stable, [], page(ar,22,25), page(en,0,0,2), page(en,0,5)]:
    assert evaluate(rows,live) == live
frozen = {'target':en,'updated':stamp(55)}
assert evaluate(stale,frozen)==frozen
retired = evaluate(stale+page(ar,8,9),live)
assert retired == {'target':None,'updated':today.isoformat()}
assert evaluate(stable,retired)==retired
for rows in [stable + stable, [dict(keys=[stamp(1),origin+ar], clicks=-1,impressions=4)]]:
    try:
        evaluate(rows)
    except ValueError:
        pass
    else:
        raise AssertionError('invalid data must fail closed')

# Ensure the public run never requests query text or incomplete web data.
from io import BytesIO
class Fake:
    def open(self, request, timeout):
        assert request.full_url==s['ENDPOINT']
        payload = json.loads(request.data)
        assert payload['type']=='web' and payload['dataState']=='final'
        assert payload['dimensions'] in (['date'],['date','page'])
        if len(payload['dimensions'])==2:
            f = payload['dimensionFilterGroups'][0]['filters'][0]
            assert f['dimension']=='page' and f['operator']=='includingRegex'
        return BytesIO(b'{}')
with patch.dict(s['request_rows'].__globals__,{'build_opener':lambda _: Fake()}):
    for flag in [False,True]:
        assert s['request_rows']('test-only',last,last,flag)==[]
`;
  const result = spawnSync('python3',['-B','-c',code,script],{encoding:'utf8',env:{PATH:process.env.PATH}});
  assert.equal(result.status,0,result.stderr);
});

test('recover only a pending bot release, reuse existing deployments and respect a newer main', () => {
  const work = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tiktalk-release-'));
  try {
    const code = String.raw`
git() {
  case "$1" in
    rev-parse) echo abc ;;
    log) if [[ "$3" = --format=%ae ]]; then echo "$AUTHOR"; else echo 'Refresh the selected practice link in the Mandarin directory'; fi ;;
    diff) printf '%s\n' en/mandarin/index.html scripts/search-links.json; if [[ "$OTHER" = yes ]]; then echo index.html; fi ;;
    *) exit 40 ;;
  esac
}
gh() {
  case "$1" in
    run) if [[ -f "$RUNNER_TEMP/issued" ]]; then echo success; else echo "$STATE"; fi ;;
    api) echo "$REMOTE" ;;
    workflow) echo dispatched; touch "$RUNNER_TEMP/issued" ;;
    *) exit 41 ;;
  esac
}
curl() { cp "$PAGE" "$RUNNER_TEMP/live.html"; }
sleep() { exit 42; }
source scripts/search-release.sh "$1"
`;
    function run(action,state,extra={}) {
      fs.rmSync(path.join(work,'issued'), {force:true});
      const output = path.join(work,'output');
      fs.writeFileSync(output,'');
      const child = spawnSync('bash',['-c',code,'ci',action], {cwd:root,encoding:'utf8',env:{
        PATH:process.env.PATH, RUNNER_TEMP:work, GITHUB_OUTPUT:output,
        PAGE:'en/mandarin/index.html', AUTHOR:'41898282+github-actions[bot]@users.noreply.github.com',
        OTHER:'no', STATE:state, GITHUB_REPOSITORY:'example/website', REMOTE:'abc', ...extra
      }});
      child.stdout += fs.readFileSync(output,'utf8');
      return child;
    }
    const resume = run('check','failure');
    assert.equal(resume.status,0,resume.stderr);
    assert.equal(resume.stdout.trim(),'page=en/mandarin/index.html');
    for (const args of [['success'],['failure',{AUTHOR:'human'}],['missing',{OTHER:'yes'}]]) {
      const noop = run('check',...args);
      assert.equal(noop.status,0,noop.stderr);
      assert.equal(noop.stdout,'');
    }
    for (const state of ['missing','failure','success']) {
      const result = run('publish',state);
      assert.equal(result.status,0,result.stderr);
      assert.equal(result.stdout.includes('dispatched'),state!=='success');
      assert.match(result.stdout,/verified/);
    }
    const advanced = run('publish','missing',{REMOTE:'newer'});
    assert.notEqual(advanced.status,0);
    assert.doesNotMatch(advanced.stdout,/dispatched/);
  } finally {
    fs.rmSync(work,{recursive:true,force:true});
  }
});
