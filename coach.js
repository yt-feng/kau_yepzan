// A round follows one speaker. All prompts and models use the course recordings.
// Curated equivalents are accepted, without inferring pronunciation from a transcript.
(() => {
  'use strict';
  const copy = (en, zh, ar) => ({ en, zh, ar });
  function turn(cue, clues, alternative, pronunciation, ...variants) {
    // Clues are ordered by teaching priority, not necessarily sentence order.
    const parts = clues.split('|').map(chunk => {
      const space = chunk.indexOf(' ');
      return { zh: chunk.slice(0, space), pinyin: chunk.slice(space + 1) };
    });
    return { cue, parts, alternative, pronunciation, variants };
  }
  const scenes = {
    noodles: {
      roles: [copy('Customer', '顾客', 'الزبون'), copy('Server', '店员', 'النادل')],
      turns: [
        turn('点一碗牛肉面。', '一碗 yì wǎn|牛肉面 niúròumiàn|来 lái',
          '我要一碗牛肉面。', 'Wǒ yào yì wǎn niúròumiàn.',
          '一碗牛肉面', 'yiwan niuroumian', '给我一碗牛肉面', 'geiwo yiwan niuroumian', '请给我一碗牛肉面', 'qing geiwo yiwan niuroumian'),
        turn('问客人想不想加辣。', '辣椒 làjiāo|要 yào|放 fàng|吗 ma',
          '要加辣椒吗？', 'Yào jiā làjiāo ma?',
          '加辣吗', 'jiala ma', '放辣椒吗', 'fang lajiao ma', '要辣吗', 'yaola ma', '要不要辣椒', 'yao bu yao lajiao', '要不要放辣椒', 'yao bu yao fang lajiao', '加辣椒吗', 'jia lajiao ma', '要加辣吗', 'yao jia la ma', '要辣椒吗', 'yao lajiao ma'),
        turn('告诉店员你不吃辣，顺便道谢。', '不要 bú yào|辣 là|谢谢 xièxie',
          '别放辣椒，谢谢。', 'Bié fàng làjiāo, xièxie.',
          '不要辣椒', 'buyao lajiao', '不要辣', 'buyaola', '不要放辣椒', 'buyao fang lajiao', '不要辣椒谢谢', 'buyao lajiao xiexie', '不辣谢谢', 'bula xiexie', '不要谢谢', 'buyao xiexie', '不放辣椒谢谢', 'bu fang lajiao xiexie'),
        turn('答应客人，告诉他很快就好。', '马上 mǎshàng|来 lái|好 hǎo',
          '好的，这就来。', 'Hǎo de, zhè jiù lái.',
          '好嘞马上就来','haolei mashang jiulai','这就来','zhe jiu lai',
          '马上来', 'mashang lai', '好的马上来', 'haode mashang lai', '好马上就来', 'hao mashang jiu lai', '好嘞马上来', 'haolei mashang lai', '马上就来', 'mashang jiu lai', '好的马上就来', 'haode mashang jiu lai')
      ]
    },
    tea: {
      roles: [copy('Customer', '顾客', 'الزبون'), copy('Barista', '店员', 'البائع')],
      turns: [
        turn('点一杯奶茶，冰块少放一点。', '少冰 shǎo bīng|一杯 yì bēi|奶茶 nǎichá',
          '来一杯少冰的奶茶。', 'Lái yì bēi shǎo bīng de nǎichá.',
          '我要一杯奶茶少冰', 'woyao yibei naicha shaobing', '来一杯奶茶少冰', 'lai yibei naicha shaobing', '一杯少冰奶茶', 'yibei shaobing naicha'),
        turn('问客人想喝多甜。', '几分糖 jǐ fēn táng|要 yào',
          '您要几分糖？', 'Nín yào jǐ fēn táng?',
          '几分糖', 'jifentang', '你要几分糖', 'ni yao ji fen tang', '要多甜', 'yao duotian', '想要几分糖', 'xiangyao ji fen tang'),
        turn('请店员把糖量减半。', '半糖 bàn táng|就好 jiù hǎo',
          '我要半糖。', 'Wǒ yào bàn táng.',
          '半糖', 'bantang', '半糖谢谢', 'bantang xiexie', '五分糖', 'wufentang', '半糖就行', 'bantang jiuxing'),
        turn('请客人等一会儿。', '稍等 shāo děng|好 hǎo',
          '好的，请稍等。', 'Hǎo de, qǐng shāo děng.',
          '请稍等', 'qing shaodeng', '稍等', 'shaodeng', '好请稍等', 'hao qing shaodeng', '好的稍等', 'haode shaodeng', '稍等一下', 'shaodeng yixia', '请稍等一下', 'qing shaodeng yixia')
      ]
    },
    metro: {
      roles: [copy('Traveler', '问路人', 'المسافر'), copy('Local', '路人', 'أحد السكان')],
      turns: [
        turn('礼貌地打听去地铁站的路线。', '地铁站 dìtiězhàn|怎么走 zěnme zǒu|请问 qǐngwèn',
          '请问，怎么去地铁站？', 'Qǐngwèn, zěnme qù dìtiězhàn?',
          '地铁站怎么走', 'ditiezhan zenmezou', '怎么去地铁站', 'zenme qu ditiezhan', '请问去地铁站怎么走', 'qingwen qu ditiezhan zenmezou'),
        turn('告诉对方直走。', '往前 wǎng qián|一直 yìzhí|走 zǒu',
          '一直往前走就行。', 'Yìzhí wǎng qián zǒu jiù xíng.',
          '直走', 'zhizou', '一直直走', 'yizhi zhizou', '往前走', 'wangqian zou', '一直向前走', 'yizhi xiangqian zou', '往前直走', 'wangqian zhizou', '一直走', 'yizhi zou'),
        turn('确认在路口是否需要转弯。', '路口 lùkǒu|拐弯 guǎiwān|到 dào|要 yào|吗 ma',
          '到路口要转弯吗？', 'Dào lùkǒu yào zhuǎnwān ma?',
          '路口要拐弯吗', 'lukou yao guaiwan ma', '到路口拐弯吗', 'dao lukou guaiwan ma'),
        turn('确认左转就到。', '往左 wǎng zuǒ|拐 guǎi|就到了 jiù dào le|对 duì',
          '对，左转就到了。', 'Duì, zuǒ zhuǎn jiù dào le.',
          '左转就到了', 'zuozhuan jiu daole', '往左拐就到了', 'wangzuoguai jiu daole', '左拐就到了', 'zuoguai jiu daole', '对左拐就到了', 'dui zuoguai jiu daole', '对左转', 'dui zuozhuan')
      ]
    },
    market: {
      roles: [copy('Shopper', '顾客', 'المشتري'), copy('Fruit seller', '摊主', 'بائع الفاكهة')],
      turns: [
        turn('问一斤橘子的价钱。', '多少钱 duōshao qián|一斤 yì jīn|橘子 júzi|这 zhè',
          '这橘子一斤多少钱？', 'Zhè júzi yì jīn duōshao qián?',
          '橘子多少钱一斤', 'juzi duoshao qian yijin', '橘子一斤多少钱', 'juzi yijin duoshao qian'),
        turn('告诉顾客每斤卖八元。', '八块钱 bā kuài qián|一斤 yì jīn',
          '一斤八块。', 'Yì jīn bā kuài.',
          '八块一斤', 'bakuai yijin', '一斤八块钱', 'yijin bakuaiqian', '八元一斤', 'bayuan yijin', '一斤八元', 'yijin bayuan', '八块', 'bakuai', '八块钱', 'bakuaiqian'),
        turn('决定买一公斤。请用“斤”来表达。', '两斤 liǎng jīn|我要 wǒ yào|那 nà',
          '给我来两斤吧。', 'Gěi wǒ lái liǎng jīn ba.',
          '我要两斤', 'woyao liangjin', '来两斤', 'lai liangjin', '两斤', 'liangjin', '那来两斤', 'na lai liangjin'),
        turn('答应顾客，帮他挑甜一点的。', '甜的 tián de|挑 tiāo|几个 jǐ ge|给您 gěi nín|好 hǎo',
          '行，我给您挑几个甜的。', 'Xíng, wǒ gěi nín tiāo jǐ ge tián de.',
          '我给您挑几个甜的', 'wo geinin tiao jige tiande', '好我给您挑几个甜的', 'hao wo geinin tiao jige tiande', '好给你挑几个甜的', 'hao geini tiao jige tiande', '给您挑几个甜的', 'geinin tiao jige tiande')
      ]
    },
    friends: {
      roles: [copy('Friend making plans', '发起邀约的朋友', 'الصديق الذي يسأل'), copy('Friend suggesting a time', '提议时间的朋友', 'الصديق الذي يقترح الموعد')],
      turns: [
        turn('问朋友明天碰面的时间。', '几点 jǐ diǎn|明天 míngtiān|见 jiàn',
          '咱们明天几点见？', 'Zánmen míngtiān jǐ diǎn jiàn?',
          '明天几点见面', 'mingtian jidian jianmian', '我们明天几点见', 'women mingtian jidian jian'),
        turn('提议三点见，征求朋友的意见。', '三点 sān diǎn|怎么样 zěnmeyàng',
          '三点可以吗？', 'Sān diǎn kěyǐ ma?',
          '三点行吗', 'sandian xingma', '三点好吗', 'sandian haoma', '三点吧', 'sandian ba', '三点见怎么样', 'sandian jian zenmeyang', '三点见可以吗', 'sandian jian keyima'),
        turn('解释三点还在上课。', '还在 hái zài|上课 shàngkè|三点 sān diǎn|我 wǒ',
          '我三点还在上课。', 'Wǒ sān diǎn hái zài shàngkè.',
          '我三点还有课', 'wo sandian hai youke', '三点我还有课', 'sandian wo hai youke', '三点还在上课', 'sandian haizai shangke'),
        turn('改约四点。', '四点 sì diǎn|那就 nà jiù|吧 ba',
          '那我们四点见吧。', 'Nà wǒmen sì diǎn jiàn ba.',
          '四点吧', 'sidian ba', '那四点吧', 'na sidian ba', '那就四点', 'najiu sidian', '四点见', 'sidian jian', '那就四点见吧', 'najiu sidian jianba', '那四点见吧', 'na sidian jianba', '四点怎么样', 'sidian zenmeyang')
      ]
    },
    photo: {
      roles: [copy('Visitor', '游客', 'الزائر'), copy('Passerby', '路人', 'أحد المارّة')],
      turns: [
        turn('请路人帮你拍一张照片。', '帮我 bāng wǒ|拍张照 pāi zhāng zhào|能 néng|吗 ma',
          '可以帮我拍张照吗？', 'Kěyǐ bāng wǒ pāi zhāng zhào ma?',
          '能帮我拍照吗', 'neng bangwo paizhao ma', '能帮我拍一张照吗', 'neng bangwo pai yizhang zhao ma', '可以帮我拍照吗', 'keyi bangwo paizhao ma'),
        turn('答应帮忙，问想横拍还是竖拍。', '还是 háishi|横着拍 héngzhe pāi|竖着拍 shùzhe pāi|当然 dāngrán',
          '可以。横着拍还是竖着拍？', 'Kěyǐ. Héngzhe pāi háishi shùzhe pāi?',
          '横着拍还是竖着拍', 'hengzhe pai haishi shuzhe pai', '好横着拍还是竖着拍', 'hao hengzhe pai haishi shuzhe pai', '当然横拍还是竖拍', 'dangran hengpai haishi shupai', '横拍还是竖拍', 'hengpai haishi shupai'),
        turn('选择竖拍，并向对方道谢。', '竖着 shùzhe|拍 pāi|谢谢 xièxie',
          '请竖着拍，谢谢。', 'Qǐng shùzhe pāi, xièxie.',
          '竖着拍', 'shuzhe pai', '竖拍谢谢', 'shupai xiexie', '竖着谢谢', 'shuzhe xiexie'),
        turn('请对方看向镜头。', '镜头 jìngtóu|看 kàn|好 hǎo',
          '好，请看镜头！', 'Hǎo, qǐng kàn jìngtóu!',
          '看镜头', 'kan jingtou', '请看镜头', 'qing kan jingtou', '好的看镜头', 'haode kan jingtou', '好看这里', 'hao kan zheli')
      ]
    }
  };

  const simplified = {
    來:'来', 麵:'面', 嗎:'吗', 謝:'谢', 別:'别', 馬:'马', 幾:'几', 點:'点', 鐵:'铁', 請:'请',
    問:'问', 彎:'弯', 對:'对', 轉:'转', 這:'这', 錢:'钱', 塊:'块', 兩:'两', 給:'给', 見:'见', 課:'课',
    樣:'样', 們:'们', 還:'还', 幫:'帮', 張:'张', 豎:'竖', 橫:'横', 鏡:'镜', 頭:'头', 裡:'里', 著:'着',
    桔:'橘', 個:'个', 麼:'么', 車:'车', 無:'无'
  };
  function normalize(input) {
    let value = input.normalize('NFKD').toLowerCase().replace(/[\p{M}]/gu, '');
    // Tone digits follow letters. Keep standalone, numeric times and prices.
    value = value.replace(/([a-z])[0-5]/g, '$1');
    const numbers = /\p{Script=Han}/u.test(value)
      ? [...'零一两三四五六七八九'] : ['ling','yi','liang','san','si','wu','liu','qi','ba','jiu'];
    return value.replace(/[\s\p{P}\p{S}]/gu, '').replace(/[0-9]/g, n => numbers[n])
      .replace(/[\p{Script=Han}]/gu, c => simplified[c] || c);
  }
  // Contrast only explicit confusions. Other replies receive a neutral model
  // suggestion because the set of natural answers is open-ended.
  const contrasts = {
    'noodles-0': [['两碗','liangwan',copy('两碗 orders two bowls. You only need one.', '两碗是两份。这次只点一份。','تعني «两碗» طبقين. تريد طبقًا واحدًا.')]],
    'noodles-2': [['少放','shaofang',copy('少放 asks for a little less. Here you want none.', '少放还是会放一点。这次一点也不要。','تعني «少放» أن تُضاف كمية أقل. هذه المرة لا تريد أي فلفل.')]],
    'tea-0': [['去冰','qubing',copy('去冰 removes all the ice. Leave a little in the cup.', '去冰是不放冰。这次想保留几块。','تعني «去冰» من دون ثلج. تريد أن يبقى القليل منه.')]],
    'tea-2': [
      ['少冰','shaobing',copy('少冰 is about ice. This question is about sugar.', '少冰说的是冰量。这次回答甜度。','تتعلّق «少冰» بالثلج. السؤال هنا عن السكّر.')],
      ['全糖','quantang',copy('全糖 means full sweetness. Ask for half.', '全糖是正常糖量。这次只要一半。','تعني «全糖» كامل كمية السكّر. اطلب النصف.')],
      ['无糖','wutang',copy('无糖 means no sugar. Ask for half.', '无糖是一点糖也不加。这次要一半。','تعني «无糖» من دون سكّر. اطلب النصف.')]
    ],
    'metro-0': [['火车站','huochezhan',copy('火车站 is the train station. Look for the subway.', '火车站是坐火车的地方。这次要坐地铁。','تعني «火车站» محطة القطار. تريد الوصول إلى المترو.')]],
    'metro-3': [['右','youguai',copy('右 means right. The station is on the left.', '右和左方向相反。这次往左走。','تعني «右» اليمين. المحطة على اليسار.')]],
    'market-1': [['八毛','bamao',copy('八毛 is 0.8 yuan. The price is eight yuan.', '八毛是零点八元。这里每斤八元。','تعني «八毛» ثمانية أعشار اليوان. السعر ثمانية يوانات.')]],
    'market-2': [['一斤','yijin',copy('一斤 is half a kilogram. You need a full kilogram.', '一斤是半公斤。这次要一公斤。','تعني «一斤» نصف كيلوغرام. تريد كيلوغرامًا كاملًا.')]],
    'friends-1': [['四点','sidian',copy('四点 means four. Suggest three first.', '四点是改约的时间。先提议三点。','تعني «四点» الرابعة. اقترح الثالثة أولًا.')]],
    'friends-3': [['三点','sandian',copy('三点 is still class time. Suggest one hour later.', '三点还在上课。把时间往后推一小时。','في الثالثة لا يزال صديقك في الصفّ. اقترح بعد ساعة.')]],
    'photo-1': [['或者','huozhe',copy('Use 还是 to ask someone to choose between two options.', '让对方在两种拍法中选一种，问句里常用“还是”。','استخدم «还是» عندما تسأل أحدًا أن يختار بين أمرين.')]],
    'photo-2': [['横着','hengzhe',copy('横着 is landscape. You want portrait.', '横着拍是横图。这次想要竖图。','تعني «横着» أفقيًا. تريد صورة عمودية.')]]
  };
  function checkReply(lesson, index, text) {
    const spec = scenes[lesson.id].turns[index];
    const model = lesson.lines[index];
    const input = normalize(text);
    const allowed = [model.zh, model.pinyin, spec.alternative, spec.pronunciation, ...spec.variants];
    if (input && allowed.some(v => normalize(v) === input)) {
      return { matched: true, model: normalize(model.zh) === input || normalize(model.pinyin) === input };
    }
    const missing = spec.parts.find(part => !input.includes(normalize(part.zh)) && !input.includes(normalize(part.pinyin)));
    const contrast = contrasts[lesson.id + '-' + index]?.find(([zh, py]) => input.includes(zh) || input.includes(py));
    return { matched: false, missing, note: contrast?.[2] };
  }
  function sequence(role, retry) {
    return [role, role + 2].filter(i => !retry || retry.has(i));
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = { scenes, normalize, checkReply, sequence };
    return;
  }

  let current;
  function open(lesson, lang = 'en') {
    if (!scenes[lesson?.id]) return;
    current?.close();
    if (!['en','zh','ar'].includes(lang)) lang = 'en';
    const tr = (en, zh, ar) => copy(en, zh, ar)[lang];
    const scene = scenes[lesson.id];
    const { icon } = window.tiktalk;
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    const player = new Audio();
    const dialog = document.createElement('dialog');
    dialog.className = 'tk-coach';
    dialog.lang = lang;
    dialog.dir = lang === 'ar' ? 'rtl' : 'ltr';
    dialog.setAttribute('aria-labelledby', 'tk-coach-title');
    const closeText = tr('Close','关闭','أغلق');
    const hintText = tr('Hint','提示','تلميح');
    const retryText = tr('Practice again','再练一次','تدرّب من جديد');
    const sampleText = tr('Example','示范','مثال');
    const swapText = tr('Switch roles','交换角色','بدّل الأدوار');
    const speakText = tr('Speak','说中文','تحدّث');
    const unavailable = tr('Speech input is unavailable. Please type your reply.','语音输入暂不可用，请打字作答。','الإدخال الصوتي غير متاح. اكتب ردّك.');
    const missed = tr('I didn’t catch that. Try again or type your reply.','没能识别这句话，请再说一次或打字作答。','لم يتضح كلامك. حاول مرة أخرى أو اكتب ردّك.');
    // HTML templates below contain only local course content. Input and the
    // microphone transcript always go through value or textContent.
    dialog.innerHTML = `
      <div class="tc-head">
        <div class="scene-art art-${lesson.id}" aria-hidden="true"></div>
        <div><div class="tc-kicker" id="tc-position"></div><h2 id="tk-coach-title">${lesson.title[lang]}</h2></div>
        <button data-act="close" aria-label="${closeText}" class="tc-close" autofocus>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none"><path d="M5 5l14 14M19 5 5 19"/></svg>
        </button>
      </div>
      <div class="tc-body"></div><p class="tc-status" role="status"></p>`;
    const $ = selector => dialog.querySelector(selector);
    const body = $('.tc-body');
    const announce = message => { $('.tc-status').textContent = message; };
    const status = $('#tc-position');
    let role = 1, turns = sequence(role), step = 0, review = false, finished = false;
    let playing, speech, timer, recordingId = 0, audioId = 0;
    const retry = new Set();
    const index = () => turns[step];

    function silence() {
      ++audioId;
      player.onended = player.onerror = null;
      player.pause();
      if (playing) {
        playing.setAttribute('aria-pressed', 'false');
        playing.innerHTML = icon('sound');
        playing = null;
      }
    }
    function play(button) {
      if (!button) return;
      const toggleOff = button === playing;
      silence();
      stopSpeech();
      announce('');
      if (toggleOff) return;
      const id = audioId;
      playing = button;
      button.setAttribute('aria-pressed','true');
      button.innerHTML = icon('stop');
      const fail = () => {
        if (id !== audioId) return;
        silence();
        announce(tr('Tap the speaker to retry the audio.', '点击扬声器重新播放。', 'اضغط على مكبّر الصوت للمحاولة مجددًا.'));
      };
      player.src = 'assets/audio/' + lesson.id + '-' + button.dataset.clip + '.mp3?v=20261212-2';
      player.onended = () => { if (id === audioId) silence(); };
      player.onerror = fail;
      player.play().catch(fail);
    }

    function stopSpeech() {
      ++recordingId;
      clearTimeout(timer);
      if (!speech) return;
      const rec = speech;
      speech = null;
      try { rec.abort(); } catch {}
      const button = $('[data-act=speak]');
      if (button) {
        button.setAttribute('aria-pressed','false');
        button.querySelector('span').textContent = speakText;
      }
    }
    function speak(button) {
      if (speech) { stopSpeech(); announce(''); return; }
      silence();
      const input = $('#tc-input');
      const id = ++recordingId;
      const finish = (message, text) => {
        if (id !== recordingId) return;
        stopSpeech();
        if (text) {
          input.value = text.slice(0, input.maxLength);
          $('button[type=submit]').disabled = false;
          $('button[type=submit]').focus();
        }
        announce(message);
      };
      try {
        const rec = speech = new Speech();
        rec.lang = 'zh-CN';
        rec.continuous = false;
        rec.interimResults = false;
        rec.onresult = event => {
          const text = event.results[event.resultIndex || 0]?.[0]?.transcript?.trim();
          finish(text ? tr('Check the transcript before submitting.', '确认识别结果后再提交。', 'راجع النص قبل إرسال إجابتك.') : missed, text);
        };
        rec.onnomatch = rec.onend = () => finish(missed);
        rec.onerror = e => finish(e.error === 'no-speech' ? missed : unavailable);
        rec.onstart = () => { if (id === recordingId) announce(tr('Listening…','正在聆听…','جارٍ الاستماع…')); };
        button.setAttribute('aria-pressed','true');
        button.querySelector('span').textContent = tr('Cancel','取消','إلغاء');
        timer = setTimeout(() => finish(missed), 16000);
        announce(tr('Starting microphone…','正在启动麦克风…','جارٍ تشغيل الميكروفون…'));
        rec.start();
      } catch { finish(unavailable); }
    }
    function reset() {
      silence();
      stopSpeech();
      announce('');
    }
    function close() {
      if (current?.close !== close) return;
      current = null;
      reset();
      window.removeEventListener('pagehide', close);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('studyopen', reset);
      if (dialog.open) dialog.close();
      dialog.remove();
    }
    function hide() { if (document.hidden) reset(); }
    const phrase = (zh, pinyin) => `<div class="tc-phrase"><strong dir="ltr" lang="zh">${zh}</strong><span dir="ltr" lang="zh-Latn">${pinyin}</span></div>`;
    const studyText = tr('Study this line','拆解这句话','ادرس هذه الجملة');
    const studyLink = n => window.TikTools?.openLine
      ? `<button type="button" class="text-link tc-study" data-coach-study="${n}" aria-label="${studyText} · ${lesson.lines[n].zh}">${icon('book')}${studyText}</button>`
      : '';
    const label = (text, n) => `<div class="tc-label">${text}${studyLink(n)}</div>`;
    const row = (n, meaning = false) => {
      const line = lesson.lines[n];
      return `<div class="tc-line">
        <button type="button" data-clip="${n}" aria-pressed="false" aria-label="${tr('Listen','听发音','استمع')} · ${line.zh}">${icon('sound')}</button>
        <div>${phrase(line.zh,line.pinyin)}${meaning && lang !== 'zh' ? `<p>${line[lang]}</p>` : ''}</div>
      </div>`;
    };
    const roleLabel = r => scene.roles[r][lang];
    const action = (name,label,kind='text-link') => `<button type="button" class="${kind}" data-act="${name}">${label}</button>`;
    const primary = (name,label) => action(name,label,'button button-primary');
    const mic = `<button type="button" class="text-link" data-act="speak" aria-pressed="false" aria-describedby="tc-privacy">
      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round">
        <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/>
      </svg><span>${speakText}</span></button>`;
    const privacy = tr('Your browser may send speech to its recognition service. TikTalk doesn’t save your audio.',
      '浏览器可能将语音发送给其识别服务。TikTalk 不保存录音。',
      'قد يرسل متصفّحك الصوت إلى خدمة التعرّف على الكلام. لا يحفظ TikTalk تسجيلك.');
    const sample = () => `<div class="tc-sample" hidden>
      ${label(sampleText, index())}
      ${row(index())}
      ${action('pass', tr('Continue with this example','用示范句继续','تابع باستخدام هذا المثال') + icon('arrow'))}
    </div>`;
    function start() {
      reset();
      finished = false;
      const n = index();
      status.innerHTML = `${review ? tr('Review','回练','مراجعة') : tr('Role-play','情景对练','تمثيل الأدوار')} · <bdi dir="ltr">${step + 1} / ${turns.length}</bdi>`;
      const task = lang === 'zh' ? scene.turns[n].cue : lesson.lines[n][lang];
      body.innerHTML = `
        ${n > 0 ? `<div class="tc-partner">
          ${label(roleLabel(1 - role), n - 1)}${row(n - 1, true)}
        </div>` : ''}
        <div class="tc-role"><h3 tabindex="-1">${tr('You','你','أنت')} · ${roleLabel(role)}</h3>
          ${action('swap',swapText)}</div>
        <form autocomplete="off">
          <label for="tc-input">${task}</label>
          <div class="tc-entry">
            <input id="tc-input" type="text" dir="ltr" required maxlength="100" spellcheck="false" autocapitalize="none" autocorrect="off" enterkeyhint="done"
              placeholder="${tr('Chinese or pinyin','输入汉字或拼音','الصينية أو البينيين')}">
            <button type="submit" class="button button-primary" disabled>${tr('Check','检查','تحقّق')}</button>
          </div>
          <div class="tc-options">${Speech ? mic : ''}${action('hint',hintText)}
            ${action('reveal',tr('Show example','看示范','اعرض المثال'))}</div>
        </form>
        <div class="tc-feedback" role="status"></div>${sample()}
        ${Speech ? `<p id="tc-privacy">${privacy}</p>` : ''}`;
      moveToHeading();
      if (n > 0) play($('[data-clip]'));
    }
    function moveToHeading() {
      if (dialog.open) $('h3').focus({preventScroll:true});
      dialog.scrollTop = 0;
    }
    function clue(part, wrong = false, note) {
      retry.add(index());
      const feedback = $('.tc-feedback');
      const text = wrong
        ? tr('Try the wording from this lesson.','试试课文里的说法。','جرّب صياغة الدرس.')
        : tr('A phrase to use','可以用这个词','تعبير مفيد');
      feedback.innerHTML = `${note?.[lang] || text} ${part ? phrase(part.zh,part.pinyin) : ''}`;
      if (!part) reveal(false);
    }
    function reveal(withAudio) {
      retry.add(index());
      $('.tc-sample').hidden = false;
      $('[data-act=reveal]').hidden = true;
      const playerButton = $('.tc-sample [data-clip]');
      if (withAudio) { playerButton.focus(); play(playerButton); }
    }
    function result(outcome) {
      reset();
      const n = index();
      const spec = scene.turns[n];
      const submitted = $('#tc-input').value.trim();
      if (!outcome) retry.add(n);
      const another = !outcome || outcome.model;
      const title = outcome
        ? tr('That works.','这样说可以。','إجابة مناسبة.')
        : tr('Say it with the recording','听示范，跟着说','ردّد الجملة مع التسجيل');
      body.innerHTML = `
        <h3 tabindex="-1" class="tc-answer">${outcome ? icon('check') : ''}${title}</h3>
        ${outcome ? '<p class="tc-yours" dir="ltr" lang="zh"></p>' : ''}
        ${label(sampleText, index())}${row(n)}
        ${another ? `<div class="tc-other"><div class="tc-label">${tr('Another way to say it','换个说法','صياغة أخرى')}</div>
          ${phrase(spec.alternative, spec.pronunciation)}</div>` : ''}
        <div class="tc-footer">${action('repeat',retryText)}
          ${primary('next',(step + 1 < turns.length ? tr('Next turn','下一轮','الدور التالي') : tr('Finish','完成','إنهاء')) + icon('arrow'))}</div>`;
      if (outcome) $('.tc-yours').textContent = submitted;
      moveToHeading();
      play($('[data-clip]'));
    }
    function summary() {
      reset();
      finished = true;
      const closing = role === 0 && turns.includes(2);
      status.textContent = tr('Role-play','情景对练','تمثيل الأدوار');
      body.innerHTML = `
        ${closing ? `<div class="tc-partner">${label(roleLabel(1), 3)}${row(3,true)}</div>` : ''}
        <h3 tabindex="-1" class="tc-answer">${retry.size ? tr('One more pass?','再练一遍？','هل نكرّر التمرين؟') : tr('Conversation complete','对话完成','اكتملت المحادثة')}</h3>
        <p>${retry.size ? tr('Revisit the lines you asked for help with or tried again.','再练刚才看过提示或重试的句子。','راجع الجمل التي احتجت فيها إلى مساعدة أو محاولة أخرى.') :
          tr('Switch roles to practice the other half.','交换角色，把对方的台词也练一遍。','بدّل الأدوار لتتمرّن على الجزء الآخر.')}</p>
        ${(retry.size ? sequence(role,retry) : turns).map(n => row(n)).join('')}
        <div class="tc-footer">
          ${retry.size ? action('swap',swapText) + primary('retry',tr('Review','回练','راجع') + ' · ' + retry.size) :
            action('repeatAll',retryText) + primary('swap',swapText)}
        </div>`;
      moveToHeading();
      if (closing) play($('[data-clip]'));
    }
    function restart(action) {
      if (action === 'swap') role = 1 - role;
      review = action === 'retry';
      turns = sequence(role, review ? retry : null);
      retry.clear();
      step = 0;
      start();
    }
    dialog.addEventListener('input', event => {
      if (event.target.id !== 'tc-input') return;
      if (speech) stopSpeech();
      announce('');
      $('button[type=submit]').disabled = !normalize(event.target.value);
    });
    dialog.addEventListener('submit', event => {
      event.preventDefault();
      if (finished || !$('#tc-input')) return;
      reset();
      const input = $('#tc-input');
      const outcome = checkReply(lesson,index(),input.value);
      if (outcome.matched) result(outcome);
      else { clue(outcome.missing, true, outcome.note); input.focus(); input.select(); }
    });
    dialog.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) {
        if (event.target === dialog) {
          const bounds = dialog.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right ||
              event.clientY < bounds.top || event.clientY > bounds.bottom) close();
        }
        return;
      }
      if (button.dataset.coachStudy !== undefined) {
        reset();
        window.TikTools.openLine(lesson.id + '-' + button.dataset.coachStudy);
        return;
      }
      if (button.dataset.clip !== undefined) play(button);
      const act = button.dataset.act;
      switch (act) {
        case 'close': close(); break;
        case 'speak': speak(button); break;
        case 'hint': reset(); clue(scene.turns[index()].parts[0]); break;
        case 'reveal': reveal(true); break;
        case 'pass': result(null); break;
        case 'repeat': start(); break;
        case 'next': ++step < turns.length ? start() : summary(); break;
        case 'retry': case 'swap': case 'repeatAll': restart(act); break;
      }
    });
    dialog.addEventListener('cancel', close);
    dialog.addEventListener('close', close);
    window.addEventListener('pagehide', close);
    document.addEventListener('visibilitychange', hide);
    document.addEventListener('studyopen', reset);
    document.body.append(dialog);
    current = { close };
    dialog.showModal();
    start();
  }
  window.TikCoach = { open, close: () => current?.close() };
})();
