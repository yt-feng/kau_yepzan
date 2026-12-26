// Course settings remain independent of the interface locale. Use the existing
// course records as the source of truth for levels changed in a lesson.
(function(root){
  'use strict';
  const key='tiktalk.learner.v1';
  const tracks={quran:['zh','en','ar'],arabic:['zh'],en:['zh','ar','en'],zh:['en','ar']};
  const levels=['starter','guided','independent'], stages=['sound','word','verse'];
  const nativeCodes='zh en ar es fr de id ms ur tr fa hi bn ru ja ko pt it nl th vi tl sw ta te pa he ps so uz'.split(' ');
  const locale=()=>root.tiktalk?.lang||'en';
  const fallback=new Map();
  function get(k){
    if(fallback.has(k))return fallback.get(k);
    try{return localStorage.getItem(k);}catch{return null;}
  }
  function put(k,v){
    try{localStorage.setItem(k,v);fallback.delete(k);return true;}
    catch{fallback.set(k,v);return false;}
  }
  function load(k){
    try{const v=JSON.parse(get(k));if(v&&typeof v==='object'&&!Array.isArray(v))return v;}catch{}
    return {};
  }
  const trackKey=(course,teach)=>course==='en'?'tiktalk.learning.v1':
    course==='arabic'?'tiktalk.arabic.shorts.v1':teach==='en'?'tiktalk.chineseEn.v1':'tiktalk.chinese.v1';
  function read(course,requested){
    const p=load(key);
    if(!Object.hasOwn(tracks,course))course=Object.hasOwn(tracks,p.course)?p.course:'quran';
    const native=nativeCodes.includes(p.native)||p.native==='other'?p.native:'';
    const languages=tracks[course];
    const known=course==='zh'?get('tiktalk.teach'):course==='en'?load(trackKey('en')).exampleLanguage:p[course]?.teach;
    const teach=[requested,known,locale(),...languages].find(code=>languages.includes(code));
    const source=course==='quran'?p.quran:load(trackKey(course,teach));
    const level=course==='quran'?source?.level:course==='arabic'?levels[stages.indexOf(source.level)]:levels[Number(source.level)-1];
    return {course,teach,native,level:levels.includes(level)?level:course==='quran'&&teach==='ar'?'independent':'starter'};
  }
  function apply(profile,restart=false){
    const {course,teach,native,level}=profile;
    const p=load(key);
    if(course==='quran'){
      if(restart||p.quran?.level!==level)root.QuranDifficulty?.resetHistory?.(rootStorage());
      p.quran={level,teach};
    }
    else{
      const k=trackKey(course,teach), state=load(k);
      if(course==='arabic')state.level=stages[levels.indexOf(level)];
      else{
        const value=levels.indexOf(level)+1;
        if(restart||value!==(Number(state.level)||1)){
          state.levelSetAt=Date.now();
          state.activeId='';
        }
        state.level=value;
        state.onboarded=true;
        if(course==='zh'){
          put('tiktalk.teach',teach);
          // A new track starts with matching subtitles. Keep deliberate
          // subtitle overrides such as bilingual or captions off.
          if(!get('tiktalk.chineseCC')&&!state.captions)state.captions=teach;
        }else state.exampleLanguage=teach;
      }
      put(k,JSON.stringify(state));
    }
    put('tiktalk.lastPath',course);
    return put(key,JSON.stringify({...p,course,native}));
  }
  function rootStorage(){try{return root.localStorage;}catch{return null;}}
  function setLevel(course,level){
    if(!Object.hasOwn(tracks,course)||!levels.includes(level))return false;
    return apply({...read(course),level});
  }
  function reset(course){
    if(!Object.hasOwn(tracks,course))return;
    const p=load(key);
    if(course==='quran'){
      delete p.quran;
      root.QuranDifficulty?.resetHistory?.(rootStorage());
    }
    else{
      if(course==='arabic')try{localStorage.removeItem('tiktalk.arabic.adapt.v1');}catch{}
      const k=trackKey(course,read(course).teach), s=load(k);
      delete s.level;delete s.levelSetAt;
      put(k,JSON.stringify(s));
    }
    if(p.course===course)delete p.course;
    put(key,JSON.stringify(p));
  }
  function labels(){
    const {tr}=root.tiktalk;
    return {
      courses:{quran:tr('Quran Arabic','古兰经阿语','لغة القرآن'),arabic:tr('Everyday Arabic','日常阿语','العربية اليومية'),
        en:tr('English','英语','الإنجليزية'),zh:tr('Mandarin','中文','الصينية')},
      languages:{zh:tr('Chinese','中文','الصينية'),en:tr('English','英语','الإنجليزية'),ar:tr('Arabic','阿语','العربية')},
      level:[tr('Beginner','零基础','مبتدئ'),tr('Some basics','有基础','لديّ أساسيات'),tr('Independent','能独立读','متقدّم')]
    };
  }
  function nativeChoices(){
    const {tr}=root.tiktalk, names=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames([locale()],{type:'language'}):null;
    const {languages}=labels();
    return [['',tr('Skip for now','暂不选择','لاحقًا')],...nativeCodes.map(id=>[id,languages[id]||names?.of(id)||id]),['other',tr('Other','其他语言','أخرى')]];
  }
  function homeButton(course,teach){
    const {tr,icon}=root.tiktalk;
    const chosen=Object.hasOwn(tracks,course);
    const profile=read(course,teach), text=labels(), subject=text.courses[profile.course];
    const language=text.languages[profile.teach];
    const support=course==='en'?tr('Examples in '+language,language+'对照','أمثلة باللغة '+language):
      tr('Taught in '+language,language+'讲解','شرح باللغة '+language);
    const summary=[subject,support,text.level[levels.indexOf(profile.level)]].join(' · ');
    const lead=chosen&&(Object.hasOwn(tracks,load(key).course)||get('tiktalk.lastPath')===course)?summary:tr('What would you like to learn?','你想学什么？','ماذا تريد أن تتعلّم؟');
    return `<button type="button" id="ttLearner" aria-haspopup="dialog">
      ${icon('globe')}<strong>${lead}</strong>
      <span>${tr('Languages & level','语种与起点','اللغات والمستوى')}${icon('arrow')}</span></button>`;
  }
  function link(course,teach){
    const base={zh:'chinese.html',en:'learn.html',arabic:'arabic.html',quran:'quran.html'}[course];
    const params=new URLSearchParams({lang:course==='arabic'?'zh':locale()});
    if(course==='zh')params.set('teach',teach);
    if(course==='en')params.set('play','round');
    return base+'?'+params;
  }
  function open(current,initialTeach){
    const {tr,icon}=root.tiktalk, text=labels();
    const home=document.body.dataset.page==='home';
    const profile=read(current,initialTeach);
    let course=profile.course, teach=profile.teach, choseLevel=false;
    const dialog=document.createElement('dialog');
    dialog.className='tl-settings';
    dialog.setAttribute('aria-labelledby','tl-heading');
    const choices=(items,selected)=>items.map(([value,label])=>`<option value="${value}"${value===selected?' selected':''}>${label}</option>`).join('');
    const radio=(group,value,label,checked)=>`<label><input type="radio" name="${group}" value="${value}"${checked?' checked':''}><span>${label}</span></label>`;
    const chars={quran:icon('book'),arabic:icon('audio'),en:'Aa',zh:'文'};
    const nativeOptions=nativeChoices();
    dialog.innerHTML=`<form>
      <header><h2 id="tl-heading">${tr('Learning settings','学习设置','إعدادات التعلّم')}</h2>
        <button type="button" aria-label="${tr('Close','关闭','إغلاق')}">×</button></header>
      <fieldset class="tl-targets"><legend>${tr('What do you want to learn?','想学哪门语言？','ماذا تريد أن تتعلّم؟')}</legend>
        <div>${Object.entries(text.courses).map(([id,label])=>radio('course',id,'<b aria-hidden="true">'+chars[id]+'</b>'+label,id===course)).join('')}</div></fieldset>
      <div class="tl-languages"><label><span id="tl-teach"></span><select name="teach"></select></label>
        <label>${tr('Native language (optional)','母语（可选）','اللغة الأم (اختياري)')}<select name="native">${choices(nativeOptions,profile.native)}</select></label></div>
      <small id="tl-note"></small>
      <fieldset class="tl-levels"><legend>${tr('Where would you like to start?','从什么水平开始？','من أي مستوى تبدأ؟')}</legend>
        <div>${levels.map((id,i)=>radio('level',id,text.level[i],id===profile.level)).join('')}</div></fieldset>
      <p id="tl-preview" aria-live="polite"></p>
      <a id="tl-check">${icon('audio')}${tr('Check my level in 3 questions','做 3 道听力题，测测水平','اختبر مستواي بثلاثة أسئلة')}</a>
      <button type="submit">${tr('Save and continue','保存并继续','حفظ ومتابعة')}${icon('arrow')}</button>
    </form>`;
    const form=dialog.querySelector('form'), fields=form.elements;
    function preview(){
      const url=new URL(link(course,teach),location.href);
      url.searchParams.delete('play');
      url.searchParams.delete('teach');
      url.searchParams.set('start','1');
      url.searchParams.set('check','1');
      url.searchParams.set('support',teach);
      dialog.querySelector('#tl-check').href=url.href;
      const descriptions={
        quran:[
          tr('Short clips with Latin pronunciation and meaning. Tap a line to hear it again.','选中文讲解，先跟老师学词。听诵读时有拉丁注音和译文。','ابدأ بمقاطع قصيرة مع النطق بالحروف اللاتينية والمعنى. اضغط لإعادة الاستماع.'),
          tr('Read longer passages with help when needed.','尝试更长的段落，需要时看注音。','اقرأ مقاطع أطول واستعن بالنطق عند الحاجة.'),
          tr('Explore every chapter and listen without pronunciation hints.','听完整篇目，练习脱离注音读原文。','استمع إلى جميع السور واقرأ من دون مساعدة النطق.')
        ],
        arabic:[
          tr('Hear short sounds and repeat with the speaker.','中文老师带练，同一个词换场景再听。','استمع إلى المقاطع الصوتية وردّدها.'),
          tr('Recognize a word across different scenes.','换个场景，再认一次熟悉的词。','ميّز الكلمات في مشاهد مختلفة.'),
          tr('Follow whole sentences in context.','听完整句，练习在真实场景里运用。','استمع إلى جمل كاملة في سياقها.')
        ]
      };
      const general=[tr('Begin with common phrases.','先听生活里最常用的短句。','ابدأ بعبارات شائعة.'),
        tr('Practise familiar phrases in different situations.','在不同场景里，听懂熟悉的表达。','تدرّب على العبارات في مواقف مختلفة.'),
        tr('Try longer, more challenging conversations.','试试更长、更有挑战的对话。','جرّب محادثات أطول وأكثر صعوبة.')];
      dialog.querySelector('#tl-preview').textContent=(descriptions[course]||general)[levels.indexOf(fields.level.value)];
    }
    function refresh(){
      const list=tracks[course];
      dialog.querySelector('#tl-teach').textContent=course==='en'?tr('Example translations','例句对照语言','ترجمة الأمثلة'):tr('I learn best in','我擅长的语言','لغة الشرح المفضلة');
      fields.teach.innerHTML=choices(list.map(code=>[code,text.languages[code]]),teach);
      fields.teach.disabled=list.length===1;
      dialog.querySelector('#tl-note').textContent=course==='arabic'?tr('Everyday Arabic is taught in Chinese.','日常阿语目前提供中文讲解。','العربية اليومية متاحة بشرح صيني.'):
        tr('Choose a language you know well. It can differ from your native language.','用你擅长的语言讲解，可以和母语不同。','اختر لغة تجيدها للشرح، وقد تختلف عن لغتك الأم.');
      fields.level.value=read(course,teach).level;
      preview();
    }
    form.onchange=e=>{
      if(e.target.name==='course'){
        course=fields.course.value;
        choseLevel=false;
        teach=read(course).teach;
        refresh();
      }else if(e.target.name==='teach'){
        teach=fields.teach.value;
        if(course==='zh'||(course==='quran'&&!choseLevel))fields.level.value=read(course,teach).level;
        preview();
      }else if(e.target.name==='level'){choseLevel=true;preview();}
    };
    refresh();
    dialog.querySelector('#tl-check').onclick=()=>{
      try{sessionStorage.setItem('tiktalk.check.draft',JSON.stringify({course,teach,native:fields.native.value,level:fields.level.value}));}catch{}
    };
    document.body.append(dialog);
    return new Promise(resolve=>{
      let saved=false;
      dialog.onclose=()=>{dialog.remove();resolve(saved);};
      dialog.querySelector('header button').onclick=()=>dialog.close();
      dialog.onclick=e=>{
        const b=dialog.getBoundingClientRect();
        if(e.target===dialog&&(e.clientY<b.top||e.clientY>b.bottom||e.clientX<b.left||e.clientX>b.right))dialog.close();
      };
      form.onsubmit=e=>{
        e.preventDefault();
        apply({course,teach,native:fields.native.value,level:fields.level.value});
        saved=true;
        dialog.close();
        if((!home&&current!==course)||(course==='arabic'&&locale()!=='zh'))location.assign(link(course,teach));
      };
      dialog.showModal();
    });
  }
  root.TikLearner={read,open,setLevel,reset,homeButton,key,apply,labels,nativeChoices,tracks,levels,stages};
})(window);
