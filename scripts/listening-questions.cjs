// Two full captions. The situations are examples, not recordings of a dialogue.
const {clips} = require('./watch-catalog.cjs');
function line(id,word,pinyin,en,ar) {
  const clip=clips.find(c=>c.id===id);
  const cue=clip.cues.find(c=>c[2].replace(/[？！。]+$/u,'')===word);
  if (!cue) throw Error('Missing whole caption for '+word+' in '+id);
  return {word,pinyin,en,ar,video:{id,start:cue[0],end:cue[1],teach:clip.teach}};
}
module.exports = [
  {
    slug:'ni-hao', key:'greeting',
    title:{en:'How do I reply to ni hao? What if I’m on the phone?',ar:'كيف أردّ على «ني هاو»؟ وماذا أقول على الهاتف؟'},
    answer:{
      en:'If a new neighbor says 你好, say 你好 back. When the phone rings, try 喂？ and pause for the caller. You can also put them together and say 喂，你好。',
      ar:'إذا حيّاك جار جديد بعبارة «你好»، فردّ عليه بالتحيّة نفسها. وعند الردّ على الهاتف قل «喂؟» وانتظر كلام المتّصل. ويمكنك الجمع بينهما بقول «喂，你好» أي «ألو، مرحبًا».'
    },
    pair:[line('E03','你好','nǐ hǎo','Meeting someone','عند اللقاء'),line('E01','喂','wéi','Picking up the phone','عند الردّ على الهاتف')]
  },{
    slug:'ni-hao-ma',key:'wellbeing',
    title:{en:'How do I answer ni hao ma in Chinese?',ar:'كيف أردّ على سؤال «كيف حالك؟» بالصينية؟'},
    answer:{
      en:'If you’re doing well, say 我很好. Listen for the extra ma at the end of 你好吗. Without it, 你好 is just a greeting and you can say 你好 back.',
      ar:'إذا كنت بخير، فقل «我很好». استمع إلى المقطع الأخير «ما» في «你好吗». إذا سمعت «你好» وحدها فهي تحيّة، ويكفي أن تردّ بالتحيّة نفسها.'
    },
    pair:[line('C09','你好吗','nǐ hǎo ma','How are you?','كيف حالك؟'),line('C09','我很好','wǒ hěn hǎo','I’m doing well.','أنا بخير.')]
  },{
    slug:'bu-ke-qi',key:'thanks',
    title:{en:'How do I reply to xie xie in Chinese?',ar:'كيف أردّ على «شكرًا» بالصينية؟'},
    answer:{
      en:'Say 不客气 when someone thanks you. Imagine passing a friend their keys. They say 谢谢 and you answer 不客气. If you say 谢谢你, you’re thanking them in return.',
      ar:'إذا قال لك أحدهم «谢谢»، فقل «不客气» أي «عفوًا». تخيّل أنّك أعدت لصديقك مفاتيحه فشكرك. أمّا إذا قلت «谢谢你» فأنت تشكره بدورك. وللسؤال بأدب، مثل «عفوًا، أين المحطّة؟»، ابدأ بعبارة «请问».'
    },
    pair:[line('C02','谢谢','xièxie','Thank you.','شكرًا.'),line('C02','不客气','bú kèqi','You’re welcome.','عفوًا.')]
  }
];
