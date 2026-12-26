const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../music-core.js');

test('piano lesson links reject invalid pieces, bars and modes', () => {
  const read = query => core.readLesson(new URLSearchParams(query));
  const first = {song:'lake',mode:'melody',bar:1};
  for (const params of ['','song=constructor&bar=-1&mode=game','bar=2.2','bar=6','bar=hello']) {
    assert.deepEqual(read(params),first);
  }
  assert.deepEqual(read('song=path&bar=7&mode=ear&lang=ar'),{song:'path',mode:'ear',bar:7});
  assert.deepEqual(read('song=path&bar=8&mode=rhythm'),{song:'path',mode:'rhythm',bar:1});
});

test('both original piano performances have local posters and MP4 tracks', () => {
  for (const id of Object.keys(core.songs)) {
    const base = path.join(__dirname,'..','assets','music',id);
    const mp4 = fs.readFileSync(base + '.mp4');
    assert.equal(mp4.toString('ascii',4,8),'ftyp');
    assert.ok(mp4.indexOf('moov') < mp4.indexOf('mdat'));
    assert.ok(mp4.includes('avc1') && mp4.includes('mp4a'));
    assert.equal(fs.readFileSync(base + '.jpg').readUInt16BE(),0xffd8);
  }
});

test('every melody fits its touch keyboard and maps one shortcut per note', () => {
  assert.equal(core.label(69),'A4');
  assert.equal(core.label(78),'F♯5');
  const ids = new Set();
  for (const [id, song] of Object.entries(core.songs)) {
    for (const [i, notes] of song.bars.entries()) {
      const {keys, whiteCount} = core.keyboard(notes);
      assert.ok(whiteCount >= 7 && whiteCount <= 8);
      assert.equal(keys.filter(key=>!key.sharp).length,whiteCount);
      assert.ok(keys.every((key,i) => key.shortcut && (!i || key.key===keys[i-1].key+1)));
      assert.equal(new Set(keys.map(key=>key.shortcut)).size,keys.length);
      assert.equal(notes[0][0],0);
      for (const [n,[beat, pitch]] of notes.entries()) {
        assert.ok(keys.some(key=>key.key===pitch));
        assert.ok(beat < 4 && (!n || beat > notes[n-1][0]));
      }
      for (const mode of core.modes) ids.add(core.keyFor(id,mode,i+1));
    }
  }
  assert.equal(ids.size,36);
});

test('rhythm is anchored to the first tap and judges syncopation at both speeds', () => {
  for (const [song, {bars}] of Object.entries(core.songs)) {
    for (const notes of bars) {
      for (const rate of [.75,1]) {
        const ms = core.beatMs(song,rate);
        const onsets = notes.map(([time]) => 45678 + time * ms);
        assert.ok(core.rhythm(notes,onsets,ms).ok);
        assert.ok(core.rhythm(notes,onsets.map((t,i)=>t + 30*(i%2)),ms).ok);
        assert.equal(core.rhythm(notes,onsets.slice(0,-1),ms),null);
        assert.equal(core.rhythm(notes,onsets.map(()=>0),ms).ok,false);
        const early = core.rhythm(notes,onsets.map((t,i)=>i===1 ? t-320 : t),ms);
        assert.equal(early.ok, false);
        assert.equal(early.index, 1);
        assert.equal(Math.round(early.worst), -320);
      }
    }
  }
});

test('film time maps to the matching bar and excludes the sustained coda', () => {
  assert.equal(core.barAt('lake', 0), 1);
  assert.equal(core.barAt('lake', 2.39), 1);
  assert.equal(core.barAt('lake', 2.4), 2);
  assert.equal(core.barAt('lake', 12), null);
  assert.equal(core.barAt('path', 14), 7);
  assert.equal(core.barAt('path', 16), null);
});

test('resume uses the first unplayed bar for each piece and mode', () => {
  const solved = new Set(['lake-melody-1','lake-melody-3']);
  assert.equal(core.resumeBar('lake','melody',solved),2);
  assert.equal(core.resumeBar('lake','ear',solved),1);
  assert.equal(core.resumeBar('path','melody',solved),1);
  for (let i = 1; i <= 5; i++) solved.add('lake-melody-' + i);
  assert.equal(core.resumeBar('lake','melody',solved),1);
});
