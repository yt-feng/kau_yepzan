// Keep a word’s meaning tied to its turn. E.g. 来 is an order in the first
// line but part of “coming right up” in the last one. Punctuation stays put.
window.TikStudyData = (() => {
  const chunks = {
    noodles: ['来|一碗|牛肉面|。','要|放|辣椒|吗|？','不要|辣|，|谢谢|。','好|，|马上|来|。'],
    tea: ['一杯|奶茶|，|少冰|。','要|几分|糖|？','半糖|就好|。','好|，|稍等|。'],
    metro: ['请问|，|地铁站|怎么|走|？','一直|往前|走|。','到|路口|要|拐弯|吗|？','对|，|往左|拐|就|到|了|。'],
    market: ['这|橘子|多少钱|一斤|？','八|块钱|一斤|。','那|我|要|两斤|。','好|，|给|您|挑|几个|甜|的|。'],
    friends: ['明天|几点|见|？','三点|怎么样|？','三点|我|还|在|上课|。','那|就|四点|吧|。'],
    photo: ['能|帮|我|拍|张|照|吗|？','当然|。|横着|拍|还是|竖着|拍|？','竖着|拍|，|谢谢|！','好|，|看|镜头|！']
  };
  const gloss = {
    我们:['wǒmen','us, we','نحن، لنا'], 两碗:['liǎng wǎn','two bowls of','طبقان من'], 火车站:['huǒchēzhàn','train station','محطة القطار'],
    来:['lái','I’ll have…','أريد…'], 一碗:['yì wǎn','a bowl of','طبق من'], 牛肉面:['niúròumiàn','beef noodles','نودلز باللحم البقري'],
    要:['yào','want, would like','يريد'], 放:['fàng','to add, to put in','يضيف'], 辣椒:['làjiāo','chili pepper','فلفل حار'], 吗:['ma','marks a yes-or-no question','أداة سؤال إجابته نعم أو لا'],
    不要:['bú yào','don’t want','لا أريد'], 辣:['là','spicy','حارّ'], 谢谢:['xièxie','thank you','شكرًا'], 好:['hǎo','okay, sure','حسنًا'], 马上:['mǎshàng','right away','حالًا'],
    一杯:['yì bēi','a cup of','كوب من'], 奶茶:['nǎichá','milk tea','شاي بالحليب'], 少冰:['shǎo bīng','less ice','ثلج أقل'],
    几分:['jǐ fēn','how much of the usual amount?','أي نسبة من الكمية المعتادة؟'], 糖:['táng','sugar','سكّر'], 半糖:['bàn táng','half the usual sugar','نصف كمية السكّر'], 就好:['jiù hǎo','will be fine, is enough','يكفي'], 稍等:['shāo děng','please wait a moment','انتظر لحظة من فضلك'],
    请问:['qǐngwèn','excuse me, may I ask…','عفوًا، هل لي أن أسأل…'], 地铁站:['dìtiězhàn','subway station','محطة المترو'], 怎么:['zěnme','how','كيف'], 走:['zǒu','to go, to walk','يذهب مشيًا'], 一直:['yìzhí','all the way, keep going','باستمرار'], 往前:['wǎng qián','forward, ahead','إلى الأمام'],
    到:['dào','to reach, arrive','يصل'], 路口:['lùkǒu','intersection','تقاطع'], 拐弯:['guǎiwān','to turn','ينعطف'], 对:['duì','yes, that’s right','صحيح'], 往左:['wǎng zuǒ','to the left','إلى اليسار'], 拐:['guǎi','turn','انعطف'], 就:['jiù','then, right away','عندها'], 了:['le','signals a new situation','تدلّ على تغيّر الحال'],
    这:['zhè','this, these','هذا، هذه'], 橘子:['júzi','mandarin orange','يوسفي'], 多少钱:['duōshao qián','how much does it cost?','كم السعر؟'], 一斤:['yì jīn','one jin (500 g in mainland China)','جين واحد (٥٠٠ غرام في البر الرئيسي للصين)'], 八:['bā','eight','ثمانية'], 块钱:['kuài qián','yuan, in everyday speech','يوان في الكلام اليومي'], 那:['nà','in that case','إذًا'], 我:['wǒ','I, me','أنا'], 两斤:['liǎng jīn','two jin (1 kg in mainland China)','جينان (كيلوغرام في البر الرئيسي للصين)'],
    给:['gěi','for','لـ'], 您:['nín','you, politely','أنت بصيغة الاحترام'], 挑:['tiāo','pick out, choose','يختار'], 几个:['jǐ ge','a few','بضعة'], 甜:['tián','sweet','حلو'], 的:['de','stands in for the fruit in “sweet ones”','تحلّ محل الفاكهة في «الحلو منها»'],
    明天:['míngtiān','tomorrow','غدًا'], 几点:['jǐ diǎn','what time?','في أي ساعة؟'], 见:['jiàn','to meet','يلتقي'], 三点:['sān diǎn','three o’clock','الساعة الثالثة'], 怎么样:['zěnmeyàng','how about…?','ما رأيك؟'], 还:['hái','still','ما زال'], 在:['zài','marks an action in progress','تدل على فعل مستمر'], 上课:['shàngkè','to be in class','يحضر الدرس'], 四点:['sì diǎn','four o’clock','الساعة الرابعة'], 吧:['ba','softens a suggestion','تلطّف الاقتراح'],
    能:['néng','could, can','يمكن'], 帮:['bāng','help','يساعد'], 拍:['pāi','take a photo','يلتقط صورة'], 张:['zhāng','measure word for photos','وحدة عدّ الصور'], 照:['zhào','photo (short for 照片)','صورة'], 当然:['dāngrán','of course','بالطبع'], 横着:['héngzhe','horizontally, landscape','بشكل أفقي'], 还是:['háishi','or, in a choice question','أم في سؤال الاختيار'], 竖着:['shùzhe','vertically, portrait','بشكل عمودي'], 看:['kàn','look at','انظر إلى'], 镜头:['jìngtóu','camera lens','عدسة الكاميرا']
  };
  const sense = {
    'noodles-3来':['lái','to come, be on the way','يأتي، في الطريق'],
    'metro-2要':['yào','need to, should','ينبغي'],
    'friends-3就':['jiù','let’s settle on…','فلنتفق على…']
  };
  // A small phrase bank lets learners change the order, destination, quantity
  // or plan, then hear and reconstruct what they actually want to say.
  const variants = [
    ['noodles','来两碗牛肉面。','Lái liǎng wǎn niúròumiàn.','Two bowls of beef noodles, please.','طبقين من نودلز اللحم البقري، من فضلك.','来|两碗|牛肉面|。'],
    ['noodles','来一碗汤。','Lái yì wǎn tāng.','A bowl of soup, please.','طبق حساء، من فضلك.','来|一碗|汤|。'],
    ['noodles','少放点辣椒。','Shǎo fàng diǎn làjiāo.','Just a little chili, please.','قليل من الفلفل الحار من فضلك.','少|放|点|辣椒|。'],
    ['tea','半糖，去冰。','Bàn táng, qù bīng.','Half sugar, no ice.','نصف كمية السكّر، من دون ثلج.','半糖|，|去冰|。'],
    ['tea','一杯奶茶，不要糖。','Yì bēi nǎichá, bú yào táng.','One milk tea, no sugar.','كوب شاي بالحليب من دون سكّر.','一杯|奶茶|，|不要|糖|。'],
    ['tea','一杯咖啡，少冰。','Yì bēi kāfēi, shǎo bīng.','One coffee with less ice.','كوب قهوة مع قليل من الثلج.','一杯|咖啡|，|少冰|。'],
    ['metro','请问，火车站怎么走？','Qǐngwèn, huǒchēzhàn zěnme zǒu?','Excuse me, how do I get to the train station?','عفوًا، كيف أصل إلى محطة القطار؟','请问|，|火车站|怎么|走|？'],
    ['metro','请问，洗手间在哪儿？','Qǐngwèn, xǐshǒujiān zài nǎr?','Excuse me, where is the restroom?','عفوًا، أين الحمّام؟','请问|，|洗手间|在|哪儿|？'],
    ['metro','到路口往右拐。','Dào lùkǒu wǎng yòu guǎi.','Turn right at the intersection.','انعطف يمينًا عند التقاطع.','到|路口|往右|拐|。'],
    ['market','我要一斤。','Wǒ yào yì jīn.','I’ll take one jin.','أريد جينًا واحدًا.','我|要|一斤|。'],
    ['market','苹果多少钱一斤？','Píngguǒ duōshao qián yì jīn?','How much are the apples per jin?','بكم الجين من التفاح؟','苹果|多少钱|一斤|？'],
    ['market','能便宜一点吗？','Néng piányi yìdiǎn ma?','Could you lower the price a little?','هل يمكنك خفض السعر قليلًا؟','能|便宜|一点|吗|？'],
    ['friends','六点怎么样？','Liù diǎn zěnmeyàng?','How about six?','ما رأيك في السادسة؟','六点|怎么样|？'],
    ['friends','今天几点见？','Jīntiān jǐ diǎn jiàn?','What time shall we meet today?','في أي ساعة نلتقي اليوم؟','今天|几点|见|？'],
    ['friends','那就明天吧。','Nà jiù míngtiān ba.','Let’s make it tomorrow, then.','فلنلتقِ غدًا إذًا.','那|就|明天|吧|。'],
    ['photo','能帮我们拍张照吗？','Néng bāng wǒmen pāi zhāng zhào ma?','Could you take a photo of us?','هل يمكنك أن تلتقط لنا صورة؟','能|帮|我们|拍|张|照|吗|？'],
    ['photo','横着拍，谢谢！','Héngzhe pāi, xièxie!','Landscape, thanks!','أفقية، شكرًا!','横着|拍|，|谢谢|！'],
    ['photo','能再拍一张吗？','Néng zài pāi yì zhāng ma?','Could you take one more?','هل يمكنك التقاط صورة أخرى؟','能|再|拍|一张|吗|？']
  ];
  const split = (s, id) => s.split('|').map(text => {
    const words = sense[id + text] || gloss[text];
    return words ? {text, pinyin: words[0], en: words[1], ar: words[2]} : {text};
  });
  const turns = (window.MANDARIN || []).flatMap(scene => scene.lines.map((line, i) => {
    const id = scene.id + '-' + i;
    return {...line, scene:scene.id, id, parts:split(chunks[scene.id][i], id)};
  }));
  const more = variants.map(([scene,zh,pinyin,en,ar,s],i) => ({
    scene,zh,pinyin,en,ar,id:'v'+i,parts:split(s, i===7?'where':'v'+i)
  }));
  // 在 in a question about location is different from the progressive marker.
  more[7].parts.find(p => p.text === '在').en = 'to be at';
  more[7].parts.find(p => p.text === '在').ar = 'يوجد في';
  return {turns, more, all:turns.concat(more), gloss};
})();
