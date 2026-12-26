const assert=require('node:assert/strict');
const test=require('node:test');
const {get}=require('../pronunciation-tips.js');
require('../quran-readings.js');
require('../quran-catalog.js');
require('../quran-reels.js');
const scripts={en:/[a-z]/i,zh:/\p{Script=Han}/u,ar:/\p{Script=Arabic}/u};

test('Opening recitations keep the exact teaching transliteration in each UI',()=>{
  for(const [id,a,b] of [['94',5,6],['20',25,28],['27',13,14]]){
    for(let n=a;n<=b;n++){
      const line=globalThis.QuranCatalog.find(c=>c.id===id).cues.find(c=>c.n===n);
      const words=line.ar.split(/\s+/);
      const tokens=globalThis.QuranReadings[id][n-1][0].split('|');
      assert.equal(words.length,tokens.length);
      for(const [ui,script] of Object.entries(scripts))tokens.forEach((latin,i)=>{
        const tip=get('ar',words[i],latin,ui);
        assert.match(tip.hint,script);
        assert.ok(tip.practice.includes(latin.replace(/,$/,'')));
      });
    }
  }
});
test('Arabic points to a sound in the actual word, handling joins, length, dialect and separate t + h',()=>{
  assert.match(get('ar','فَإِنَّ','','zh').hint,/鼻音/);
  assert.match(get('ar','مَعَ','maʿa','zh').hint,/喉/);
  assert.match(get('ar','يُسْرًا','yusrā','zh').hint,/拉长/);
  assert.match(get('ar','قَالَ','Qāla','zh',0).hint,/舌后/);
  assert.match(get('ar','قَالَ','Qāla','zh',.4).hint,/拉长/);
  assert.match(get('ar','النَّاسِ','n-nās','en').hint,/nasal/);
  assert.match(get('ar','يلا','yal · la','en').hint,/doubled/);
  assert.equal(get('ar','قهوة','gah · we','zh').practice,'gah · we');
  assert.doesNotMatch(get('ar','جَاءَتْهُمْ','jāʾathum','zh',.65).hint,/th/);
});
test('English and Chinese provide actionable, localized drills without inferring a diagnosis',()=>{
  assert.match(get('en','hate.','','zh').practice,/day/);
  assert.match(get('en','Heat','','zh').practice,/see/);
  assert.match(get('en','fill','','zh').practice,/sit/);
  assert.match(get('en','feel','','zh').practice,/see/);
  assert.match(get('en','salmon,','','en').hint,/silent/);
  assert.match(get('zh','你好','Nǐ hǎo','en').hint,/third tones/);
  assert.match(get('zh','谢谢','Xièxie','zh').hint,/轻/);
  assert.match(get('zh','鱼','Yú','en').hint,/round/);
  assert.match(get('zh','喂','Wéi','zh').hint,/上扬/);
  assert.match(get('zh','吗','ma5','zh').hint,/轻声/);
  assert.match(get('zh','明天','Míngtiān','zh',1).practice,/ā/);
  for(const ui of Object.keys(scripts)){
    const {hint,practice}=get('ar',null,undefined,ui,NaN);
    assert.match(hint,scripts[ui]);
    assert.ok(practice);
  }
});
