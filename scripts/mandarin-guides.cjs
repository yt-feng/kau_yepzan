// Field notes for the six dialogues. The learner-facing lines, audio and quiz stay in mandarin-data.js.
module.exports = {
  market: {
    slug: 'asking-prices',
    next: 'noodles',
    en: ['How do I ask the price of fruit in Chinese?',
      'To ask “How much?” say 多少钱 (duōshao qián). Add 一斤 when you want the price per half kilo in mainland China.',
      'If you hear 八块钱一斤, eight yuan buys half a kilo. A full kilo of the same fruit costs sixteen yuan.'],
    ar: ['كيف أسأل عن سعر الفاكهة بالصينية؟',
      'للسؤال عن السعر قل «多少钱» (duōshao qián). أضف «一斤» إذا أردت معرفة سعر نصف كيلوغرام في البرّ الرئيسي للصين.',
      'إذا قال البائع «八块钱一斤» فسعر نصف كيلوغرام ثمانية يوانات، وسعر الكيلوغرام ١٦ يوانًا.']
  },
  noodles: {
    slug: 'ordering-noodles',
    next: 'tea',
    en: ['How do I order beef noodles without chili in Chinese?',
      'Order a bowl of beef noodles with 来一碗牛肉面. To skip the chili, add 不要辣，谢谢.',
      'Listen for 辣椒 in the server’s question. 辣椒 means chili pepper, while 辣 describes the spicy taste.'],
    ar: ['كيف أطلب نودلز باللحم البقري من دون فلفل حار بالصينية؟',
      'اطلب طبق نودلز باللحم البقري بقولك «来一碗牛肉面». إذا أردته من دون فلفل حار، فأضف «不要辣，谢谢».',
      'انتبه إلى كلمة «辣椒» في سؤال النادل. هي اسم الفلفل الحار، أما «辣» فتصف المذاق الحار.']
  },
  tea: {
    slug: 'milk-tea',
    next: 'market',
    en: ['How do I order milk tea with less ice in Chinese?',
      'Say 一杯奶茶，少冰 for one milk tea with less ice. If the server asks 要几分糖, they’re asking about sweetness.',
      'Order size and sweetness are separate. 半糖 means half the usual amount of sugar, even in a large cup.'],
    ar: ['كيف أطلب شايًا بالحليب مع ثلج أقل بالصينية؟',
      'قل «一杯奶茶，少冰» لطلب كوب شاي بالحليب مع قليل من الثلج. وإذا سمعت «要几分糖» فالسؤال عن كمية السكّر.',
      'حجم الكوب وكمية السكّر خياران منفصلان. تعني «半糖» نصف كمية السكّر المعتادة حتى لو طلبت كوبًا كبيرًا.']
  },
  metro: {
    slug: 'subway-directions',
    next: 'photo',
    en: ['How do I ask the way to the subway in Chinese?',
      'Say 请问，地铁站怎么走？ to ask how to get to the subway station. Listen for 一直往前走 if you need to go straight.',
      'At an intersection, 往左拐 means turn left. If the answer changes to 往右拐, turn right.'],
    ar: ['كيف أسأل عن الطريق إلى محطة المترو بالصينية؟',
      'قل «请问，地铁站怎么走？» لتسأل عن الطريق إلى محطة المترو. إذا سمعت «一直往前走» فواصل السير إلى الأمام.',
      'عند التقاطع، تعني «往左拐» أن تنعطف يسارًا، وتعني «往右拐» أن تنعطف يمينًا.']
  },
  friends: {
    slug: 'meeting-time',
    next: 'metro',
    en: ['How do I set a meeting time in Chinese?',
      'Ask a friend 明天几点见？ to agree on a time for tomorrow. Try 三点怎么样？ to suggest three o’clock.',
      'If the time of day is unclear, add 下午. 下午四点见 means “See you at four in the afternoon.”'],
    ar: ['كيف أتفق مع صديق على موعد اللقاء بالصينية؟',
      'اسأل صديقك «明天几点见？» لتحديد موعد لقاء الغد. لاقتراح الساعة الثالثة قل «三点怎么样？».',
      'لتجنّب الخلط بين الصباح والمساء، قل «下午四点见» إذا كنت تقصد «نلتقي في الرابعة بعد الظهر».']
  },
  photo: {
    slug: 'asking-for-a-photo',
    next: 'friends',
    en: ['How do I ask someone to take my photo in Chinese?',
      'Ask 能帮我拍张照吗？ when you hand someone your phone. Use 竖着拍 for a vertical photo.',
      'If the person asks 横着拍还是竖着拍, they are offering two options. 横着拍 is landscape, and 竖着拍 is portrait.'],
    ar: ['كيف أطلب من شخص أن يلتقط لي صورة بالصينية؟',
      'عندما تعطي شخصًا هاتفك، اسأله «能帮我拍张照吗？». ولطلب صورة عمودية قل «竖着拍».',
      'إذا سمعت «横着拍还是竖着拍？» فاختر «竖着拍» لصورة عمودية أو «横着拍» لصورة أفقية.']
  }
};
