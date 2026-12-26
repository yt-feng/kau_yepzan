// Load the same Chinese captions for watch pages and dictionary examples.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const data = {};
for (const file of ['chinese-data.js', 'english-mandarin.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {window:data});
}
const courses = {ar:data.CHINESE_CLIPS, en:data.ENGLISH_MANDARIN};
const clips = Object.entries(courses).flatMap(([teach,items]) => items.map(item => ({...item,teach})));

// The editor chooses the situation. The first exact full question in the
// subtitles supplies its timestamp, even when it is not the clip's headline.
const examples = [
  ['多少钱', 'C02', 'Ask a shopkeeper', 'السؤال عن السعر في المتجر'],
  ['多少钱', 'E02', 'Pronounce the question', 'نطق السؤال'],
  ['多少钱', 'E08', 'Ask about a taxi fare', 'السؤال عن أجرة التاكسي'],
  ['几点', 'E05', 'Ask the time', 'السؤال عن الوقت']
];

function videosFor(word) {
  return examples.filter(([term]) => term === word).map(([,id,en,ar]) => {
    const clip = clips.find(c => c.id === id);
    const cue = clip?.cues.find(c => c[2] === word + '？');
    if (!cue) throw new Error('Missing exact subtitle for ' + word + ' in ' + id);
    return {id, teach:clip.teach, start:cue[0], en, ar};
  });
}

module.exports = {courses, clips, videosFor};
