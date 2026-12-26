// Rebuild from https://opendua.org/v0.0.5/catalogue.json with
// node scripts/reels/dua-readings.cjs /path/to/catalogue.json [--check]
// Reads catalogue metadata only. No audio processing or network access.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const source=fs.readFileSync(process.argv[2]);
assert.equal(createHash('sha256').update(source).digest('hex'),'3178b3d06c4248e25454f762b36814480c40c34a76558542e756eeab3c3d15f8');
const upstream=JSON.parse(source);
assert.equal(upstream.dataVersion,'0.0.5');
const base=path.resolve(__dirname,'../..');
require(path.join(base,'quran-catalog.js'));
require(path.join(base,'quran-reels.js'));

// Repairs are tied to the pinned entry, never inferred from other invocations.
// Some partly vocalized source words lost a long vowel in the Latin reading.
const repairs={
  3:[[' ly ',' lī ']],
  6:[['ka-sawtanīhi','kasawtanīhi']],
  15:[['Subḥnaka','Subḥānaka'],['atwbu','atūbu']],
  21:[['aṣ-ṣlātu','aṣ-ṣalātu']],
  28:[['Subḥnaka','Subḥānaka'],['tabraka','tabāraka']],
  39:[['ka-thyran','kathīran'],['mubrakan','mubārakan']],
  59:[['ʿibdatik','ʿibādatik']],
  73:[['nfiʿan','nāfiʿan']],
  86:[['as-smāʾi','as-samāʾi']],
  87:[['ṣallā llāh ','ṣallā llāhu '],['nabīā','nabiyyā']],
  88:[['astaghythu','astaghīthu']],
  94:[['ka-li-mātih','kalimātih']],
  97:[['ka-li-māti','kalimāti']],
  108:[['ka-fānā','kafānā']],
  112:[['qahhru','qahhāru'],['ʿazyzu','ʿazīzu']],
  113:[['ka-li-māti','kalimāti'],['shayṭīni','shayāṭīni']],
  124:[['ẓlimīn','ẓālimīn']],
  128:[['Ḥasbun allāhu','Ḥasbunā llāhu']],
  135:[['ʾwwalu','ʾawwalu'],['ẓhiru','ẓāhiru'],['bṭinu','bāṭinu']],
  146:[['ka-li-māti','kalimāti']],
  147:[['bʾsa','baʾsa']],
  148:[['ʿaẓyma','ʿaẓīma'],['yashfyak','yashfiyak']],
  154:[['khayrā minhā','khayran minhā']],
  168:[['malāʾiktu','malāʾikatu']],
  177:[['wa siʿat','wasiʿat']],
  211:[['wa dāʾiʿuh','wadāʾiʿuh']],
  213:[['ḥaythu m kunt','ḥaythu mā kunt']],
  215:[['ṣḥibnā','ṣāḥibnā']],
  250:[['ʿaẓyma','ʿaẓīma'],['qayywumu','qayyūmu']],
  256:[['subḥna','subḥāna']]
};

// Chinese study paraphrases, prepared from the Arabic with the OpenDua English
// meanings as a cross-check. Repetition instructions are not part of the reading.
const meanings={
  1:'一切赞颂全归真主。祂使我们在死后复生，我们复起后将归于祂。',
  3:'一切赞颂全归真主。祂赐我健康，让我的灵魂归来，又让我能够记念祂。',
  6:'真主啊，赞颂全归你。你给我穿上这件衣服，求你赐我这件衣服和它的用途带来的益处，护我远离其中的害处。',
  14:'真主啊，求你让我成为常向你忏悔、常保洁净的人。',
  15:'真主啊，赞你超绝，我赞颂你。我作证，除你外，绝无应受崇拜者。我求你饶恕，并向你忏悔。',
  16:'奉真主之名，我托靠真主。一切能力和力量都来自真主。',
  17:'真主啊，求你护佑我，免得我走迷或被人引入迷途，失足或被绊倒，欺压人或受人欺压，愚昧待人或被人愚昧对待。',
  21:'奉真主之名，愿真主赐福使者，使他平安。真主啊，求你赐我恩惠，护我远离被驱逐的恶魔。',
  22:'一切能力和力量都来自真主。',
  28:'真主啊，赞你超绝，我赞颂你。你的尊名充满吉庆，你的威严崇高，除你外，绝无应受崇拜者。',
  34:'真主啊，我们的主啊，赞你超绝，我赞颂你。真主啊，求你饶恕我。',
  39:'我们的主啊，一切赞颂全归你。愿这赞颂丰盛、纯美，充满吉庆。',
  46:'真主啊，求你饶恕我一切罪过，无论大小、先后、公开或隐秘。',
  49:'真主啊，求你饶恕我、慈悯我、引导我，弥补我的不足，赐我健康和给养，提升我的品级。',
  59:'真主啊，求你帮助我记念你、感谢你，好好地崇拜你。',
  61:'真主啊，求你赐我乐园，护我远离火狱。',
  73:'真主啊，求你赐我有益的知识、纯美的给养和蒙你接纳的善行。',
  83:'有真主我就满足了。除祂外，绝无应受崇拜者。我托靠祂，祂是伟大宝座的主。',
  86:'奉真主之名。凭祂的尊名，天地间没有什么能造成伤害。祂是全听的、全知的。',
  87:'我喜悦真主为主，伊斯兰为教，穆罕默德为先知。愿真主赐福先知，使他平安。',
  88:'永生、自立、维护万物的主啊，我凭你的慈悯求助。求你为我理顺一切事务，莫让我独自应对，哪怕一眨眼。',
  92:'除真主外，绝无应受崇拜者。祂独一无偶，权柄和赞颂全归祂，祂全能于万事。',
  94:'赞真主超绝，我赞颂祂。赞颂之多，犹如祂造物的数目、祂所喜悦的程度、祂宝座的重量和记录祂言辞的墨水。',
  96:'我求真主饶恕，向祂忏悔。',
  97:'我借真主完美的言辞求庇护，免受祂所造之物的伤害。',
  98:'真主啊，求你赐福我们的先知穆罕默德，使他平安。',
  104:'真主啊，在你使众仆人复起的那一天，求你使我免受你的惩罚。',
  105:'真主啊，奉你的名，我死去，也复生。',
  108:'一切赞颂全归真主。祂赐我们饮食，满足我们的所需，给我们安身之处。多少人无人照料、无处栖身啊。',
  112:'除真主外，绝无应受崇拜者。祂是独一的、至强的，是天地及其间万物的主，是万能的、至赦的。',
  113:'我借真主完美的言辞求庇护，免受祂的震怒和惩罚、众仆人的伤害，也免受恶魔的怂恿和侵扰。',
  121:'真主啊，求你护我远离忧虑和悲伤、无力和懒惰、吝啬和怯懦、沉重的债务和他人的压迫。',
  123:'真主啊，我盼望你的慈悯。求你莫让我独自应对，哪怕一眨眼。求你为我理顺一切事务。除你外，绝无应受崇拜者。',
  124:'除你外，绝无应受崇拜者。赞你超绝，我确曾做错了。',
  125:'真主，真主是我的主，我不以任何物配祂。',
  128:'有真主我们就满足了。祂是多么好的托靠者。',
  132:'真主啊，求你以你所意欲的方式护我免受他们的伤害。',
  135:'祂是最先的、最后的、显明的、隐微的。祂全知万物。',
  139:'真主啊，唯有你使之容易的事才容易。只要你意欲，就能化难为易。',
  146:'我为你们俩借真主完美的言辞求庇护，免受一切恶魔、毒虫和恶眼的伤害。',
  147:'别担心。如果真主意欲，愿这场病成为你的净化。',
  148:'我祈求伟大的真主、伟大宝座的主，使你康复。',
  154:'我们属于真主，终将归于祂。真主啊，求你因我的遭遇赏赐我，以更好的补偿我。',
  166:'真主啊，求你赐我这阵风的益处，护我免受它的伤害。',
  168:'赞真主超绝。雷霆赞颂祂，天使也因敬畏祂而赞颂祂。',
  171:'真主啊，求你降雨，滋润你的仆人和牲畜，广施慈悯，让枯死的土地复苏。',
  172:'真主啊，求你降下有益的雨。',
  173:'我们蒙真主的恩惠和慈悯，得到了这场雨。',
  177:'真主啊，你的慈悯包容万物。我凭你的慈悯求你饶恕我。',
  180:'一切赞颂全归真主。祂赐我这份食物，我得到它并非靠自己的能力和力量。',
  182:'真主啊，求你赐福他们所得的给养，饶恕他们，慈悯他们。',
  183:'真主啊，求你赐食物给请我吃饭的人，赐饮水给让我喝水的人。',
  184:'愿封斋的人在你们家开斋，善良的人吃你们的食物，天使为你们祈福。',
  187:'真主啊，求你赐福我们的果实、城市和量粮用的大小量器。',
  190:'愿真主赐福你，为你降下吉庆，使你们二人在美好中结合。',
  193:'我求真主庇护，远离被驱逐的恶魔。',
  195:'我的主啊，求你饶恕我，接纳我的忏悔。你确是常接纳忏悔、至赦的主。',
  201:'愿真主赐福你的家人和财产。',
  211:'我把你们托付给真主。凡托付给祂的，祂绝不使其失落。',
  212:'我把你的信仰、你所受的托付和你行为的结局都交托真主。',
  213:'愿真主赐你敬畏之心，饶恕你的罪过。无论你身在何处，愿祂让你行善顺利。',
  215:'愿听见的人见证我们赞颂真主，赞颂祂赐给我们的恩惠。我们的主啊，求你陪伴我们，厚待我们。我求真主护我远离火狱。',
  233:'真主啊，我应召而来。我应召而来，你独一无偶，我应召而来。一切赞颂、恩典和权柄都归你，你独一无偶。',
  235:'我们的主啊，求你赐我们今世的美好、后世的美好，护我们免受火狱的惩罚。',
  250:'我求伟大的真主饶恕。除祂外，绝无应受崇拜者。祂永生、自立、维护万物，我向祂忏悔。',
  256:'赞真主超绝，我赞颂祂。赞伟大的真主超绝。',
  257:'赞真主超绝，一切赞颂全归真主。除真主外，绝无应受崇拜者。真主至大。'
};

const prayers=globalThis.QuranCatalog.filter(x=>x.kind==='dua').sort((a,b)=>a.id.localeCompare(b.id));
const latin={},zh={},en={};
assert.equal(prayers.length,Object.keys(meanings).length);
for(const x of prayers){
  const num=Number(x.id.slice(3));
  const entries=upstream.entries.filter(e=>e.collectionId==='hisn-al-muslim'&&e.slug===x.slug&&Number(e.sourceReference)===num);
  assert.equal(entries.length,1,x.id);
  const steps=entries[0].variations.flatMap(v=>v.steps).filter(s=>s.type==='recitation'&&s.recordings.some(r=>r.url.endsWith('/'+x.id+'.mp3')));
  assert.equal(steps.length,1,x.id);
  assert.equal(x.cues.length,1,x.id);
  const c=x.cues[0];
  const items=steps[0].items.filter(i=>i.dua.arabic===c.ar);
  assert.equal(items.length,1,x.id);
  let text=items[0].dua.transliteration;
  for(const [from,to] of repairs[num]||[]){
    assert.ok(text.includes(from),x.id+' '+from);
    text=text.replace(from,to);
  }
  // Arabic و is attached. Preserve word boundaries for small-screen wrapping.
  text=text.replaceAll(' wa ',' wa-');
  assert.equal(text.split(/\s+/).length,c.ar.trim().split(/\s+/).length,x.id);
  assert.match(text,/^[\p{Script=Latin}ʿʾ ,:-]+$/u,x.id);
  assert.ok(meanings[num],x.id);
  latin[x.id]={[c.n]:text};
  zh[x.id]={[c.n]:meanings[num]};
  // Retain the OpenDua English translation. Remove the non-recited note after
  // 148 and fix two occurrences of 'angles' and the possessive pronoun in 166.
  let english=items[0].dua.translation;
  if(num===148)english=english.split('’. 7times')[0]+'.';
  if(num===168||num===184)english=english.replace('angles','angels');
  if(num===166)english=english.replaceAll('it’s','its');
  assert.ok(english&&!/[<>&]|7times/.test(english),x.id);
  en[x.id]={[c.n]:english};
}

const header=`/*
OpenDua dataset v0.0.5 (https://opendua.org), by Ihsan Labs at the Human Development Fund. Based on Hisn al-Muslim by Sa'id ibn Ali ibn Wahf al-Qahtani. OpenDua editorial text, dataset structure and the recitation by Muhammad Jumah are licensed CC BY 4.0. OpenDua makes no ownership claim over the underlying religious texts.
https://opendua.org/licence/data • https://creativecommons.org/licenses/by/4.0/
Source https://opendua.org/v0.0.5/catalogue.json
Adapted by tiktalk. Latin readings include vowel and spacing edits. Chinese study meanings are editorial paraphrases. English has minor corrections and omits a repetition note. No endorsement implied.
Generated by scripts/reels/dua-readings.cjs.
*/
`;
const write=(name,data)=>'globalThis.'+name+'={\n'+Object.entries(data).map(([key,value])=>'  '+JSON.stringify(key)+':'+JSON.stringify(value)).join(',\n')+'\n};\n';
const output=header+write('QuranDuaLatin',latin)+write('QuranDuaZh',zh)+write('QuranDuaEn',en);
const target=path.join(base,'quran-dua-latin.js');
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(target,'utf8'),output);
else fs.writeFileSync(target,output);
console.log(prayers.length+' source-matched dua readings and bilingual study meanings');
