// Resolve cuts on the course page, after its own media catalog has loaded.
// Prompts follow the UI. Comprehension answers follow the teaching language.
window.TikPlacementItems = function (course, teach) {
  'use strict';
  const {tr} = window.tiktalk;
  const meaning = (en, zh, ar) => ({en, zh, ar}[teach] || tr(en, zh, ar));
  const heard = tr('What did you hear?', '你听到了哪一句？', 'أي عبارة سمعت؟');

  if (course === 'quran') {
    // A recording can span several chapters and include an introductory cue.
    function verse(chapter, n, prompt, options, correct) {
      const track = window.QuranCatalog.find(item => item.id === chapter);
      const cue = track.cues.find(item => item.n === n);
      return {id: chapter + ':' + n, audio: track.audio, from: cue.start, to: cue.end, prompt, options, correct};
    }
    return [
      verse('112', 1, tr('Which word comes first?', '开头听到了哪个词？', 'ما أول كلمة سمعتها؟'),
        ['Min · مِنْ', 'Qul · قُلْ', 'Lam · لَمْ'], 1),
      verse('113', 1, tr('Which ending did you hear?', '结尾听到了哪个音？', 'بأي كلمة انتهت الآية؟'),
        ['n-nās · النَّاسِ', 'l-khannās · الْخَنَّاسِ', 'l-falaq · الْفَلَقِ'], 2),
      verse('1', 6, tr('What are we asking for?', '这句祈求的是什么？', 'ماذا نطلب في هذه الآية؟'), [
        meaning('Guidance to the straight path', '指引我们走上正路', 'الهداية إلى الصراط المستقيم'),
        meaning('Forgiveness for our sins', '宽恕我们的过错', 'مغفرة الذنوب'),
        meaning('Protection from harm', '保护我们免受伤害', 'الحماية من الأذى')
      ], 0),
      verse('97', 3, tr('What length of time is mentioned?', '末尾提到了多长时间？', 'ما المدة المذكورة في آخر الآية؟'), [
        meaning('A thousand years', '一千年', 'ألف سنة'),
        meaning('A thousand months', '一千个月', 'ألف شهر'),
        meaning('A thousand days', '一千天', 'ألف يوم')
      ], 1),
      verse('1', 5, tr('Which two actions are mentioned, in order?', '按先后顺序，这句提到了哪两件事？', 'ما الفعلان المذكوران بالترتيب؟'), [
        meaning('Ask for help, then worship', '先求助，再崇拜', 'الاستعانة ثم العبادة'),
        meaning('Praise, then ask for help', '先赞颂，再求助', 'الحمد ثم الاستعانة'),
        meaning('Worship, then ask for help', '先崇拜，再求助', 'العبادة ثم الاستعانة')
      ], 2)
    ];
  }

  if (course === 'arabic') {
    function clip(id, prompt, options, correct) {
      const cut = window.ArabicShorts.find(item => item.id === id);
      return {id, audio: 'assets/arabic/shorts/' + id + '.mp4', from: cut.start, to: cut.end, prompt, options, correct};
    }
    return [
      clip('D02', heard, ['Marḥaba · مرحبا', 'Shukran · شكراً', 'Yalla · يلا'], 1),
      clip('D17', tr('When would you use this greeting?', '这句问候适合什么时候说？', 'متى تُستخدم هذه التحية؟'), [
        meaning('In the morning', '早上', 'في الصباح'),
        meaning('At noon', '中午', 'عند الظهر'),
        meaning('In the evening', '晚上', 'في المساء')
      ], 0),
      clip('D19', tr('How does the speaker feel?', '说话的人感觉怎么样？', 'بماذا يشعر المتحدث؟'), [
        meaning('Hungry', '饿了', 'بالجوع'),
        meaning('Tired', '累了', 'بالتعب'),
        meaning('Thirsty', '渴了', 'بالعطش')
      ], 2),
      clip('D23', tr('What is the speaker asking about?', '对方在问你的什么信息？', 'عمّ يسألك المتحدث؟'), [
        meaning('Your age', '年龄', 'عمرك'),
        meaning('Your name', '名字', 'اسمك'),
        meaning('Your job', '职业', 'مهنتك')
      ], 1),
      clip('D25', tr('What does the speaker mean?', '说话的人想表达什么？', 'ماذا يقصد المتحدث؟'), [
        meaning('I want to drink water.', '我想喝水。', 'أريد أن أشرب الماء.'),
        meaning('I already drank water.', '我已经喝过水了。', 'شربت الماء بالفعل.'),
        meaning('I don’t want water.', '我不想喝水。', 'لا أريد شرب الماء.')
      ], 0)
    ];
  }

  // These lesson tracks contain just the phrase, without the video explanation.
  function phrase(id, prompt, options, correct) {
    const folder = course === 'zh' ? 'chinese' : 'listening';
    return {id, audio: 'assets/' + folder + '/' + id + '.mp3', from: 0, to: null, prompt, options, correct};
  }
  if (course === 'zh') {
    return [
      phrase('E06', heard, ['Xièxie nǐ · 谢谢你', 'Duìbuqǐ · 对不起', 'Bú kèqi · 不客气'], 0),
      phrase('E04', tr('Which taste is the speaker asking about?', '对方问的是哪种味道？', 'عن أي مذاق يسأل المتحدث؟'), [
        meaning('Sweet', '甜', 'حلو'),
        meaning('Salty', '咸', 'مالح'),
        meaning('Spicy', '辣', 'حار')
      ], 2),
      phrase('E10', tr('What does the speaker avoid eating?', '说话的人不吃什么？', 'ما الطعام الذي لا يأكله المتحدث؟'), [
        meaning('Eggs', '鸡蛋', 'البيض'),
        meaning('Meat', '肉', 'اللحم'),
        meaning('Rice', '米饭', 'الأرز')
      ], 1),
      phrase('E08', tr('What should the driver do?', '司机应该怎么做？', 'ماذا على السائق أن يفعل؟'), [
        meaning('Stop here', '在这里停车', 'يتوقف هنا'),
        meaning('Keep going', '继续往前开', 'يواصل السير'),
        meaning('Turn around', '掉头', 'يستدير')
      ], 0),
      phrase('E19', tr('What should you send in reply?', '听完这句话，你该发给对方什么？', 'ماذا ترسل ردًا على هذا الطلب؟'), [
        meaning('A receipt', '收据', 'إيصالًا'),
        meaning('A catalogue', '产品目录', 'كتالوجًا'),
        meaning('A price quote', '报价单', 'عرض سعر')
      ], 2)
    ];
  }
  if (course === 'en') {
    return [
      phrase('A017', heard, ['The shop is closed.', 'The shop is empty.', 'The shop is open.'], 2),
      phrase('A025', tr('How does the other person look?', '对方看起来怎么样？', 'كيف يبدو الشخص الآخر؟'), [
        meaning('Tired', '很累', 'متعبًا'),
        meaning('Excited', '很兴奋', 'متحمسًا'),
        meaning('Angry', '很生气', 'غاضبًا')
      ], 0),
      phrase('A013', tr('Which words did you hear, in order?', '按先后顺序，你听到了哪两个词？', 'أي كلمتين سمعت بالترتيب؟'),
        ['heat / hate', 'hate / heat', 'hit / heat'], 1),
      phrase('A004', tr('What does the speaker say about the song?', '说话的人对这首歌有多熟悉？', 'ماذا يقول المتحدث عن الأغنية؟'), [
        meaning('It’s their first time hearing it.', '这是第一次听。', 'يسمعها للمرة الأولى.'),
        meaning('They only remember the title.', '只记得歌名。', 'يتذكر عنوانها فقط.'),
        meaning('They know it from memory.', '已经能背下来了。', 'يحفظها عن ظهر قلب.')
      ], 2),
      phrase('A007', tr('Which timeline fits the recording?', '哪种时间描述符合录音？', 'أي وصف زمني يطابق التسجيل؟'), [
        meaning('They left on Monday.', '周一就离开了。', 'غادر يوم الاثنين.'),
        meaning('They arrived on Monday and are still here.', '周一到的，现在还在这里。', 'وصل يوم الاثنين وما زال هنا.'),
        meaning('They were only here on Monday.', '只有周一在这里。', 'كان هنا يوم الاثنين فقط.')
      ], 1)
    ];
  }
  return [];
};
