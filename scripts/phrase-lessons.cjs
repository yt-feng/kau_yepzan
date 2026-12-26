// The two turns in each example are practice dialogues. Clip IDs point to
// recordings of the headword itself, not recordings of those dialogues.
module.exports = [
  {
    word: '你好', slug: 'ni-hao', pinyin: 'nǐ hǎo',
    meaning: {en: 'hello', ar: 'مرحبًا'},
    situation: {en: 'Ask if a seat is free', ar: 'اسأل إن كان المقعد شاغرًا'},
    note: {
      en: 'Use 你好 to greet someone before asking a question. Both syllables have third-tone marks, but the first one rises when you say them together. On the phone you’ll often hear 喂 (wéi) instead.',
      ar: 'ابدأ بقول «你好» لتحيّة شخص قبل أن تطرح سؤالك. تُكتب النغمة الثالثة على المقطعين، لكنّ نبرة المقطع الأول تصعد عند وصله بالثاني. وعند الردّ على الهاتف ستسمع غالبًا «喂» (wéi) بمعنى «ألو».'
    },
    example: [
      {zh: '你好，请问这里有人坐吗？', pinyin: 'Nǐ hǎo, qǐngwèn zhèli yǒu rén zuò ma?', en: 'Hi, is anyone sitting here?', ar: 'مرحبًا، هل هذا المقعد مشغول؟'},
      {zh: '没人，你坐吧。', pinyin: 'Méi rén, nǐ zuò ba.', en: 'No, go ahead.', ar: 'لا، تفضّل بالجلوس.'}
    ],
    next: 'ni-hao-ma',
    aliases: {en: ['hi'], ar: ['أهلًا', 'أهلاً', 'مرحبا']},
    clips: ['E03', 'C02']
  },
  {
    word: '你好吗', slug: 'ni-hao-ma', pinyin: 'nǐ hǎo ma',
    meaning: {en: 'how are you?', ar: 'كيف حالك؟'},
    situation: {en: 'Catch up with an old friend', ar: 'اسأل عن حال صديق بعد غياب'},
    note: {
      en: '你好 is a greeting. Adding the light syllable 吗 turns it into a question about how someone is doing. After you answer, 你呢 (nǐ ne) means “And you?”',
      ar: '«你好» تحيّة. بإضافة المقطع الخفيف «吗» تصبح سؤالًا عن الحال. بعد أن تجيب، يمكنك أن تردّ السؤال بقول «你呢» (nǐ ne) أي «وأنت؟».'
    },
    example: [
      {zh: '好久不见，你好吗？', pinyin: 'Hǎojiǔ bú jiàn, nǐ hǎo ma?', en: 'It’s been a while! How are you?', ar: 'لم نلتقِ منذ مدة! كيف حالك؟'},
      {zh: '挺好的。你呢？', pinyin: 'Tǐng hǎo de. Nǐ ne?', en: 'Pretty good. And you?', ar: 'بخير، وأنت؟'}
    ],
    next: 'zao-shang-hao',
    aliases: {en: ['how are you doing?'], ar: ['كيف حالك', 'كيف الحال؟']},
    clips: ['E03', 'C09']
  },
  {
    word: '谢谢', slug: 'xie-xie', pinyin: 'xièxie',
    meaning: {en: 'thank you', ar: 'شكرًا'},
    situation: {en: 'Thank someone for helping you move', ar: 'اشكر من ساعدك في نقل الأغراض'},
    note: {
      en: 'Let your voice fall on the first 谢 and keep the second short and light. 谢谢 works on its own. To say what you’re grateful for, start with 谢谢你 and add what the person did.',
      ar: 'اخفض نبرة صوتك في المقطع الأول «谢» وانطق الثاني بخفّة وسرعة. تكفي «谢谢» وحدها للشكر. ولتوضيح السبب، ابدأ بعبارة «谢谢你» ثم اذكر ما فعله الشخص من أجلك.'
    },
    example: [
      {zh: '谢谢你帮我搬箱子！', pinyin: 'Xièxie nǐ bāng wǒ bān xiāngzi!', en: 'Thanks for helping me move the boxes!', ar: 'شكرًا لمساعدتي في نقل الصناديق!'},
      {zh: '不客气。放这儿行吗？', pinyin: 'Bú kèqi. Fàng zhèr xíng ma?', en: 'You’re welcome. Can I put them here?', ar: 'عفوًا. هل أضعها هنا؟'}
    ],
    next: 'bu-ke-qi',
    aliases: {en: ['thanks'], ar: ['شكرا', 'شكراً']},
    clips: ['C02']
  },
  {
    word: '不客气', slug: 'bu-ke-qi', pinyin: 'bú kèqi',
    meaning: {en: 'you’re welcome', ar: 'عفوًا'},
    situation: {en: 'Reply when a customer thanks you', ar: 'رُدّ على زبون يشكرك'},
    note: {
      en: 'Say 不客气 in reply to 谢谢. The first syllable of 不客气 rises because 客 has a falling tone. If someone apologizes with 对不起, you can reassure them with 没关系 (méi guānxi).',
      ar: 'قل «不客气» ردًّا على «谢谢». تصعد نبرة «不» لأن المقطع التالي «客» نبرته هابطة. أمّا إذا اعتذر شخص بقوله «对不起»، فيمكنك طمأنته بقول «没关系» (méi guānxi) أي «لا بأس».'
    },
    example: [
      {zh: '不客气。还需要袋子吗？', pinyin: 'Bú kèqi. Hái xūyào dàizi ma?', en: 'You’re welcome. Do you need a bag?', ar: 'عفوًا. هل تحتاج إلى كيس؟'},
      {zh: '不用了，我自己带了。', pinyin: 'Bú yòng le, wǒ zìjǐ dài le.', en: 'No, thanks. I brought my own.', ar: 'لا، شكرًا. أحضرت كيسًا معي.'}
    ],
    next: 'dui-bu-qi',
    aliases: {en: ["you're welcome", 'you are welcome'], ar: ['عفوا', 'عفواً', 'على الرحب والسعة']},
    clips: ['E07', 'C02']
  },
  {
    word: '对不起', slug: 'dui-bu-qi', pinyin: 'duìbuqǐ',
    meaning: {en: 'I’m sorry', ar: 'أنا آسف / آسفة'},
    situation: {en: 'Apologize for being late to a movie', ar: 'اعتذر عن التأخّر عن موعد السينما'},
    note: {
      en: 'Use 对不起 to apologize directly. For a small interruption, such as squeezing past someone, 不好意思 (bù hǎoyìsi) is a softer way to say “Excuse me.”',
      ar: 'تُقال «对不起» للاعتذار سواء أكان المتحدث رجلًا أم امرأة. وإذا أردت المرور من أمام شخص، فعبارة «不好意思» (bù hǎoyìsi) ألطف، ومعناها هنا «عذرًا».'
    },
    example: [
      {zh: '对不起，我迟到了。', pinyin: 'Duìbuqǐ, wǒ chídào le.', en: 'I’m sorry I’m late.', ar: 'آسف على التأخير.'},
      {zh: '没关系，电影还没开始。', pinyin: 'Méi guānxi, diànyǐng hái méi kāishǐ.', en: 'It’s okay. The movie hasn’t started yet.', ar: 'لا بأس، لم يبدأ الفيلم بعد.'}
    ],
    next: 'ni-hao',
    aliases: {en: ['sorry', "I'm sorry", 'I am sorry'], ar: ['آسف', 'آسفة', 'أنا آسف', 'أنا آسفة', 'أعتذر']},
    clips: ['E11', 'C15']
  },
  {
    word: '早上好', slug: 'zao-shang-hao', pinyin: 'zǎoshang hǎo',
    meaning: {en: 'good morning', ar: 'صباح الخير'},
    situation: {en: 'Greet a colleague before a meeting', ar: 'حيِّ زميلًا قبل الاجتماع'},
    note: {
      en: '早上好 is a morning greeting. Colleagues often shorten it to 早 (zǎo). In the evening you can greet someone with 晚上好 (wǎnshang hǎo) and say 晚安 (wǎn’ān) at bedtime.',
      ar: 'تعني «早上好» صباح الخير، وكثيرًا ما يختصرها الزملاء إلى «早» (zǎo). وفي المساء تُقال «晚上好» (wǎnshang hǎo) للتحيّة، و«晚安» (wǎn’ān) قبل النوم.'
    },
    example: [
      {zh: '早上好！今天的会几点开始？', pinyin: 'Zǎoshang hǎo! Jīntiān de huì jǐ diǎn kāishǐ?', en: 'Good morning! What time does today’s meeting start?', ar: 'صباح الخير! متى يبدأ اجتماع اليوم؟'},
      {zh: '早！九点半，在二楼。', pinyin: 'Zǎo! Jiǔ diǎn bàn, zài èr lóu.', en: 'Morning! At nine thirty, on the second floor.', ar: 'صباح النور! في التاسعة والنصف، في الطابق الثاني.'}
    ],
    next: 'xie-xie',
    aliases: {en: ['good morning!'], ar: ['صباح النور']},
    clips: ['E18', 'C04']
  }
];
