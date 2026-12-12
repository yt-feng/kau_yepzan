// CC-CEDICT with HSK ranking. See assets/dictionary/NOTICE.txt for attribution.
// Calling load() is the only operation that needs the network. No query leaves
// the page. The same instance services the reader, lookup and word review.
(function (root) {
  'use strict';
  const file = 'assets/dictionary/words.txt?v=20261211.1';
  const han = /\p{Script=Han}/u;
  const vowels = /[aeiouü]/gi;
  const marks = ['', '\u0304', '\u0301', '\u030c', '\u0300', ''];
  // English queries such as "you", "he" and "chili" are also unmarked
  // pinyin. Offer the likely everyday meaning first and keep both readings.
  const leads = new Map(Object.entries({
    you: '你', he: '他', she: '她', it: '它', we: '我们', they: '他们', me: '我',
    my: '我', us: '我们', yes: '是', no: '不', please: '请', thanks: '谢谢',
    'thank you': '谢谢', sorry: '对不起', 'excuse me': '请问', chinese: '中文',
    mandarin: '普通话', english: '英语', 'how much': '多少钱', 'how many': '多少',
    subway: '地铁', metro: '地铁', noodles: '面条', noodle: '面条', spicy: '辣',
    chili: '辣椒', chilli: '辣椒', 'chili pepper': '辣椒', 'chilli pepper': '辣椒',
    photo: '照片', photograph: '照片', picture: '照片', 'take a photo': '拍照',
    rice: '米饭', milk: '牛奶', orange: '橙子', oranges: '橙子', learn: '学习',
    market: '市场', sugar: '糖', friend: '朋友', here: '这里', north: '北',
    right: '右', left: '左', teacher: '老师', 'good night': '晚安'
  }));
  let data, pending;

  function pinyin(numeric) {
    return numeric.replace(/([a-z:]+)([1-5])/gi, (_, syllable, tone) => {
      const s = syllable.replace(/u:/g, 'ü').replace(/U:/g, 'Ü');
      // Mark a/e first, then o in ou, otherwise the final vowel (iu, ui).
      const main = s.search(/[ae]|ou/i);
      const at = main < 0 ? s.lastIndexOf((s.match(vowels) || [s[0]]).pop()) : main;
      return (s.slice(0, at + 1) + marks[tone] + s.slice(at + 1)).normalize('NFC');
    }).replace(/ r(?=\s|$)/g, 'r');
  }

  function entry(i) {
    if (i == null) return null;
    const { simple, trad, numeric, level, senses } = data;
    return {
      simplified: simple[i], traditional: trad[i] || simple[i],
      pinyin: pinyin(numeric(i)), hsk: Number(level[i]) || null,
      definitions: senses(i).split('/').map(s => s.replace(/\[([a-z: ]+\d(?:[ a-z:\d]*)?)\]/gi,
        (_, py) => '[' + pinyin(py) + ']'))
    };
  }

  // Numeric pinyin and original-case meanings are needed only on display.
  // Use offsets rather than allocating a quarter million additional strings.
  function column(text, count) {
    const start = new Uint32Array(count + 1);
    let n = 1;
    for (let at = text.indexOf('\t'); at >= 0; at = text.indexOf('\t', at + 1)) {
      start[n++] = at + 1;
    }
    if (n !== count) throw Error('Incomplete dictionary');
    start[n] = text.length + 1;
    return i => text.slice(start[i], start[i + 1] - 1);
  }

  function unpack(text) {
    // The published format uses LF, but local checkouts can have CRLF.
    const cols = text.split(/\r?\n/);
    if (cols.length !== 7 || cols[6] || !/^[0-7]+$/.test(cols[4])) throw Error('Invalid dictionary');
    const level = cols[4], count = level.length;
    const simple = cols[0].split('\t'), trad = cols[1].split('\t'), keys = cols[3].split('\t');
    if ([simple, trad, keys].some(col => col.length !== count)) throw Error('Incomplete dictionary');
    const numeric = column(cols[2], count), senses = column(cols[5], count);
    return { simple, trad, keys, numeric, level, senses, count, rawSenses: cols[5] };
  }

  // Don't allocate the reverse index when only searching in English, or
  // lowercase all the English definitions for a Chinese or tone lookup.
  function ensureIndex() {
    if (data.index) return;
    const { simple, trad, count } = data;
    const index = new Map();
    let longest = 0;
    for (let i = count - 1; i >= 0; i--) {
      index.set(simple[i], i);
      if (trad[i]) index.set(trad[i], i);
      longest = Math.max(longest, simple[i].length, trad[i].length);
    }
    data.index = index;
    data.longest = longest;
  }

  function load() {
    if (!pending) {
      pending = fetch(file)
        .then(res => {
          if (!res.ok) throw Error('Dictionary unavailable (' + res.status + ')');
          return res.text();
        })
        .then(text => { data = unpack(text); return api; })
        .catch(err => { pending = null; throw err; });
    }
    return pending;
  }

  function lookup(word) {
    if (!data) return null;
    ensureIndex();
    return entry(data.index.get(String(word || '').trim()));
  }

  // The raw text always round-trips, including punctuation and supplementary
  // Unicode. Match left-to-right without treating an English "A" as a word.
  function segment(value) {
    const text = String(value ?? '');
    const output = [];
    if (data && han.test(text)) ensureIndex();
    for (let pos = 0; pos < text.length;) {
      let part = String.fromCodePoint(text.codePointAt(pos));
      let match = null;
      if (data && han.test(part)) {
        const max = Math.min(text.length, pos + data.longest);
        for (let end = max; end >= pos + part.length; end--) {
          const i = data.index.get(text.slice(pos, end));
          if (i !== undefined) {
            part = text.slice(pos, end);
            match = entry(i);
            break;
          }
        }
      }
      const prev = output[output.length - 1];
      if (prev && !match && !prev.entry) prev.text += part;
      else output.push({ text: part, entry: match });
      pos += part.length;
    }
    return output;
  }

  function compact(s) {
    return s.toLowerCase().replace(/u:|ü/g, 'v').replace(/[\s·’'\-,]/g, '');
  }

  // Pinyin and English overlap (e.g. "an", "he"). Score whole definitions
  // above incidental matches in descriptions and separate alternatives.
  function meaningRank(text, term) {
    const pos = text.indexOf(term);
    if (pos < 0 || (pos && /[a-z]/.test(text[pos - 1]))) return -1;
    const end = pos + term.length;
    if (/[a-z]/.test(text[end] || '')) return term.length >= 3 && !pos ? 7 : -1;
    const before = text.slice(0, pos);
    const whole = !text[end] || /[;/!?.,]/.test(text[end]) || text.startsWith(' (', end);
    if (!pos || before === 'to ' || /^\([^)]*\) (to )?$/.test(before)) return whole ? 1 : 3;
    if (/(?:\/|; )(to )?$/.test(before)) return whole ? 2 : 4;
    return 6;
  }

  function search(query, limit = 12) {
    const q = String(query ?? '').normalize('NFKC').trim()
      .replace(/[.,!?。]+$/, '').trim().replace(/\s+/g, ' ');
    if (!data || !q || q.length > 256 || !Number.isFinite(limit) || limit < 1) return [];
    const n = Math.min(Math.floor(limit), 100);
    const { simple, trad, numeric, keys, count } = data;
    const ranks = Array.from({length: 8}, () => []);
    const chinese = han.test(q);
    const latin = q.toLowerCase();
    const spelling = compact(latin);
    const base = compact(spelling.normalize('NFD').replace(/u\u0308/g, 'v')
      .replace(/[\u0300\u0301\u0304\u030c1-5]/g, ''));
    const pinyinKey = /^[a-z]+$/.test(base) ? base : '';
    const toned = spelling !== base && !!pinyinKey;
    const englishTerm = !chinese && !toned && /[a-z]/.test(latin) ? latin : '';
    const singular = englishTerm.length >= 5 && /[^s]s$/.test(englishTerm) ? englishTerm.slice(0, -1) : '';
    if (englishTerm && !data.english) data.english = data.rawSenses.toLowerCase().split('\t');
    const preferred = leads.has(englishTerm) ? simple.indexOf(leads.get(englishTerm)) : -1;
    if (preferred >= 0) ranks[0].push(preferred);
    for (let i = 0; i < count; i++) {
      let rank = -1;
      if (i === preferred) continue;
      if (simple[i] === q || trad[i] === q) rank = 0;
      else if (chinese) {
        if (simple[i].startsWith(q) || trad[i].startsWith(q)) rank = 1;
        else if (simple[i].includes(q) || trad[i].includes(q)) rank = 2;
      } else {
        if (pinyinKey && keys[i] === pinyinKey) {
          const same = !toned || compact(numeric(i)) === spelling ||
            compact(pinyin(numeric(i))) === spelling;
          rank = same ? 0 : 4;
        } else if (!toned && pinyinKey && keys[i].startsWith(pinyinKey)) rank = 5;
        if (englishTerm && rank !== 0) {
          let en = meaningRank(data.english[i], englishTerm);
          if (en < 0 && singular) en = meaningRank(data.english[i], singular);
          if (en >= 0 && (rank < 0 || en < rank)) rank = en;
        }
      }
      if (rank >= 0 && ranks[rank].length < n) ranks[rank].push(i);
      if (ranks[0].length >= n) break;
    }
    // An explicit tone must win over homophones. Fall back to unmarked
    // matches only if the requested reading (e.g. sandhi) was absent.
    if (toned && ranks[0].length) return ranks[0].slice(0, n).map(entry);
    return ranks.flat().slice(0, n).map(entry);
  }

  const api = { load, lookup, search, segment, get size() { return data?.count || 0; } };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TikDictionary = api;
})(typeof window === 'undefined' ? null : window);
