// Upper voice from the original piano project. Each pair is [beat within
// the bar, MIDI key]. Keep the final sustained chord for the film only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PianoPractice = factory();
})(globalThis, () => {
  'use strict';
  const songs = {
    // piano-hands/examples/make_demo.py, score(), top note of each chord
    lake: { bpm: 100, bars: [
      [[0,71], [1,78], [1.5,76], [2,74], [3.5,71]],
      [[0,69], [1.5,71], [2,73], [3,76], [3.5,73]],
      [[0,74], [1,71], [1.5,74], [2,78], [2.75,76], [3,74]],
      [[0,71], [1,78], [1.5,79], [2,78], [3.5,76]],
      [[0,74], [1,76], [1.5,71], [2,73], [3,69], [3.5,73]]
    ] },
    // examples/make_demo.py, BARS, right hand
    path: { bpm: 116, bars: [
      [[0,78], [1,81], [1.5,76], [2,74], [3,73], [3.5,69]],
      [[0,76], [1.5,73], [2,71], [3,69]],
      [[0,74], [1,78], [1.5,73], [2,74], [3,71], [3.5,69]],
      [[0,71], [1.5,74], [2,69], [3,66], [3.5,69]],
      [[0,74], [0.5,76], [1,78], [2,81], [3.5,78]],
      [[0,79], [1,76], [1.5,74], [2,71], [3.5,74]],
      [[0,73], [1,76], [1.5,81], [2,79], [2.5,78], [3,76], [3.5,73]]
    ] }
  };
  const modes = ['melody','ear','rhythm'];
  const pitchNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const label = key => pitchNames[key % 12] + (Math.floor(key / 12) - 1);
  const black = key => pitchNames[key % 12].length > 1;
  const beatMs = (song, rate) => 60000 / (songs[song].bpm * rate);
  const keyFor = (song, mode, bar) => song + '-' + mode + '-' + bar;

  function barAt(song, seconds) {
    const i = Math.floor(seconds * songs[song].bpm / 240);
    return songs[song].bars[i] ? i + 1 : null;
  }

  function readLesson(query) {
    const song = query.get('song') === 'path' ? 'path' : 'lake';
    const mode = modes.includes(query.get('mode')) ? query.get('mode') : 'melody';
    const bar = Number(query.get('bar'));
    return { song, mode, bar: Number.isInteger(bar) && bar >= 1 && bar <= songs[song].bars.length ? bar : 1 };
  }

  function resumeBar(song, mode, solved) {
    const first = songs[song].bars.findIndex((_,i) => !solved.has(keyFor(song,mode,i + 1)));
    return first < 0 ? 1 : first + 1;
  }

  // A compact range works for touch. Preserve ascending pitch order in RTL.
  function keyboard(notes) {
    const pitches = notes.map(([, key]) => key);
    const low = Math.min(...pitches), high = Math.max(...pitches);
    let left = black(low) ? low - 1 : low;
    let right = black(high) ? high + 1 : high;
    function whites() {
      let total = 0;
      for (let key = left; key <= right; key++) if (!black(key)) total++;
      return total;
    }
    while (whites() < 7) {
      if (low - left <= right - high) left -= black(left - 1) ? 2 : 1;
      else right += black(right + 1) ? 2 : 1;
    }
    const keys = [];
    let whiteCount = 0;
    for (let key = left; key <= right; key++) {
      const sharp = black(key);
      keys.push({
        key, label: label(key), sharp, position: whiteCount,
        shortcut: sharp ? 'WERTYUI'[whiteCount - 1] : 'ASDFGHJK'[whiteCount++]
      });
    }
    return { keys, whiteCount };
  }

  // The first tap starts the learner's clock. Later taps must follow the
  // actual onsets (including dotted notes and syncopation) at the chosen speed.
  function rhythm(notes, taps, ms) {
    if (taps.length !== notes.length || !taps.every(Number.isFinite) || !(ms > 0)) return null;
    const errors = taps.map((time, i) => time - taps[0] - notes[i][0] * ms);
    const worst = errors.reduce((a,b) => Math.abs(a) >= Math.abs(b) ? a : b);
    const ordered = taps.every((time,i) => !i || time > taps[i-1]);
    const tolerance = Math.min(245, ms * 0.31);
    return { ok: ordered && Math.abs(worst) <= tolerance, worst, index: errors.indexOf(worst) };
  }

  return { songs, modes, label, readLesson, resumeBar, keyFor, beatMs, barAt, keyboard, rhythm };
});
