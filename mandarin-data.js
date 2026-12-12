// Speakers alternate A, B, A, B. Pinyin shows the spoken tones of 一 and 不.
window.MANDARIN = [
  {
    id: 'noodles',
    title: { en: 'Ordering noodles', zh: '在面馆点餐', ar: 'طلب النودلز' },
    focus: 0,
    lines: [
      { zh: '来一碗牛肉面。', pinyin: 'Lái yì wǎn niúròumiàn.', en: 'A bowl of beef noodles, please.', ar: 'طبق نودلز باللحم البقري، من فضلك.' },
      { zh: '要放辣椒吗？', pinyin: 'Yào fàng làjiāo ma?', en: 'Would you like chili in that?', ar: 'هل أضيف الفلفل الحار؟' },
      { zh: '不要辣，谢谢。', pinyin: 'Bú yào là, xièxie.', en: 'No chili, thanks.', ar: 'من دون فلفل حار، شكرًا.' },
      { zh: '好，马上来。', pinyin: 'Hǎo, mǎshàng lái.', en: 'Sure, coming right up.', ar: 'حاضر، لحظة واحدة.' }
    ],
    note: {
      en: 'At a noodle shop, 来 is a casual way to order. Keep 来一碗 and swap the dish. Try 来一碗汤 for a bowl of soup.',
      zh: '在小面馆点餐，开头说“来”很自然。把“来一碗牛肉面”里的“牛肉面”换成“汤”，就能再点一碗汤。',
      ar: 'في مطعم شعبي يمكنك أن تبدأ الطلب بكلمة «来». أبقِ على «来一碗» وغيّر اسم الطبق. لطلب طبق من الحساء قل «来一碗汤».'
    },
    quiz: {
      prompt: { en: 'You and a friend each want a bowl of beef noodles. How do you order both?', zh: '你和朋友各要一碗牛肉面。一起点，怎么说？', ar: 'تريد أنت وصديقك طبق نودلز باللحم البقري لكل منكما. كيف تطلب الطبقين معًا؟' },
      choices: ['来一碗牛肉面。', '来两碗牛肉面。', '来两碗汤。'],
      pinyin: ['Lái yì wǎn niúròumiàn.', 'Lái liǎng wǎn niúròumiàn.', 'Lái liǎng wǎn tāng.'],
      correct: 1,
      why: { en: '两碗 means two bowls. The name of the dish comes right after 碗.', zh: '一人一碗，加起来是“两碗”。把菜名“牛肉面”放在“两碗”后面。', ar: 'تعني «两碗» طبقين. يأتي اسم الطبق «牛肉面» بعدها مباشرة.' }
    }
  },
  {
    id: 'tea',
    title: { en: 'Milk tea with less ice', zh: '奶茶要少冰', ar: 'شاي بالحليب وثلج أقل' },
    focus: 0,
    lines: [
      { zh: '一杯奶茶，少冰。', pinyin: 'Yì bēi nǎichá, shǎo bīng.', en: 'One milk tea with less ice, please.', ar: 'كوب شاي بالحليب مع قليل من الثلج، من فضلك.' },
      { zh: '要几分糖？', pinyin: 'Yào jǐ fēn táng?', en: 'How sweet would you like it?', ar: 'كم تريد من السكّر؟' },
      { zh: '半糖就好。', pinyin: 'Bàn táng jiù hǎo.', en: 'Half the usual sugar is fine.', ar: 'نصف الكمية المعتادة يكفي.' },
      { zh: '好，稍等。', pinyin: 'Hǎo, shāo děng.', en: 'Sure, just a moment.', ar: 'حاضر، لحظة من فضلك.' }
    ],
    note: {
      en: '少冰 leaves a little ice in the cup. If you want the drink without ice, ask for 去冰.',
      zh: '说“少冰”，杯子里还会有些冰块。想让店员不放冰块，就说“去冰”。',
      ar: 'مع «少冰» يبقى بعض الثلج في الكوب. إذا أردت المشروب من دون ثلج فقل «去冰».'
    },
    quiz: {
      prompt: { en: 'You want your milk tea half sweet with no ice. What do you say?', zh: '你想要半糖奶茶，一块冰也不放。怎么说？', ar: 'كيف تطلب شايًا بالحليب بنصف كمية السكّر ومن دون ثلج؟' },
      choices: ['半糖，少冰。', '全糖，去冰。', '半糖，去冰。'],
      pinyin: ['Bàn táng, shǎo bīng.', 'Quán táng, qù bīng.', 'Bàn táng, qù bīng.'],
      correct: 2,
      why: { en: '半糖 halves the sugar. 去冰 tells the server to leave out the ice.', zh: '“半糖”说的是糖量减半，“去冰”说的是不放冰块。', ar: 'تعني «半糖» نصف كمية السكّر، وتعني «去冰» من دون ثلج.' }
    }
  },
  {
    id: 'metro',
    title: { en: 'Finding the subway', zh: '问路去地铁站', ar: 'الطريق إلى المترو' },
    focus: 0,
    lines: [
      { zh: '请问，地铁站怎么走？', pinyin: 'Qǐngwèn, dìtiězhàn zěnme zǒu?', en: 'Excuse me, how do I get to the subway station?', ar: 'عفوًا، كيف أصل إلى محطة المترو؟' },
      { zh: '一直往前走。', pinyin: 'Yìzhí wǎng qián zǒu.', en: 'Keep going straight.', ar: 'واصل السير إلى الأمام.' },
      { zh: '到路口要拐弯吗？', pinyin: 'Dào lùkǒu yào guǎiwān ma?', en: 'Do I turn at the intersection?', ar: 'هل أنعطف عند التقاطع؟' },
      { zh: '对，往左拐就到了。', pinyin: 'Duì, wǎng zuǒ guǎi jiù dào le.', en: 'Yes, turn left and you’re there.', ar: 'نعم، انعطف يسارًا وستصل.' }
    ],
    note: {
      en: 'Start with 请问 to get someone’s attention politely. Put the place you’re looking for just before 怎么走.',
      zh: '向陌生人问路，先说“请问”，再把想去的地方放在“怎么走”前面。',
      ar: 'ابدأ بكلمة «请问» للفت الانتباه بلطف، ثم اذكر وجهتك قبل «怎么走» مباشرة.'
    },
    quiz: {
      prompt: { en: 'How would you ask for directions to the train station (火车站)?', zh: '你要去火车站，怎么向路人问路？', ar: 'كيف تسأل عن الطريق إلى محطة القطار (火车站)؟' },
      choices: ['请问，火车站怎么走？', '请问，地铁站怎么走？', '请问，火车几点到？'],
      pinyin: ['Qǐngwèn, huǒchēzhàn zěnme zǒu?', 'Qǐngwèn, dìtiězhàn zěnme zǒu?', 'Qǐngwèn, huǒchē jǐ diǎn dào?'],
      correct: 0,
      why: { en: '火车站 is the train station. Follow it with 怎么走 to ask the way.', zh: '把“地铁站”换成“火车站”，后面接“怎么走”就行。', ar: 'تعني «火车站» محطة القطار. أضف «怎么走» بعدها للسؤال عن الطريق.' }
    }
  },
  {
    id: 'market',
    title: { en: 'Buying mandarins', zh: '在水果摊买橘子', ar: 'شراء اليوسفي' },
    focus: 0,
    lines: [
      { zh: '这橘子多少钱一斤？', pinyin: 'Zhè júzi duōshao qián yì jīn?', en: 'How much are these mandarins per jin?', ar: 'بكم الجين من هذا اليوسفي؟' },
      { zh: '八块钱一斤。', pinyin: 'Bā kuài qián yì jīn.', en: 'Eight yuan a jin.', ar: 'ثمانية يوانات للجين.' },
      { zh: '那我要两斤。', pinyin: 'Nà wǒ yào liǎng jīn.', en: 'I’ll take two jin, then.', ar: 'إذًا أريد جينين.' },
      { zh: '好，给您挑几个甜的。', pinyin: 'Hǎo, gěi nín tiāo jǐ ge tián de.', en: 'Sure, I’ll pick out some sweet ones for you.', ar: 'حاضر، سأختار لك بعض الحبات الحلوة.' }
    ],
    note: {
      en: 'In mainland China, a 斤 (jīn) is 500 grams. At a fruit stall, ask 多少钱一斤 to get the price for half a kilo.',
      zh: '在中国大陆，一斤是五百克。买水果时问“多少钱一斤”，摊主报的就是半公斤的价钱。',
      ar: 'في البر الرئيسي للصين، يساوي الجين «斤» ٥٠٠ غرام. في سوق الفاكهة اسأل «多少钱一斤» لمعرفة سعر نصف كيلوغرام.'
    },
    quiz: {
      prompt: { en: 'You want exactly one kilogram of mandarins. What do you tell the seller?', zh: '你想买整整一公斤橘子，怎么跟摊主说？', ar: 'تريد كيلوغرامًا واحدًا من اليوسفي. ماذا تقول للبائع؟' },
      choices: ['我要半斤。', '我要一斤。', '我要两斤。'],
      pinyin: ['Wǒ yào bàn jīn.', 'Wǒ yào yì jīn.', 'Wǒ yào liǎng jīn.'],
      correct: 2,
      why: { en: 'Two jin (两斤) add up to one kilogram.', zh: '一斤五百克，两斤正好是一公斤。', ar: 'كل جين يساوي نصف كيلوغرام، لذا فإن «两斤» تعادل كيلوغرامًا واحدًا.' }
    }
  },
  {
    id: 'friends',
    title: { en: 'Making plans', zh: '和朋友约时间', ar: 'الاتفاق على موعد' },
    focus: 0,
    lines: [
      { zh: '明天几点见？', pinyin: 'Míngtiān jǐ diǎn jiàn?', en: 'What time shall we meet tomorrow?', ar: 'في أي ساعة نلتقي غدًا؟' },
      { zh: '三点怎么样？', pinyin: 'Sān diǎn zěnmeyàng?', en: 'How about three?', ar: 'ما رأيك في الثالثة؟' },
      { zh: '三点我还在上课。', pinyin: 'Sān diǎn wǒ hái zài shàngkè.', en: 'I’ll still be in class at three.', ar: 'في الثالثة سأكون لا أزال في الصفّ.' },
      { zh: '那就四点吧。', pinyin: 'Nà jiù sì diǎn ba.', en: 'Let’s make it four, then.', ar: 'فلنلتقِ في الرابعة إذًا.' }
    ],
    note: {
      en: 'To suggest a time and see if it works for a friend, just add 怎么样 after the time.',
      zh: '约朋友见面，想听听对方的意见，可以把“怎么样”放在时间后面。',
      ar: 'لاقتراح موعد وسؤال صديقك إن كان يناسبه، أضف «怎么样» بعد الوقت.'
    },
    quiz: {
      prompt: { en: 'You finish work at five. How do you suggest meeting at six?', zh: '你五点下班，想提议六点见，怎么说？', ar: 'تنتهي من العمل في الخامسة. كيف تقترح اللقاء في السادسة؟' },
      choices: ['五点怎么样？', '六点怎么样？', '明天几点见？'],
      pinyin: ['Wǔ diǎn zěnmeyàng?', 'Liù diǎn zěnmeyàng?', 'Míngtiān jǐ diǎn jiàn?'],
      correct: 1,
      why: { en: '六点 is six o’clock. Adding 怎么样 invites your friend to weigh in.', zh: '“六点”是你提议的时间，加上“怎么样”就能问朋友方不方便。', ar: 'تعني «六点» الساعة السادسة، ومع «怎么样» تسأل صديقك إن كان الوقت يناسبه.' }
    }
  },
  {
    id: 'photo',
    title: { en: 'Asking for a photo', zh: '请人帮忙拍照', ar: 'طلب التقاط صورة' },
    focus: 0,
    lines: [
      { zh: '能帮我拍张照吗？', pinyin: 'Néng bāng wǒ pāi zhāng zhào ma?', en: 'Could you take a photo of me?', ar: 'هل يمكنك أن تلتقط لي صورة؟' },
      { zh: '当然。横着拍还是竖着拍？', pinyin: 'Dāngrán. Héngzhe pāi háishi shùzhe pāi?', en: 'Of course. Landscape or portrait?', ar: 'طبعًا. أفقية أم عمودية؟' },
      { zh: '竖着拍，谢谢！', pinyin: 'Shùzhe pāi, xièxie!', en: 'Portrait, thanks!', ar: 'عمودية، شكرًا!' },
      { zh: '好，看镜头！', pinyin: 'Hǎo, kàn jìngtóu!', en: 'Okay, look at the camera!', ar: 'حسنًا، انظر إلى الكاميرا!' }
    ],
    note: {
      en: '能帮我…吗 is a handy way to ask for a favor. For a group photo, change 我 (me) to 我们 (us).',
      zh: '想请别人帮个忙，可以问“能帮我……吗？”如果你和朋友想合影，把“我”换成“我们”就行。',
      ar: 'لطلب مساعدة قل «能帮我…吗». إذا أردت صورة تجمعك بأصدقائك، استبدل «我» بمعنى «أنا» بكلمة «我们» بمعنى «نحن».'
    },
    quiz: {
      prompt: { en: 'You and your friends want a group photo. How do you ask a passerby?', zh: '你和朋友想拍张合影，怎么请路人帮忙？', ar: 'تريد صورة تجمعك بأصدقائك. كيف تطلب من أحد المارة أن يلتقطها لكم؟' },
      choices: ['能帮我们拍张照吗？', '我帮你拍张照吧。', '能帮我拍张照吗？'],
      pinyin: ['Néng bāng wǒmen pāi zhāng zhào ma?', 'Wǒ bāng nǐ pāi zhāng zhào ba.', 'Néng bāng wǒ pāi zhāng zhào ma?'],
      correct: 0,
      why: { en: '帮我们 means “help us.” 我帮你 offers to help the other person.', zh: '“帮我们”把朋友也包括进来。“我帮你”则是主动帮对方拍。', ar: 'تشمل «帮我们» أصدقاءك أيضًا. أما «我帮你» فتعني أنك تعرض المساعدة على الشخص الآخر.' }
    }
  }
];
