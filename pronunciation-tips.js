// Reference-side coaching, separate from the audio score. Approximate time can
// prioritize one cue, never diagnose a particular sound or a recitation rule.
// See arxiv.org/abs/2311.07037 (articulation features), OpenLearn Arabic week 1,
// abouttajweed.com (articulation points & ghunnah), Cambridge pronunciation,
// OpenLearn Chinese 1 and UCSD's Pronouncing Mandarin From Pīnyīn Romanization.
(function(root){
  'use strict';
  const clean=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/^[\s.,!?،؛。！？؟…“”"「」]+|[\s.,!?،؛。！？؟…“”"「」]+$/gu,''):'';
  const cue=(part,whole)=>part&&part.toLowerCase()!==whole.toLowerCase()?part+' → '+whole:whole;
  // Prefer the supplied reading, including its word joins and regional variants.
  // Only fall back to an exact, vocalized token in our opening Quran clips.
  const starter=new Map([
    ['فَإِنَّ','Faʾinna'],['إِنَّ','Inna'],['مَعَ','maʿa'],['الْعُسْرِ','l-ʿusri'],['يُسْرًا','yusrā'],
    ['قَالَ','Qāla'],['رَبِّ','rabbi'],['اشْرَحْ','shraḥ'],['لِي','lī'],['صَدْرِي','ṣadrī'],
    ['وَيَسِّرْ','Wayassir'],['أَمْرِي','amrī'],['وَاحْلُلْ','Waḥlul'],['لِّسَانِي','lisānī'],
    ['يَفْقَهُوا','Yafqahū'],['قَوْلِي','qawlī'],['قُلْ','Qul'],['هُوَ','huwa'],['أَحَدٌ','aḥad']
  ].map(([word,latin])=>[word.normalize('NFC'),latin]));

  // Keep short practice labels in the same transliteration the learner sees.
  // A doubled consonant may be marked with a join, e.g. n-nās.
  const arabic=[
    ['nn','Hold one steady nasal n, then release into the vowel.','舌尖抵住上门牙后方，让 n 的鼻音持续一会儿，再接元音。','ثبّت طرف اللسان خلف الأسنان العليا وأبقِ غنّة النون قبل الحركة.'],
    ['mm','Close your lips, hum the m and open into the next vowel.','合上双唇，让 m 的鼻音持续一会儿，再张口。','أطبق الشفتين وأبقِ غنّة الميم ثم افتح الفم للحركة.'],
    ['ʿ','Gently narrow the middle of the throat and keep your voice going through ʿ.','读 ʿ 时喉咙中部轻轻收窄，保持声音连贯，放松着读。','ضيّق وسط الحلق برفق مع استمرار الصوت عند العين.'],
    ['ḥ','Let air pass through a slight narrowing in the middle of your throat. Keep ḥ unvoiced.','读 ḥ 时喉咙中部稍收窄，轻轻送气，声带放松。','مرّر الهواء برفق من وسط الحلق عند الحاء مع الهمس.'],
    ['q','Lift the back of your tongue a little farther back than for k. Close briefly and release.','读 q 时把舌后部抬起，比 k 再靠后一点，短暂挡住气流再放开。','ارفع أقصى اللسان خلف مخرج الكاف قليلًا ثم أطلق صوت القاف.'],
    ['ṣ','Keep the tip near the lower teeth for s and lift the back of the tongue slightly.','舌尖靠近下门牙，发 s 的同时略抬舌后部，让 ṣ 更厚。','قرّب طرف اللسان من الثنايا السفلى وارفع أقصاه قليلًا لتفخيم الصاد.'],
    ['ṭ','For ṭ, touch the gum behind the upper teeth and raise the back of your tongue.','舌尖抵住上门牙根，舌后部略抬，再放开气流发 ṭ。','ضع طرف اللسان عند أصول الثنايا العليا وارفع أقصاه عند الطاء.'],
    ['ḍ','Listen for ḍ. Touch the upper molars gently with the side of your tongue.','听 ḍ 的厚音。用舌头侧边轻贴上排后牙内侧，跟原声慢读。','جرّب ملامسة حافة اللسان للأضراس العليا عند الضاد.'],
    ['ẓ','Touch the edges of the upper front teeth with the tongue tip. Lift the back and use your voice.','舌尖轻贴上门牙边缘，略抬舌后部，带声音送气发 ẓ。','ضع طرف اللسان عند أطراف الثنايا العليا وارفع أقصاه مع الجهر بالظاء.'],
    ['dh','Touch the upper front teeth lightly with your tongue tip and let voiced air flow.','舌尖轻触上门牙边缘，让气流带着声音通过，练习 dh。','قرّب طرف اللسان من أطراف الثنايا العليا وأجرِ صوت الذال مع الجهر.'],
    ['th','Touch the upper front teeth lightly with the tongue tip and blow gently.','舌尖轻触上门牙边缘，轻轻往外送气，练习 th。','قرّب طرف اللسان من أطراف الثنايا العليا ومرّر الهواء برفق عند الثاء.'],
    ['sh','Lift the middle of your tongue towards the roof of your mouth and let the air hiss.','把舌头中部抬向上颚，留一点缝，让气流持续发出 sh。','ارفع وسط اللسان نحو الحنك الأعلى ودع الهواء يمرّ عند الشين.'],
    ['kh','Leave a narrow gap high in the throat near the mouth. Let air flow through it gently.','在喉咙靠近口腔的位置留一道窄缝，轻轻呼气，听 kh 的摩擦声。','ضيّق أعلى الحلق قرب الفم قليلًا ومرّر الهواء برفق عند الخاء.'],
    ['gh','Let your voice flow through a narrow gap high in the throat, near the mouth.','喉咙靠近口腔处稍收窄，保持发声，让 gh 带一点摩擦声。','ضيّق أعلى الحلق قرب الفم قليلًا وأجرِ صوت الغين مع الجهر.'],
    ['bb','Close both lips for b and hold them together a little longer before releasing.','发 b 时双唇闭住，多停一会儿，再一次放开接元音。','أطبق الشفتين للباء المشدّدة وأطِل الإغلاق قليلًا قبل الفتح.'],
    ['ss','Keep a steady stream of air through the doubled s. Listen for its length.','舌尖靠近下门牙，延长 s 的气流，对照原声听它持续多久。','أبقِ الهواء جاريًا في السين المشدّدة واستمع إلى مدّتها.'],
    ['ll','Hold the tongue tip just behind the upper teeth a moment longer for the doubled l.','读 ll 时舌尖抵住上门牙后方，多保持一会儿，再松开。','ثبّت طرف اللسان خلف الأسنان العليا لحظة أطول عند اللام المشدّدة.'],
    ['ā','Open your mouth and hold one steady vowel for ā. Match the recording’s length.','读 ā 时自然张口，保持同一个元音，跟着原声拉长。','افتح الفم لمدّ الألف وحافظ على صوت واحد بقدر ما تسمع.'],
    ['ī','Spread your lips slightly and keep ī steady for as long as you hear it.','读 ī 时嘴角微微展开，舌面前部抬高，跟着原声拉长。','باعد بين زاويتي الفم قليلًا وثبّت مدّ الياء بقدر ما تسمع.'],
    ['ū','Round your lips and sustain ū smoothly. Match the recording’s length.','双唇收圆，保持口形，把 ū 连续拉到和原声一样长。','ضمّ الشفتين وثبّت مدّ الواو بقدر ما تسمع.'],
    ['ʾ','Pause the air very briefly at ʾ, then release gently.','读到 ʾ 时让气流短暂停一下，再轻轻放开。','أوقف جريان الهواء لحظة عند الهمزة ثم أطلقه برفق.']
  ];
  function arabicTip(word,latin,focus,ui){
    const original=latin||starter.get(word);
    if(!original)return;
    const token=original.replace(/\s*·\s*/g,'').replace(/[-‐‑]/g,'').toLowerCase();
    let best, distance=Infinity;
    for(const row of arabic){
      const mark=row[0];
      // jāʾathum contains t + h, not the single sound represented by th.
      if(mark==='th'&&/\p{Script=Arabic}/u.test(word)&&!word.includes('ث'))continue;
      if(mark==='dh'&&/\p{Script=Arabic}/u.test(word)&&!word.includes('ذ'))continue;
      for(let i=token.indexOf(mark);i>=0;i=token.indexOf(mark,i+1)){
        const d=focus==null?0:Math.abs((i+mark.length/2)/token.length-focus);
        if(d<distance){best=row;distance=d;}
      }
    }
    if(best)return {hint:best[1+ui],practice:cue(best[0],original)};
    const onset={
      m:['Start with closed lips. Let the nasal sound flow, then open into the vowel.',
        '先合上双唇，轻轻发出鼻音 m，再张口接元音。','أطبق الشفتين وابدأ بالميم ثم افتحهما للحركة.'],
      f:['Let air flow between the top teeth and lower lip for f.',
        '上门牙轻触下唇，让气流从缝隙吹出，练习 f。','قرّب الشفة السفلى من الأسنان العليا ومرّر الهواء عند الفاء.'],
      b:['Close the lips, then let both open together for b.',
        '轻合双唇，读到 b 时一起放开，马上接元音。','أطبق الشفتين ثم افتحهما معًا عند الباء.'],
      k:['Lift the back of the tongue to the soft palate and release the air for k.',
        '舌头后部轻抵口腔上方偏软的地方，再放开气流发 k。','ارفع مؤخرة اللسان نحو الحنك الرخو ثم أطلق هواء الكاف.'],
      w:['Round your lips at the start. Open into the following vowel in one movement.',
        '从双唇收圆的 w 开始，顺势张开接后面的元音。','ضمّ الشفتين للواو ثم انتقل مباشرة إلى الحركة التالية.']
    }[token[0]];
    if(onset)return {hint:onset[ui],practice:cue(token[0],original)};
    return {hint:[
      'Say the first sound softly, then join it to the rest at the speaker’s pace.',
      '先轻声读出开头，再跟着原声连读整个词，听末尾何时收声。',
      'ردّد الصوت الأول برفق ثم صله ببقية الكلمة بإيقاع التسجيل.'
    ][ui],practice:original};
  }

  const english=[
    [/^(tea|heat|feel|meal|me|he|please|we|be)$/,'see',
      'Smile slightly as in see. Keep the vowel steady through the word.',
      '嘴角微展，先练 see 的长元音，再把这个音带回原词。',
      'ابتسم قليلًا ومدّ صوت العلة في see ثم جرّبه في الكلمة.'],
    [/^(hate|gave|take|patience)$/,'day',
      'Open your mouth slightly, then let your jaw rise as in day.',
      '先练 day 的元音，嘴巴从稍张开滑向微合，再读原词。',
      'ابدأ بحركة مفتوحة ثم ارفع الفك قليلًا كما في day.'],
    [/^(fill|it|sick|is|in|live|since)$/,'sit',
      'Relax your jaw and try the short vowel in sit. Keep it brief in the word.',
      '下巴放松，先练 sit 里短促的 i 音，再把它放回词里。',
      'أرخِ الفك وجرّب صوت العلة القصير في sit ثم انقله إلى الكلمة.'],
    [/^(the|this|that|that's|they|them|there)$/,'th',
      'Touch your upper front teeth lightly with your tongue tip. Let voice and air flow together.',
      '舌尖轻触上门牙边缘，带着声音送气，听 th 的振动。',
      'لامس بطرف اللسان أطراف الأسنان العليا برفق ومرّر الهواء مع اهتزاز الصوت.'],
    [/^breath$/,'th',
      'Finish with your tongue tip near your upper front teeth. Let air out quietly.',
      '收尾时舌尖靠近上门牙，轻轻送气，听词尾 th 的气声。',
      'اختم بطرف اللسان قرب الأسنان العليا مع نفخة خفيفة مهموسة.'],
    [/^salmon$/,'',
      'Leave the l silent. Stress the first syllable and keep the second light.',
      '这里的 l 不发音。重读第一节，第二节轻轻带过。',
      'اترك حرف l صامتًا وانبر المقطع الأول وخفّف الثاني.'],
    [/^coffee$/,'f',
      'Stress the first syllable. Touch the lower lip to the upper teeth for f before the final vowel.',
      '重读第一节。上门牙轻贴下唇送气发 f，接上末尾的 ee。',
      'انبر المقطع الأول والمس الشفة السفلى بالأسنان العليا عند f ثم صِلها بالحركة الأخيرة.'],
    [/^gullible$/,'',
      'Tap three beats and stress the first. Say the last two syllables lightly.',
      '轻拍三下，第一下重读，后两节轻快连起来。',
      'انقر ثلاث نقرات وانبر الأولى ثم صِل المقطعين الأخيرين بخفّة.'],
    [/^(enough|cough)$/,'f',
      'End with f. Let air pass between your top teeth and lower lip.',
      '词尾 gh 读 f。上门牙轻触下唇，让气流从缝隙吹出来。',
      'اختم بصوت f بتمرير الهواء بين الأسنان العليا والشفة السفلى.'],
    [/^(know|knock)$/,'n',
      'Begin with n. Touch the ridge behind your upper front teeth with the tongue tip.',
      '从 n 开始。舌尖碰上门牙后方，让声音轻轻从鼻腔出来。',
      'ابدأ بصوت n والمس بطرف اللسان خلف الأسنان العليا.'],
    [/^sh/,'sh',
      'Round your lips a little and let the air hiss before opening into the vowel.',
      '双唇略收圆，先听 sh 的气流声，再张口接元音。',
      'دوّر شفتيك قليلًا ومرّر الهواء بصوت الشين ثم صِله بالحركة.'],
    [/^ch/,'ch',
      'Stop the air briefly behind your upper teeth, then release into sh in one motion.',
      '舌尖在上门牙后挡一下气流，接着放开成 sh，一气发完 ch。',
      'أوقف الهواء قليلًا خلف الأسنان العليا ثم أطلقه نحو الشين بحركة واحدة.'],
    [/^(have|gave|live|dove|of|over)$/,'v',
      'Touch your top teeth to the lower lip. Keep your voice buzzing through v.',
      '上门牙轻触下唇，保持发声，感受 v 的振动。',
      'لامس الشفة السفلى بالأسنان العليا وحافظ على اهتزاز الصوت عند v.'],
    [/^book$/,'',
      'Round your lips slightly. Listen for a brief vowel between b and k.',
      '双唇稍收圆，注意 b 和 k 之间的元音很短。',
      'دوّر الشفتين قليلًا وانتبه إلى قصر الحركة بين b وk.'],
    [/^song$/,'ng',
      'Lift the back of your tongue for ng. Finish on a nasal hum.',
      '读到 ng 时抬起舌后部，用鼻音收尾。',
      'ارفع مؤخرة اللسان عند ng واختم بصوت أنفي.'],
    [/^(like|my|i|try|by|flying|night)$/,'eye',
      'Move from open to almost closed in one smooth vowel, as in eye.',
      '先练 eye 的元音，嘴巴从张开滑向微合，让声音连起来。',
      'انتقل من الفم المفتوح إلى شبه المغلق بحركة سلسة كما في eye.'],
    [/^p/,'p',
      'Close both lips briefly. Let them open with a small puff of air for p.',
      '双唇先闭合，再轻轻弹开，感受 p 的一小股气流。',
      'أطبق الشفتين ثم افتحهما مع دفعة هواء صغيرة عند p.'],
    [/^f/,'f',
      'Let air pass between the upper teeth and lower lip before the vowel.',
      '上门牙轻触下唇，先送气发 f，再接元音。',
      'مرّر الهواء بين الأسنان العليا والشفة السفلى قبل الحركة.'],
    [/^w/,'w',
      'Start with rounded lips and open straight into the vowel.',
      '起音时双唇收圆，再顺势张开，连到后面的元音。',
      'دوّر الشفتين في البداية ثم انتقل مباشرة إلى الحركة.'],
    [/^h/,'h',
      'Start with a gentle breath. Let the vowel follow right away.',
      '先轻轻呼气，马上接上元音，听 h 和元音如何连起来。',
      'ابدأ بزفير خفيف ثم صِله بالحركة مباشرة.'],
    [/[ktp]$/,'',
      'Listen for where the final consonant cuts off and stop there without adding a vowel.',
      '听原声末尾在哪儿收住，跟着停住，词尾不加元音。',
      'استمع إلى موضع توقف الحرف الأخير وقف عنده دون إضافة حركة.']
  ];
  function englishTip(word,focus,ui){
    const s=word.toLowerCase().replace(/’/g,"'");
    const options=english.filter(([pattern])=>pattern.test(s));
    const first=focus!=null&&focus<.28&&options.find(([,part])=>s.startsWith(part)&&part);
    const last=focus!=null&&focus>.72&&options.find(([,part])=>part==='v'&&/ve$/.test(s)||!part);
    const row=first||last||options[0];
    if(row)return {hint:row[2+ui],practice:cue(row[1],word)};
  }

  const tones=[
    ['Keep this syllable light and brief. Tap once as you say it.','轻声短促，轻轻带过，听听它比前一节短多少。','انطق المقطع بخفّة واقصر مدّته.'],
    ['Keep the pitch high and level. Trace a flat line with one finger.','一声读得高而平，用手指平着划一条线。','ثبّت صوتك على نغمة عالية وارسم خطًا أفقيًا بإصبعك.'],
    ['Start in the middle and glide up. Lift your finger with your voice.','二声从中间往上扬，手指跟着声音抬起来。','ابدأ من طبقة متوسطة وارفع صوتك تدريجيًا مع إصبعك.'],
    ['Start low and dip. Listen for how far the pitch rises at the end in this phrase.','三声先压低，跟着原声听句中这个音的尾部回升多少。','ابدأ بطبقة منخفضة واخفضها قليلًا ثم استمع إلى مقدار الارتفاع في آخر المقطع.'],
    ['Start high and drop quickly. Move your finger down in one stroke.','四声从高处快速降下来，手指跟着往下一划。','ابدأ عاليًا واهبط بسرعة وحرّك إصبعك إلى أسفل.']
  ];
  function chineseTip(word,latin,focus,ui){
    const pinyin=latin||({你好:'Nǐ hǎo',谢谢:'Xièxie',喂:'Wéi',鱼:'Yú',可以:'Kěyǐ',给你:'Gěi nǐ',吗:'ma',了:'le'})[word];
    if(!pinyin||typeof pinyin!=='string')return;
    const syllables=pinyin.toLowerCase().normalize('NFD');
    const marks=Array.from(syllables.matchAll(/[\u0304\u0301\u030c\u0300]|[1-5]/gu),
      m=>({tone:/\d/.test(m[0])?Number(m[0])%5:' \u0304\u0301\u030c\u0300'.indexOf(m[0]),index:m.index}));
    if(marks[0]?.tone===3&&marks[1]?.tone===3&&
      (Array.from(word).length===2||/^(你好|我好|可以|给你)/.test(word))){
      return {practice:pinyin,hint:[
        'Two third tones together. Raise your pitch on the first, then dip low on the second.',
        '两个三声连读，前一个读成上扬的二声，后一个压低。',
        'عند تتابع نغمتين ثالثتين ارفع الأولى مثل النغمة الثانية ثم اخفض التالية.'
      ][ui]};
    }
    if(/^谢谢/.test(word)){
      return {practice:pinyin,hint:[
        'Drop the pitch on the first xiè. Keep the second xie short and light.',
        '第一个 xiè 从高往下降，第二个 xie 读得短而轻。',
        'اخفض النغمة في xiè الأولى ثم انطق xie الثانية بخفّة وسرعة.'
      ][ui]};
    }
    if(/^[yjqx]u\u0308?/.test(syllables))return {practice:pinyin,hint:[
      'Keep your tongue high and forward as for i, then round your lips for ü.',
      '舌面前部像发 i 一样抬高，再把嘴唇收圆，练习 ü。',
      'ارفع مقدمة اللسان كما في i ثم دوّر الشفتين لصوت ü.'
    ][ui]};
    if(!marks.length&&!/^(吗|了|的|呢|吧|么|们|着|过)$/.test(word))return;
    // Unmarked neutral syllables make a character index ambiguous in joined
    // pinyin. In that case, point to the visibly marked vowel itself.
    const pick=marks.length&&focus!=null?marks.reduce((a,b)=>
      Math.abs(b.index/syllables.length-focus)<Math.abs(a.index/syllables.length-focus)?b:a):marks[0];
    const tone=pick?pick.tone:0;
    const mark=pick?syllables[pick.index]:'';
    const vowel=pick&&pick.index>0&&/\p{M}/u.test(mark)?
      syllables.slice(pick.index-(syllables[pick.index-1]==='\u0308'?2:1),pick.index+1).normalize('NFC'):'';
    const icon=['','→','↗','↘↗','↘'][tone];
    const practice=vowel&&Array.from(word).length>1?cue(vowel+' '+icon,pinyin):icon?pinyin+'  '+icon:pinyin;
    return {hint:tones[tone][ui],practice};
  }
  function get(lang,word,latin,ui,focus){
    const i=ui==='zh'?1:ui==='ar'?2:0;
    const position=Number.isFinite(focus)&&focus>=0&&focus<=1?focus:null;
    word=clean(word);latin=clean(latin);
    const item=lang==='ar'?arabicTip(word,latin,position,i):
      lang==='en'?englishTip(word,position,i):lang==='zh'?chineseTip(word,latin,position,i):null;
    if(item)return item;
    const hint=position!=null&&position>.66?
      ['Replay the ending, copy where the sound stops, then say the whole word.',
        '重听词尾，跟着原声一起收住，再连读整个词。','أعد سماع النهاية وقلّد موضع توقف الصوت ثم ردّد الكلمة.']:
      ['Listen once and copy just the first sound. Then say the whole word slowly.',
        '先听原声，只模仿开头的音。再把整个词慢慢连起来。','استمع وقلّد الصوت الأول وحده ثم ردّد الكلمة ببطء.'];
    return {hint:hint[i],practice:latin||word||['Listen and repeat','听一遍，跟读一遍','استمع وردّد'][i]};
  }
  root.PronunciationTips={get};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.PronunciationTips;
})(typeof window==='undefined'?globalThis:window);
