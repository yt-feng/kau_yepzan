(function(root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(require('./learning-core.js'));
  else root.ChinesePractice=factory(root.LearningCore);
})(globalThis, C=>{
  'use strict';
  const KEY='tiktalk.chinese.v1';
  const captions=['ar','en','both','off'];
  const topics=['daily','food','work','culture','sounds'];
  // Level, subject, skills, plausible alternatives and a new situation.
  // Teaching tags describe the selected excerpt, not the creator's whole channel.
  const lessons={
    C01:[1,'daily','conversation listening',['我明白了','我很好'],['Someone asks where the hotel is. You don’t know. What do you say?','对方问酒店在哪儿，你不清楚。怎么回答？','سألك شخص عن موقع الفندق ولا تعرفه. ماذا تقول؟']],
    C02:[2,'daily','conversation vocabulary',['便宜一点儿','我要这个'],['You want to know the price of a scarf. What do you ask?','想知道一条围巾的价格，怎么问？','تريد معرفة سعر وشاح. ماذا تسأل؟']],
    C03:[1,'daily','conversation listening',['不够','再来一点'],['A friend is pouring tea. Your cup is full. What do you say?','朋友给你倒茶，杯子满了，怎么说？','صديقك يصبّ الشاي وامتلأ كوبك. ماذا تقول؟']],
    C04:[1,'daily','conversation',['晚上好','明天见'],['It’s 8 a.m. Greet a classmate.','早上八点遇到同学，怎么打招呼？','الساعة الثامنة صباحًا. كيف تحيّي زميلك؟']],
    C05:[1,'food','listening vocabulary',['鸡','肉'],['You want the seafood option. Which word should you look for?','你想点海鲜，菜单上找哪个字？','تريد طبقًا بحريًا. أي كلمة تبحث عنها في القائمة؟']],
    C06:[3,'work','conversation listening',['没问题','不客气'],['Your colleague stayed late to help. Acknowledge their effort.','同事加班帮了你，怎么感谢他的付出？','بقي زميلك لوقت متأخر ليساعدك. كيف تشكره على جهده؟']],
    C07:[1,'work','listening vocabulary',['纸','书'],['You need to sign a form. Ask to borrow what you write with.','你要签字，想借一件书写工具。该借什么？','تحتاج إلى توقيع استمارة. ما الأداة التي تستعيرها للكتابة؟']],
    C08:[2,'daily','conversation listening',['早上好','好久不见'],['Class just ended. Say you’ll see everyone next time.','下课了，怎么和同学约好下回再见？','انتهى الدرس. كيف تودّع زملاءك على أمل اللقاء في المرة المقبلة؟']],
    C09:[1,'daily','conversation',['我很好','你在哪儿？'],['Check how your friend is doing. What do you ask?','想问候朋友最近过得怎样，怎么说？','تريد الاطمئنان على صديقك. ماذا تسأل؟']],
    C10:[1,'daily','conversation',['给我','给他'],['You hand a friend their ticket. What do you say?','把车票递给朋友时，你会说什么？','تناول صديقك تذكرته. ماذا تقول له؟']],
    C11:[1,'food','vocabulary conversation',['午饭','晚饭'],['Which meal does the hotel serve at 7 a.m.?','酒店早上七点提供的是哪顿饭？','أي وجبة يقدّمها الفندق في السابعة صباحًا؟']],
    C12:[2,'work','vocabulary listening',['人','机器'],['A machine delivers a drink to your hotel room by itself. What do you call this helper?','自动把饮料送到你房门口的智能助手叫什么？','آلة ذكية توصل مشروبك إلى غرفتك بنفسها. ما اسم هذا المساعد الآلي؟']],
    C13:[2,'culture','vocabulary listening',['电影','医院'],['You bought tickets for a film. Where will you watch it?','买了电影票，你要去哪里看电影？','اشتريت تذاكر لفيلم. أين ستشاهده؟']],
    C14:[3,'daily','vocabulary listening',['服装店','咖啡店'],['Which shop offers haircuts and beauty treatments?','想剪头发、做美容，应该去哪家店？','أين يمكنك قصّ الشعر والحصول على خدمات التجميل؟']],
    C15:[1,'daily','conversation',['没关系','不客气'],['You step on someone’s foot by accident. What do you say?','不小心踩了别人的脚，怎么说？','دُست على قدم أحدهم بالخطأ. ماذا تقول؟']],
    C16:[1,'sounds','listening conversation',['怎么办？','为什么？'],['A friend says they won a prize. Ask if it’s true.','朋友说自己中奖了，你有点不敢相信。怎么确认？','يقول صديقك إنّه فاز بجائزة. كيف تسأله إن كان ذلك صحيحًا؟']],
    C17:[1,'culture','conversation vocabulary',['我去中国','我在中国'],['Tell a friend how much you love China.','怎么向朋友表达对中国的喜爱？','كيف تعبّر لصديقك عن حبك للصين؟']],
    C18:[2,'daily','conversation listening',['你好吗？','你多高？'],['You are talking to a child. Ask their age.','想问小朋友的年龄，怎么说？','تحدّثت إلى طفل. كيف تسأله عن عمره؟']],
    C19:[1,'work','conversation vocabulary',['有问题','不知道'],['A colleague asks for help. Tell them it’s no problem.','同事请你帮忙，你很爽快地答应。怎么说？','طلب زميلك مساعدة. كيف تقول إنّه لا توجد مشكلة؟']],
    C20:[1,'sounds','vocabulary listening',['妹妹','哥哥'],['Which word means a sister older than you?','比你年长的女性手足怎么称呼？','ما الكلمة التي تعني أختك الأكبر منك؟']]
  };
  const optionReadings={
    C01:['Wǒ míngbai le','Wǒ hěn hǎo'], C02:['Piányi yìdiǎnr','Wǒ yào zhège'],
    C03:['Bú gòu','Zài lái yìdiǎn'], C04:['Wǎnshang hǎo','Míngtiān jiàn'],
    C05:['Jī','Ròu'], C06:['Méi wèntí','Bú kèqi'],
    C07:['Zhǐ','Shū'], C08:['Zǎoshang hǎo','Hǎojiǔ bú jiàn'],
    C09:['Wǒ hěn hǎo','Nǐ zài nǎr?'], C10:['Gěi wǒ','Gěi tā'],
    C11:['Wǔfàn','Wǎnfàn'], C12:['Rén','Jīqì'],
    C13:['Diànyǐng','Yīyuàn'], C14:['Fúzhuāngdiàn','Kāfēidiàn'],
    C15:['Méi guānxi','Bú kèqi'], C16:['Zěnme bàn?','Wèishénme?'],
    C17:['Wǒ qù Zhōngguó','Wǒ zài Zhōngguó'], C18:['Nǐ hǎo ma?','Nǐ duō gāo?'],
    C19:['Yǒu wèntí','Bù zhīdào'], C20:['Mèimei','Gēge']
  };
  function catalog(raw) {
    return raw.filter(x=>Object.hasOwn(lessons,x.id)).map(clip=>{
      const [level,topic,skills,alternatives,situation]=lessons[clip.id];
      return {...clip,level,topic,skills:skills.split(' '),course:'zh',answers:[clip.zh,...alternatives],readings:[clip.pinyin,...optionReadings[clip.id]],correctIndex:0,situation};
    });
  }
  function read(storage,lang) {
    let raw;
    try {raw=JSON.parse(storage.getItem(KEY));} catch { /* Use defaults. */ }
    const state=C.normalize(raw);
    if(!Array.isArray(raw?.topics) || !raw.topics.some(t=>topics.includes(t))) state.topics=topics.slice();
    state.captions=captions.includes(raw?.captions)?raw.captions:(lang==='ar'?'ar':'en');
    state.pinyin=raw?.pinyin!==false;
    return state;
  }
  function save(storage,state) {
    try {storage.setItem(KEY,JSON.stringify(state));return true;} catch {return false;}
  }
  function cueAt(item,seconds) {
    return item.cues.find(c=>c[0]<=seconds && seconds<c[1]);
  }
  function lines(cue,mode) {
    if (!cue || mode==='off') return [];
    const result=[['zh',cue[2]]];
    if(mode==='en'||mode==='both') result.push(['en',cue[3]]);
    if(mode==='ar'||mode==='both') result.push(['ar',cue[4]]);
    return result;
  }
  return {KEY,captions,topics,catalog,read,save,cueAt,lines};
});
