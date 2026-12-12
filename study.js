// The lesson and the standalone page share this reader, including its history.
// Text from searches, translation services and local storage is always escaped.
window.startStudy = function () {
  const {tr,lang,icon} = window.tiktalk;
  const D=window.TikDictionary, T=window.TikTranslate, S=window.TikStudy, data=window.TikStudyData;
  const lines=[...data.all,...window.TikExamples];
  const lineById=id=>lines.find(x=>x.id===id);
  const localLang=lang==='ar'?'ar':'en';
  const lessonName=id=>window.MANDARIN.find(x=>x.id===id)?.title[lang];
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const text=(s,l)=>`<bdi lang="${l}" dir="${l==='ar'?'rtl':'ltr'}">${e(s)}</bdi>`;
  const section=t=>`<h3 class="study-sub">${t}</h3>`;
  const tools=document.getElementById('studyPage');
  const shell=tools||document.createElement('dialog');
  const titles={
    dictionary:tr('Dictionary','词典','القاموس'),
    translate:tr('Translate','翻译','الترجمة'),
    review:tr('My words','生词本','كلماتي')
  };
  const listen=tr('Listen','听发音','استمع');
  const sentence=tr('Practice this sentence','练习这句话','تدرّب على هذه الجملة');
  const saveLabel=tr('Save','收藏','احفظ');
  const savedLabel=tr('Saved','已收藏','محفوظ');
  const wait=tr('Loading dictionary…','正在加载词典…','جارٍ تحميل القاموس…');
  const loadError=tr('Couldn’t load this resource. Check your connection and try again.','资源加载失败，请检查连接后重试。','تعذّر التحميل. تحقّق من الاتصال وأعد المحاولة.');
  const storageError=tr('Saved for this visit only. Browser storage is unavailable.','浏览器不能保存数据，本次访问期间有效。','الحفظ لهذه الزيارة فقط لأن التخزين غير متاح.');
  const examples=tr('Try a phrase','试试这些表达','جرّب عبارة');

  const showWord=tr('Tap a word to look it up','点中文词语查释义','اضغط على كلمة لمعرفة معناها');
  const route=mode=>'tools.html?mode='+mode;
  const modeOfURL=()=>new URLSearchParams(location.search).get('mode');
  const action=(key,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-do="${key}" ${attrs}>${label}</button>`;
  const listenBtn=(key,label=listen)=>action(key,icon('sound')+'<span>'+label+'</span>','utility');
  const marker=(name,cls='')=>`<span class="${cls}">${name}</span>`;
  const assets={};
  function lib(name,global) {
    if(window[global]) return Promise.resolve(window[global]);
    if(!assets[name]) assets[name]=new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      el.src='assets/vendor/'+name+'.js?v=1';
      el.onload=()=>window[global]?resolve(window[global]):reject(new Error());
      el.onerror=()=>reject(new Error());
      document.head.append(el);
    }).catch(err=>{delete assets[name];throw err;});
    return assets[name];
  }
  const empty=tr('Clear','清空','مسح');
  const dismiss=tr('Close','关闭','إغلاق');
  const back=tr('Back','返回','رجوع');
  const storyLink=line=>line?.scene?`<a class="context-link" href="mandarin.html?lesson=${line.scene}">${lessonName(line.scene)} ${icon('arrow')}</a>`:'';
  const glyph=char=>`<svg viewBox="0 0 24 24" class="icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${char}</svg>`;
  const cross=glyph('<path d="m6 6 12 12M18 6 6 18"/>');
  const glass=glyph('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');
  const flip=glyph('<path d="M3 7h17l-4-4M21 17H4l4 4"/>');
  const pencil=glyph('<path d="m16 4 4 4M3 21l5-1L21 7a2 2 0 0 0-4-4L4 16Z"/>');
  const again=tr('Try again','再试一次','حاول مجددًا');
  const clearBtn=action('clear',cross,'study-x',`aria-label="${empty}"`);
  if(!tools){
    shell.className='study-drawer';
    shell.setAttribute('aria-label',tr('Study tools','学习工具','أدوات التعلّم'));
    document.body.append(shell);
  }
  shell.classList.add('study');
  shell.innerHTML=`<div class="study-toolbar">
    ${action('back',icon('back'),'study-x',`aria-label="${back}" hidden`)}
    <nav aria-label="${tr('Study tools','学习工具','أدوات التعلّم')}">${Object.keys(titles).map(k=>`<a href="${route(k)}" data-mode="${k}">${titles[k]}${k==='review'?'<small data-word-count></small>':''}</a>`).join('')}</nav>
    ${tools?'':action('close',cross,'study-x',`aria-label="${dismiss}"`)}
  </div><div class="study-body"></div><div role="status" class="study-status" hidden></div>`;
  const $=s=>shell.querySelector(s);
  const body=$('.study-body');
  const status=$('.study-status');
  let clearStatus;
  function message(s) {
    status.textContent=s;
    status.hidden=false;
    clearTimeout(clearStatus);
    clearStatus=setTimeout(()=>{status.hidden=true;},3800);
  }
  let player, speaking;
  function quiet(){
    if(player){player.pause();player=null;}
    if(speaking){window.speechSynthesis?.cancel();speaking=null;}
  }
  const wordRecordings=new Set(data.all.flatMap(l=>l.parts.map(x=>x.text).filter(s=>s.length>1)));
  function hear(zh) {
    quiet();
    const known=data.all.find(line=>line.zh===zh);
    const filename=known?.id.startsWith('v')?'study/'+known.id:known?'audio/'+known.id:
      wordRecordings.has(zh)?'study/'+Array.from(zh,c=>c.codePointAt(0).toString(16)).join('-'):null;
    const unavailable=()=>message(tr('No Mandarin voice is available here. Try the lesson audio.','当前设备无法朗读该词，可试听课文原声。','صوت الصينية غير متاح. جرّب تسجيل الدرس.'));
    if(filename) {
      const a=player=new Audio('assets/'+filename+'.mp3?v=20261212-2');
      a.play().catch(()=>{if(a===player)unavailable();});
    } else if(window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const voices=speechSynthesis.getVoices().filter(v=>/^zh[-_](CN|Hans)/i.test(v.lang));
      const u=speaking=new SpeechSynthesisUtterance(zh);
      u.lang='zh-CN';u.rate=.88;
      const preferred=voices.find(v=>/Xiaoxiao|Tingting|Meijia|Ting-Ting|晓晓/i.test(v.name))||voices[0];
      if(preferred) u.voice=preferred;
      u.onerror=()=>{if(speaking===u)unavailable();};
      speechSynthesis.speak(u);
    } else unavailable();
  }
  let current,stack=[],handlers,controller,teardown;
  function leave() {
    controller?.abort();teardown?.();teardown=null;quiet();status.hidden=true;
  }
  function go(page,remember=true) {
    if(remember && current){stack.push(current);if(stack.length>24)stack.shift();}
    leave();
    current=page;
    controller=new AbortController();
    const {signal}=controller;
    handlers=Object.create(null);
    shell.querySelectorAll('[data-mode]').forEach(a=>{
      if(a.dataset.mode===page.mode)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    $('[data-do="back"]').hidden=!stack.length;
    if(tools) {
      document.title=titles[page.mode]+' | tiktalk academy';
      document.querySelectorAll('[data-tool]').forEach(a=>{
        if(a.dataset.tool===page.mode)a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      });
      const u=new URL(location.href);
      u.searchParams.set('mode',page.mode);
      history.replaceState(history.state,'',u);
    }
    if(page.drill) rebuild(page.drill);
    else if(page.mode==='dictionary') dictionary(page,signal);
    else if(page.mode==='translate') translator(page,signal);
    else notebook(page,signal);
    shell.scrollTop=0;
    if(tools && shell.getBoundingClientRect().top<0) shell.scrollIntoView({block:'start'});
    if(!tools && !shell.open) shell.showModal();
    if(page.focus) {
      $('input,textarea')?.focus({preventScroll:true});
      page.focus=false;
    } else {
      const heading=$('.study-body h1, .study-body h2, .study-body [data-focus]');
      if(heading){ heading.tabIndex=-1;heading.focus({preventScroll:true}); }
    }
  }
  function previous(){ if(stack.length) go(stack.pop(),false); }
  function open(page) {
    document.dispatchEvent(new Event('studyopen'));
    document.querySelectorAll('video').forEach(v=>v.pause());
    stack=[];current=null;go(page);
  }
  shell.addEventListener('click',event=>{
    const tab=event.target.closest('[data-mode]');
    if(tab && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      if(current?.mode===tab.dataset.mode && !current.drill) {
        if(current.compact && handlers.customize)handlers.customize();
        else $('input,textarea')?.focus();
        if(tab.dataset.mode==='review')go({mode:'review'},false);
      } else go({mode:tab.dataset.mode,focus:tab.dataset.mode!=='review'});
      return;
    }
    const b=event.target.closest('[data-do]');
    if(!b || b.disabled) return;
    const key=b.dataset.do;
    if(key==='close') shell.close();
    else if(key==='back') previous();
    else if(key==='word') go({mode:'dictionary',q:b.dataset.word,context:b.dataset.context,fromSentence:b.dataset.origin||b.closest('.custom-sentence')?.querySelector('.tokens')?.textContent});
    else if(key==='sentence') openLine(b.dataset.id);
    else handlers[key]?.(b);
  });
  if(!tools) {
    shell.addEventListener('close',()=>{leave();stack=[];current=null;body.replaceChildren();});
    shell.addEventListener('click',event=>{
      if(event.target!==shell)return;
      const r=shell.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) shell.close();
    });
  }
  window.addEventListener('pagehide',quiet);
  const openLine=(id,initial=false)=>{
    const l=lineById(id);
    if(l) (initial?open:go)({mode:'translate',compact:!!l.scene,input:l.scene?l.zh:l.en,from:l.scene?'zh':'en',to:l.scene?localLang:lang==='ar'?'ar':'zh'});
  };
  function count() {
    document.querySelectorAll('[data-word-count]').forEach(el=>{el.textContent=S.items.length?' '+S.items.length:'';});
    document.querySelectorAll('[data-word-due]').forEach(el=>{
      const n=S.due().length;
      el.textContent=n?tr(n+' to review',n+' 个待复习',n+' للمراجعة'):'';
      el.hidden=!n;
    });
  }
  window.addEventListener('vocabularychange',count);
  count();
  document.addEventListener('studycount',count);
  window.addEventListener('pageshow',count);
  function saveControl(item) {
    const active=!!S.saved(item);
    return action('save',icon('bookmark')+(active?savedLabel:saveLabel),'utility',`aria-pressed="${active}"`);
  }
  function bindSave(item){
    handlers.save=b=>{
      if(!S.toggle(item)) message(storageError);
      b.outerHTML=saveControl(item);
      $('[data-do="save"]')?.focus({preventScroll:true});
    };
  }
  const chips=(parts,id)=>parts.map(({text:s})=>S.han(s)?`<button type="button" class="study-token" data-do="word" data-word="${e(s)}" data-context="${e(id)}">${e(s)}</button>`:e(s)).join('');
  function tokens(parts,id){
    return `<span lang="zh" dir="ltr" class="tokens">${chips(parts,id)}</span>`;
  }
  const suggestions=list=>`<div class="study-examples">${list.map(line=>action('sentence',text(line.zh,'zh')+marker(text(line[localLang],localLang))+icon('arrow'),'study-example',`data-id="${line.id}"`)).join('')}</div>`;
  const strokeCache=new Map();
  function contextBlock(line,q) {
    const str=line.zh.split(q).map(e).join(`<mark>${e(q)}</mark>`);
    return `<div class="word-context"><div class="context-top">${storyLink(line)}${action('hearLine',icon('sound'),'study-x',`aria-label="${tr('Listen to sentence','听原句','استمع إلى الجملة')}"`)}</div>
      <p class="study-zh" lang="zh" dir="ltr">${str}</p><p class="study-py" dir="ltr">${e(line.pinyin)}</p>
      <p>${text(line[localLang],localLang)}</p>
      ${action('sentence',sentence+icon('arrow'),'utility',`data-id="${line.id}"`)}</div>`;
  }

  function dictionary(page,signal) {
    const label=tr('Chinese, pinyin or English','输入中文、拼音或英文','اكتب الصينية أو البينين أو الإنجليزية');
    const initial=page.q||'';
    const attribute=`<a href="assets/dictionary/NOTICE.txt" target="_blank" rel="noopener" dir="ltr">CC-CEDICT · CC BY-SA 4.0</a>`;
    body.innerHTML=`<form class="dict-search" role="search">${glass}
      <input type="text" maxlength="200" aria-label="${label}" autocomplete="off" autocapitalize="none" enterkeyhint="search" dir="auto" placeholder="${label}" value="${e(initial)}">${clearBtn}</form>
      <div class="dict-results"></div>
      <div class="source-note">${attribute}<span>${tr('English definitions','英文释义','التعريفات بالإنجليزية')}</span></div>`;
    const input=$('input'), result=$('.dict-results'), clean=$('[data-do="clear"]');
    let run=0,timer;
    function meaning(row){return text(row.definitions.filter(Boolean).slice(0,4).join(' · '),'en');}
    function card(row,line,q,other=[]) {
      const chunk=page.context && line?.parts?.find(p=>p.text===q);
      const sense=chunk?.[localLang];
      if(!row&&!sense) return '';
      const zh=row?.simplified||q;
      const traditional=row?.traditional && row.traditional!==zh?text(row.traditional,'zh'):'';
      const pinyin=chunk?.pinyin||row?.pinyin;
      const item={zh,meaning:sense||row.definitions.slice(0,3).join(' · '),lang:sense?localLang:'en',
        context:page.fromSentence||line?.zh||'',pinyin,sense:sense?line.id:pinyin};
      handlers.hear=()=>hear(zh);
      handlers.hearLine=()=>hear(line.zh);
      handlers.hearCustom=()=>hear(page.fromSentence);
      bindSave(item);
      handlers.write=()=>writing(zh,signal);
      handlers.translateTerm=()=>go({mode:'translate',input:zh,from:'zh',to:localLang});
      return `<article class="term">
        <div class="word-title"><h2 lang="zh" dir="ltr">${e(zh)}</h2>${traditional}
          ${row?.hsk?`<small dir="ltr">HSK ${row.hsk===7?'7–9':row.hsk}</small>`:''}
        </div>
        <p class="study-py" dir="ltr">${e(pinyin)}</p>
        ${sense?`<p class="meaning">${text(sense,localLang)} <small>${tr('in this line','本句用法','في هذه الجملة')}</small></p>`:`<p class="meaning">${meaning(row)}</p>`}
        <div class="term-actions">${listenBtn('hear')}${saveControl(item)}
          ${action('write',pencil+tr('Write','练字','كتابة'),'utility')}
          ${action('translateTerm',titles.translate+icon('arrow'),'utility')}</div>
        <div class="write-area" hidden></div>
        ${line?contextBlock(line,q):page.fromSentence?`<div class="word-context">
          <div class="context-top"><small>${tr('Your sentence','你的例句','جملتك')}</small>${action('hearCustom',icon('sound'),'study-x',`aria-label="${listen}"`)}</div>
          <p class="study-zh" dir="ltr" lang="zh">${page.fromSentence.split(q).map(e).join(`<mark>${e(q)}</mark>`)}</p></div>`:''}
        ${row&&(line||sense||other.length||row.definitions.length>4)?`<details class="word-senses"><summary>${tr('All definitions','全部释义','كل المعاني')}</summary>
          ${[row,...other].map(x=>`<p dir="ltr"><b>${e(x.pinyin)}</b> ${text(x.definitions.join(' · '),'en')}</p>`).join('')}</details>`:''}
      </article>`;
    }
    async function query(){
      const seq=++run, q=input.value.trim();
      page.q=q;clean.hidden=!q;
      if(!q) {
        result.innerHTML=`<div class="dict-start">
          ${section(tr('Look up a word','查一个词','ابحث عن كلمة'))}
          <div class="term-picks">${['牛肉面','nǎichá','subway','谢谢'].map(s=>action('pick',e(s),'',`dir="ltr" data-q="${s}"`)).join('')}</div>
          ${section(tr('From the lessons','课文里的句子','من الدروس'))}${suggestions([data.turns[0],data.turns[8],data.turns[20]])}</div>`;
        return;
      }
      const context=lineById(page.context);
      const preview=card(null,context,q);
      result.innerHTML=preview+`<p class="study-note" role="status">${wait}</p>`;
      try { await D.load(); }
      catch{
        if(seq===run&&!signal.aborted){
          result.innerHTML=preview+`<p class="study-note">${loadError} ${action('retry',again,'utility')}</p>`;
        }
        return;
      }
      if(signal.aborted||seq!==run)return;
      const hits=D.search(q,16);
      const exact=hits.filter(h=>h.simplified===q||h.traditional===q);
      const chosen=page.chosen||exact.find(r=>r.pinyin===page.savedPinyin);
      const first=chosen||exact[0];
      const related=hits.filter(r=>!exact.includes(r)).slice(0,10);
      const line=context||(!page.fromSentence && (!chosen||chosen.pinyin===D.lookup(q)?.pinyin)
        ? data.all.find(x=>x.parts.some(t=>t.text===first?.simplified)):null);
      let primary=card(first,line,first?.simplified||q,exact.filter(x=>x.pinyin!==first?.pinyin || x.definitions.join()!==first?.definitions.join()));
      if(!primary&&S.han(q)){
        const parts=D.segment(q);
        primary=`<div class="custom-sentence">${tokens(parts)}<p class="study-note">${showWord}</p>${action('translateQ',titles.translate+icon('arrow'),'utility')}</div>`;
      }
      handlers.choose=b=>{
        const chosen=related[Number(b.dataset.index)];
        go({mode:'dictionary',q:chosen.simplified,chosen});
      };
      const list=related.map((hit,n)=>action('choose',`<span class="hit-word">${text(hit.simplified,'zh')} <small dir="ltr">${e(hit.pinyin)}</small></span>
        <span class="hit-meaning">${meaning(hit)}</span>${icon('arrow')}`,'dict-hit',`data-index="${n}"`)).join('');
      // A fast learner can already be tracing in the preview when data arrives.
      if(preview && result.querySelector('.write-area:not([hidden])')) return;
      result.innerHTML=primary+(list?`${section(primary?tr('Related words','相关词语','كلمات ذات صلة'):tr('Matches','查询结果','النتائج'))}${list}`:
        primary?'':`<p class="study-note">${tr('No match. Try a shorter word or translate the full sentence.','没有匹配的词。试试更短的词，或翻译整句。','لا توجد نتائج. جرّب كلمة أقصر أو ترجم الجملة.')}</p>`)+
        (!S.han(q)?action('translateQ',titles.translate+' '+text(q.slice(0,40),S.detect(q))+icon('arrow'),'utility translate-query'):'');
    }
    handlers.translateQ=()=>go({mode:'translate',input:page.q});
    handlers.clear=()=>{input.value='';input.focus();refresh();};
    handlers.pick=b=>{input.value=b.dataset.q;refresh();};
    handlers.retry=query;
    function refresh(later=false) {
      ++run;clearTimeout(timer);page.context=null;page.chosen=null;page.savedPinyin=null;page.fromSentence=null;cancelWriting();
      if(later) timer=setTimeout(query,160);else query();
    }
    input.addEventListener('input',event=>{if(!event.isComposing)refresh(true);});
    $('form').addEventListener('submit',event=>{event.preventDefault();clearTimeout(timer);query();});
    teardown=()=>{clearTimeout(timer);cancelWriting();};
    query();
  }

  let writer,drawSequence=0;
  function cancelWriting(){++drawSequence;writer?.cancelQuiz();writer?.pauseAnimation();writer=null;}
  async function glyphData(char) {
    const index=char.codePointAt(0)%256;
    if(!strokeCache.has(index)){
      const res=await fetch('assets/strokes/'+index+'.gz');
      if(!res.ok)throw new Error();
      const bytes=new Uint8Array(await res.arrayBuffer());
      const obj=bytes[0]===31?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():
        JSON.parse(new TextDecoder().decode(bytes));
      if(strokeCache.size>=8)strokeCache.delete(strokeCache.keys().next().value);
      strokeCache.set(index,obj);
    }
    return strokeCache.get(index)[char];
  }
  function writing(zh,signal){
    const area=$('.write-area');
    area.hidden=!area.hidden;
    cancelWriting();
    if(area.hidden) return;
    const chars=Array.from(new Set(Array.from(zh).filter(S.han)));
    area.innerHTML=`<div class="char-tabs" dir="ltr">${chars.map((ch,i)=>action('chooseChar',e(ch),'',`data-i="${i}"`)).join('')}</div>
      <div class="writing-row"><div class="writing-grid" dir="ltr"></div><div class="writing-actions">
      ${action('animate',icon('play')+tr('Stroke order','看笔顺','ترتيب الخطوط'),'utility')}
      ${action('trace',pencil+tr('Trace it','跟着写','تتبّع الحرف'),'utility')}
      <p class="study-note" role="status"></p></div></div>
      <small dir="ltr">Hanzi Writer · <a href="assets/strokes/ARPHICPL.TXT" target="_blank" rel="noopener">Arphic Public License</a></small>`;
    const board=$('.writing-grid'), note=$('.writing-actions p');
    const animate=$('[data-do="animate"]'), trace=$('[data-do="trace"]');
    async function loadChar(i){
      cancelWriting();
      const seq=drawSequence;
      const char=chars[i];
      area.querySelectorAll('[data-i]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.i===i)));
      board.replaceChildren();
      note.textContent='…';animate.disabled=trace.disabled=true;
      try{
        const [Writer,json]=await Promise.all([lib('writer','HanziWriter'),glyphData(char)]);
        if(signal.aborted||seq!==drawSequence)return;
        if(!json){note.textContent=tr('No stroke guide for this character.','暂时没有这个字的笔顺。','لا تتوفر بيانات لهذا الحرف.');return;}
        const size=board.clientWidth||158;
        writer=Writer.create(board,char,{width:size,height:size,padding:10,strokeColor:'#212821',highlightColor:'#c43c23',
          showOutline:true,outlineColor:'#dfded4',charDataLoader:()=>json,delayBetweenStrokes:170,strokeAnimationSpeed:1.2});
        animate.disabled=trace.disabled=false;
        const count=json.strokes.length;
        const caption=tr(count+' strokes',count+' 笔',count+' خطوط');
        note.textContent=caption;
        handlers.animate=()=>{writer.cancelQuiz();note.textContent=caption;writer.animateCharacter();};
        handlers.trace=()=>{
          writer.cancelQuiz();
          note.textContent=tr('Draw on the grid.','在田字格里书写。','ارسم داخل المربع.');
          writer.quiz({showHintAfterMisses:1,onCorrectStroke:({strokeNum})=>{
            note.textContent=(strokeNum+1)+' / '+count;
          },onComplete:()=>{note.textContent=tr('Complete!','写完了！','أحسنت!');}});
        };
      } catch {if(!signal.aborted && seq===drawSequence) note.textContent=loadError;}
    }
    handlers.chooseChar=b=>loadChar(+b.dataset.i);
    loadChar(0);area.scrollIntoView({block:'nearest'});
  }

  function translator(page,signal) {
    const langs={zh:tr('Chinese','中文','الصينية'),en:tr('English','英语','الإنجليزية'),ar:tr('Arabic','阿拉伯语','العربية')};
    const options=Object.entries(langs).map(([code,name])=>`<option value="${code}">${name}</option>`).join('');
    const hint=tr('Type a sentence or paste it here','输入或粘贴一句话','اكتب جملة أو الصقها هنا');
    const from=page.from||(page.input?S.detect(page.input):lang);
    const to=page.to||(from==='zh'?localLang:'zh');
    const inputLabel=tr('Translate from','原文语言','ترجمة من');
    const outputLabel=tr('Translate to','译文语言','ترجمة إلى');
    const byteLimit=tr('Up to 500 UTF-8 bytes per translation.','每次最多 500 个 UTF-8 字节。','حتى ٥٠٠ بايت لكل ترجمة.');
    const remote=tr('Translate with MyMemory','用 MyMemory 在线翻译','ترجم مع MyMemory');
    const warning=tr('MyMemory may store this text long term and share it with translation partners. Leave out private details.','MyMemory 可能长期保存原文并与翻译服务商共享。请勿输入私人信息。','قد يحتفظ MyMemory بالنص لفترة طويلة ويشاركه مع مزوّدي الترجمة. تجنّب البيانات الخاصة.');
    body.innerHTML=`<div class="translator">
      <div class="language-choice"><select id="translateFrom" aria-label="${inputLabel}">${options}</select>
      ${action('swap',flip,'study-x',`aria-label="${tr('Swap languages','交换语言','بدّل اللغتين')}"`)}
      <select id="translateTo" aria-label="${outputLabel}">${options}</select></div>
      <div class="source-box"><textarea rows="2" dir="auto" maxlength="500" placeholder="${hint}" aria-label="${hint}" spellcheck="false">${e(page.input)}</textarea>${clearBtn}
        <div class="translation-foot"><span class="bytes" dir="ltr" title="${byteLimit}"></span>
          ${action('segment',tr('Read word by word','逐词读','اقرأ كل كلمة'),'utility','hidden')}
          ${action('local',tr('Translate on device','本机翻译','ترجمة على الجهاز'),'button button-primary','hidden')}
        </div>
      </div>
      <div class="trans-result"></div>
      <p class="trans-status study-note" role="status" hidden></p>
      <div class="online-option" hidden><p>${warning} <a href="https://mymemory.translated.net/terms-and-conditions" target="_blank" rel="noopener noreferrer">${tr('Terms','服务条款','الشروط')}</a></p>
      ${action('remote',remote+icon('arrow'),'button button-secondary')}</div>
      <div class="trans-samples">${section(examples)}${suggestions([data.turns[4],data.turns[8],data.more[15]])}</div>
    </div>`;
    const input=$('textarea'), source=$('#translateFrom'), target=$('#translateTo'), area=$('.trans-result');
    const clean=$('[data-do="clear"]'), note=$('.trans-status'), online=$('.online-option'), samples=$('.trans-samples');
    const onDevice=$('[data-do="local"]'), byWord=$('[data-do="segment"]');
    source.value=from;target.value=to;
    let request,version=0;
    const report=s=>{note.hidden=!s;note.textContent=s;};
    const stop=()=>{request?.abort();request=null;};
    teardown=stop;
    const hasText=()=>!!input.value.trim();
    function disable(busy) {
      onDevice.disabled=busy;
      $('[data-do="remote"]').disabled=busy;
    }
    function refresh(auto=false){
      stop();version++;disable(false);
      const rev=version;
      const s=input.value.trim();
      if(auto && s && !page.fixed) {
        const next=S.detect(s);
        if(source.value!==next){
          if(target.value===next)target.value=next==='zh'?localLang:'zh';
          source.value=next;
        }
      }
      const from=source.value,to=target.value;
      Object.assign(page,{input:input.value,from,to});
      const size=T.bytes(s);
      const label=$('.bytes');
      label.textContent=size+' / '+T.maxBytes;
      label.classList.toggle('over',size>T.maxBytes);
      clean.hidden=!s;area.replaceChildren();report('');
      online.hidden=onDevice.hidden=byWord.hidden=true;
      samples.hidden=!!s;
      $('.source-box').hidden=!!(page.compact && from==='zh' && s && size<=T.maxBytes);
      if(!s){page.result=null;return;}
      const line=S.match(lines,s,from,to);
      if(size>T.maxBytes){report(byteLimit);return;}
      if(line){
        page.result={translation:line[to],source:'course'};
        show(line[to],line,'course',rev);return;
      }
      byWord.hidden=!S.han(s);
      if(page.result){show(page.result.translation,null,page.result.source,rev);if(page.result.source==='read')online.hidden=false;}
      else if(!window.Translator)online.hidden=false;
      T.availability(from,to).then(state=>{
        if(signal.aborted||version!==rev||request||(page.result && page.result.source!=='read'))return;
        online.hidden=false;
        onDevice.hidden=state==='unavailable';
        if(!onDevice.hidden) {
          onDevice.textContent=state==='available'?tr('Translate on device','本机翻译','ترجمة على الجهاز'):
            tr('Download language pack & translate','下载语言包并翻译','نزّل حزمة اللغة وترجم');
          online.classList.add('alternative');
        } else online.classList.remove('alternative');
      });
    }
    async function show(answer,line,provenance,rev) {
      const {from,to}=page;
      const chinese=line?.zh||(to==='zh'?answer:from==='zh'?input.value.trim():'');
      const glossLang=to==='zh'?from:to;
      const meaning=line?.[glossLang]||(from==='zh'?answer:input.value.trim());
      const sourceName={course:tr('Lesson translation','课程译文','ترجمة الدرس'),device:tr('On-device translation','本机译文','ترجمة على الجهاز'),remote:'MyMemory',saved:savedLabel,read:tr('Word by word','逐词读','كلمة كلمة')}[provenance];
      const targetText=answer&&to!=='zh'?`<p data-focus class="translation-answer">${text(answer,to)}</p>`:'';
      const copy=tr('Copy','复制','نسخ');
      const canSave=chinese && meaning && provenance!=='read';
      const card={zh:chinese,pinyin:line?.pinyin||'',meaning,lang:glossLang};
      const nearby=chinese&&!line?.scene?S.related(chinese):null;
      const drill={zh:chinese,meaning:provenance==='read'?'':meaning,lang:glossLang,pinyin:card.pinyin};
      area.innerHTML=`<div class="translation-sheet">
        <div class="context-top"><small>${sourceName}</small>${$('.source-box').hidden?action('customize',pencil+tr('Edit sentence','改写这句话','عدّل الجملة'),'utility'):storyLink(line)}</div>
        ${targetText}
        ${chinese?`<div data-focus class="read-tokens">${text(chinese,'zh')}</div><p class="study-py" dir="ltr">${e(line?.pinyin)}</p><p class="read-tip study-note"></p>`:''}
        <div class="term-actions">
          ${chinese?listenBtn('hear'):''}${canSave?saveControl(card):''}
          ${answer?action('copy',copy,'utility'):''}
          ${line?.scene&&window.TikShadow?action('shadow',icon('audio')+tr('Listen & repeat','跟读对比','استمع وردّد'),'utility'):''}
          ${chinese?action('build',tr('Rebuild the sentence','拼句练习','رتّب الجملة')+icon('arrow'),'utility','hidden'):''}
        </div></div>
        ${line?.scene?`${section(tr('More in this scene','同一场景里还能说','عبارات من الموقف نفسه'))}${suggestions(data.more.filter(l=>l.scene===line.scene&&l.id!==line.id))}`:
          nearby?`<a class="related-scene" href="mandarin.html?lesson=${nearby}"><div class="scene-art art-${nearby}" aria-hidden="true"></div>
            <div><small>${tr('Practice in context','在对话中练习','تدرّب في سياق')}</small><h3>${lessonName(nearby)}</h3></div>${icon('arrow')}</a>`:''}`;
      handlers.copy=async()=>{
        try{await navigator.clipboard.writeText(answer);message(tr('Copied','已复制','تم النسخ'));}
        catch{message(tr('Select the text and copy it manually.','请选中文字复制。','حدّد النص وانسخه يدويًا.'));}
      };
      if(!chinese)return;
      handlers.hear=()=>hear(chinese);
      if(line?.scene) handlers.shadow=()=>{
        quiet();
        const dir=line.id.startsWith('v')?'study':'audio';
        window.TikShadow.open({zh:line.zh,pinyin:line.pinyin,url:`assets/${dir}/${line.id}.mp3?v=20261212-2`},lang);
      };
      if(canSave)bindSave(card);
      const still=()=>!signal.aborted && version===rev && area.isConnected;
      const tip=$('.read-tip'),pronunciation=$('.study-py');
      if(!line?.pinyin) lib('pinyin','pinyinPro').then(({pinyin})=>{
        if(!still())return;
        card.pinyin=drill.pinyin=pinyin(chinese,{toneSandhi:true}).replace(/ ?([，。！？；：、])/gu,(_,c)=>({'，':',','。':'.','！':'!','？':'?','；':';','：':':','、':','})[c]);
        pronunciation.textContent=card.pinyin;
      }).catch(()=>{});
      let parts=line?.parts;
      if(!parts){
        tip.textContent=wait;
        try{await D.load();parts=D.segment(chinese);}
        catch{if(still())tip.textContent=loadError;return;}
      }
      if(!still())return;
      tip.textContent=showWord;
      $('.read-tokens').innerHTML=tokens(parts,line?.id);
      $('.read-tokens').querySelectorAll('[data-word]').forEach(b=>{b.dataset.origin=chinese;});
      const words=S.tiles(parts);
      if(new Set(words.words).size>1 && !/[a-zA-Z0-9\p{Script=Arabic}]/u.test(chinese)){
        $('[data-do="build"]').hidden=false;
        handlers.build=()=>go({mode:'translate',drill:{...drill,parts}});
      }
    }
    function edit(auto=false){
      page.compact=false;
      page.result=null;
      refresh(auto);
    }
    input.addEventListener('input',event=>{if(!event.isComposing)edit(true);});
    input.addEventListener('compositionend',()=>edit(true));
    for(const field of [source,target])field.addEventListener('change',()=>{
      page.fixed=true;
      if(source.value===target.value){
        if(field===source)target.value=page.from;
        else source.value=page.to;
      }
      edit();
    });
    handlers.clear=()=>{input.value='';page.fixed=false;edit();input.focus();};
    handlers.swap=()=>{
      [source.value,target.value]=[target.value,source.value];
      const opposite=page.result?.translation;
      if(opposite) input.value=opposite;
      page.fixed=true;edit();
    };
    handlers.customize=()=>{
      page.compact=false;
      $('.source-box').hidden=false;
      input.focus();input.select();
      handlers.customize=null;
      $('[data-do="customize"]')?.remove();
    };
    handlers.segment=()=>{
      if(hasText()){
        page.result={translation:'',source:'read'};
        source.value='zh';if(target.value==='zh')target.value=localLang;
        refresh();
        if(!page.result?.translation)online.hidden=false;
      }
    };
    async function translate(onlineRequest) {
      stop();const rev=++version;
      request=new AbortController();
      disable(true);
      const busy=tr('Translating…','正在翻译…','جارٍ الترجمة…');
      report(busy);
      try {
        const translation=await T.translate(input.value,source.value,target.value,{
          signal:request.signal,online:onlineRequest,onProgress:p=>{if(version===rev&&!signal.aborted) report(busy+' '+Math.round(p*100)+'%');}
        });
        if(version!==rev||signal.aborted)return;
        report('');online.hidden=onDevice.hidden=byWord.hidden=true;
        page.result={translation,source:onlineRequest?'remote':'device'};
        show(translation,null,page.result.source,rev);
      } catch(error) {
        if(version!==rev||signal.aborted||error.code==='aborted')return;
        const messages={
          length:byteLimit,
          paragraph:tr('Translate one paragraph at a time.','每次请翻译一个段落。','ترجم فقرة واحدة في كل مرة.'),
          quota:tr('Online translation limit reached. Try later.','在线翻译额度已用完，请稍后再试。','انتهت حصة الترجمة عبر الإنترنت. حاول لاحقًا.'),
          unavailable:tr('On-device translation isn’t available.','当前设备不支持本机翻译。','الترجمة على الجهاز غير متاحة.'),
          timeout:tr('Translation timed out. Try again.','翻译超时，请重试。','انتهت مهلة الترجمة. حاول مجددًا.')
        };
        report(messages[error.code]||tr('Couldn’t translate. Try again or use a lesson example.','翻译暂时失败，请重试或选择课程例句。','تعذّرت الترجمة. حاول مجددًا أو اختر مثالًا من الدروس.'));
        online.hidden=false;
      } finally {if(version===rev&&!signal.aborted){request=null;disable(false);}}
    }
    handlers.local=()=>translate(false);
    handlers.remote=()=>translate(true);
    refresh();
  }

  function rebuild(line) {
    const {words,choices}=S.tiles(line.parts);
    let n=0,assisted=false;
    const instruction=tr('Put the words in order','把词语排成原句','رتّب الكلمات لتكوين الجملة');
    body.innerHTML=`<section class="rebuild"><h2>${instruction}</h2>
      <p>${text(line.meaning,line.lang)}</p>
      <div class="answer-string" dir="ltr" lang="zh"></div>
      <div class="tiles" dir="ltr">${choices.map((word,i)=>action('tile',e(word),'',`lang="zh" data-index="${i}"`)).join('')}</div>
      <p role="status" class="feedback"></p>
      <div class="term-actions">${listenBtn('hear',tr('Hear again','再听一遍','استمع مجددًا'))}
        ${action('clue',tr('Next word','提示下一个词','الكلمة التالية'),'utility')}
        ${action('repeat',again,'utility','hidden')}
        ${action('done',tr('Done','完成','تم')+icon('check'),'button button-primary','hidden')}</div>
      </section>`;
    const note=$('.feedback'),target=$('.answer-string');
    handlers.hear=()=>hear(line.zh);
    handlers.clue=()=>{assisted=true;note.textContent=tr('Next comes ','接下来是「','التالي هو ')+words[n]+(lang==='zh'?'」':'');};
    handlers.tile=b=>{
      const word=choices[+b.dataset.index];
      if(word!==words[n]){
        note.textContent=tr('That comes later. Listen for the next word.','这个词在后面，再听听前一个词后面接什么。','هذه الكلمة تأتي لاحقًا. استمع للكلمة التالية.');
        b.classList.add('miss');assisted=true;return;
      }
      b.disabled=true;n++;
      shell.querySelectorAll('.tiles .miss').forEach(el=>el.classList.remove('miss'));
      target.textContent=words.slice(0,n).join('');
      note.textContent='';
      if(n===words.length) {
        target.textContent=line.zh;
        $('.tiles').hidden=true;
        $('[data-do="clue"]').hidden=true;
        $('[data-do="repeat"]').hidden=false;
        $('[data-do="done"]').hidden=false;
        note.textContent=assisted?tr('That’s it. Try once more without a hint.','拼对了，再试一次不看提示。','صحيح. جرّب مجددًا دون تلميح.'):tr('Exactly right!','完全正确！','صحيح تمامًا!');
        if(line.pinyin)target.insertAdjacentHTML('afterend',`<p dir="ltr" class="study-py">${e(line.pinyin)}</p>`);
        hear(line.zh);
      }
    };
    handlers.repeat=()=>go(current,false);
    handlers.done=previous;
  }

  function notebook(page,signal) {
    let due;
    const emptyList=tr('Tap Save on a dictionary entry or a translation. Your words will appear here.','查到词或翻译出句子后点「收藏」，就能在这里复习。','اضغط على حفظ في القاموس أو الترجمة لتراجع كلماتك هنا.');
    const when=item=>item.card?new Date(item.card.due).toLocaleString(lang,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
    const start=tr('Review now','开始复习','ابدأ المراجعة');
    const dueText=n=>tr(n+' to review',n+' 个待复习',n+' للمراجعة');
    const savedHere=tr('Saved in this browser. Review times adapt to what you remember.','保存在本浏览器。下次复习时间会根据记忆情况调整。','محفوظة في هذا المتصفح. تتغير مواعيد المراجعة حسب تذكّرك.');
    const next=tr('Next review','下次复习','المراجعة التالية');
    const prompt=item=>item.context?.includes(item.zh)?item.context.split(item.zh).map(e).join('<mark>　　</mark>'):'';
    function list(finished=false){
      const pending=S.due(), records=S.items;
      count();
      const closest=records.filter(r=>!!r.card).sort((a,b)=>Date.parse(a.card.due)-Date.parse(b.card.due))[0];
      body.innerHTML=`<div class="deck">
        ${finished?`<p class="study-note review-done">${tr('Review complete.','本轮复习完成。','اكتملت المراجعة.')}</p>`:''}
        <div class="deck-title"><h2>${pending.length?dueText(pending.length):titles.review}</h2>
          ${pending.length?action('review',start+icon('arrow'),'button button-primary'):''}</div>
        <p class="study-note">${records.length?savedHere:emptyList}</p>
        ${!pending.length&&closest?`<p>${next} · ${when(closest)}</p>`:''}
        <div class="vocab-list">${records.map((r,i)=>`<div class="vocab-row">
          ${action('listenItem',icon('sound'),'study-x',`aria-label="${listen} · ${e(r.zh)}" data-i="${i}"`)}
          ${action('openItem',`<b>${text(r.zh,'zh')}</b> <span class="study-py" dir="ltr">${e(r.pinyin)}</span><div>${text(r.meaning,r.lang)}</div>`,'vocab-word',`data-i="${i}"`)}
          ${action('delete',cross,'study-x',`aria-label="${tr('Remove','移除','احذف')} · ${e(r.zh)}" data-i="${i}"`)}
          </div>`).join('')}</div>
        ${!records.length?action('find',titles.dictionary+icon('arrow'),'button button-primary'):''}
        <a href="mandarin.html?saved" class="utility">${icon('bookmark')}${tr('Saved lesson lines','课文收藏夹','عبارات الدروس المحفوظة')}</a>
        </div>`;
      handlers.find=()=>go({mode:'dictionary',focus:true});
      handlers.listenItem=b=>hear(records[+b.dataset.i].zh);
      handlers.openItem=b=>{
        const r=records[+b.dataset.i];
        if(r.sense)go({mode:'dictionary',q:r.zh,context:lineById(r.sense)?.id,savedPinyin:r.pinyin,fromSentence:r.context});
        else go({mode:'translate',input:r.zh,from:'zh',to:r.lang,result:{translation:r.meaning,source:'saved'}});
      };
      handlers.delete=b=>{
        const r=records[+b.dataset.i];
        if(S.saved(r)) {
          const ok=S.toggle(r);list();
          if(!ok)message(storageError);
          else{
            const undo=tr('Undo','撤销','تراجع');
            message(tr('Removed from My words','已从生词本移除','أزيلت الكلمة'));
            status.insertAdjacentHTML('beforeend',action('undo',undo,'utility'));
            handlers.undo=()=>{if(!S.saved(r))S.restore(r);status.hidden=true;list();};
          }
        }
      };
    }
    list();
    let turn=0;
    async function review(){
      const r=due[turn];
      if(!r)return list(true);
      const q=prompt(r);
      body.innerHTML=`<section class="recall">
        <small>${turn+1} / ${due.length}</small>
        <h2>${tr('How do you say this?','用中文怎么说？','كيف تقول هذا بالصينية؟')}</h2>
        <p>${text(r.meaning,r.lang)}</p>
        ${q?`<div class="cloze" lang="zh" dir="ltr">${q}</div>`:''}
        <div class="ai-note"></div>
        <div class="term-actions">${action('reveal',tr('Show answer','看答案','أظهر الإجابة'),'button button-primary')}
          ${action('hint',tr('AI situation hint','AI 情境提示（英文）','تلميح سياقي بالإنجليزية بالذكاء الاصطناعي'),'utility','hidden')}</div>
        <div class="grading" hidden>
          <p class="study-zh">${text(r.zh,'zh')}</p>
          <p class="study-py" dir="ltr">${e(r.pinyin)}</p>
          ${listenBtn('hear')}
          <div class="ratings">${['Again','Hard','Good','Easy'].map((name,i)=>action('rate',tr(['Forgot','Hard','Got it','Easy'],['没记住','有点难','记得','很轻松'],['نسيت','صعب','تذكّرت','سهل'])[i],'',`data-rating="${name}"`)).join('')}</div>
        </div>
        ${action('leave',tr('End review','结束复习','إنهاء المراجعة'),'utility')}</section>`;
      const clue=$('[data-do="hint"]'), tip=$('.ai-note');
      handlers.leave=()=>list();
      handlers.hear=()=>hear(r.zh);
      handlers.reveal=b=>{
        b.parentElement.hidden=true;
        $('.grading').hidden=false;
        $('.grading button').focus({preventScroll:true});
      };
      handlers.hint=async()=>{
        clue.disabled=true;
        tip.textContent='…';
        try{tip.textContent=await S.hint(r.meaning,signal);}
        catch{tip.textContent=tr('No AI hint available. Try the saved context.','暂时无法生成提示，请参考原句。','التلميح غير متاح. راجع سياق الجملة.');}
      };
      handlers.rate=b=>{
        quiet();
        if(!S.grade(r,b.dataset.rating))message(storageError);
        turn++;review();
      };
      if(r.lang==='en' && await S.canHint() && !signal.aborted)clue.hidden=false;
    }
    handlers.review=async b=>{
      due=S.due();turn=0;
      b.disabled=true;
      try{await lib('fsrs','FSRS');if(!signal.aborted)review();}
      catch{message(loadError);b.disabled=false;}
    };
  }

  window.TikTools={
    openLine:id=>openLine(id,true),
    openWord:(q,context)=>open({mode:'dictionary',q,context}),
    open:mode=>open({mode,focus:mode!=='review'})
  };
  document.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const a=event.target.closest('[data-tool],[data-lookup],[data-study-line]');
    if(!a)return;
    event.preventDefault();
    if(a.dataset.lookup) window.TikTools.openWord(a.dataset.lookup,a.closest('[data-line]')?.dataset.line);
    else if(a.dataset.studyLine)window.TikTools.openLine(a.dataset.studyLine);
    else window.TikTools.open(a.dataset.tool);
  });
  if(tools){
    const mode=modeOfURL();
    open({mode:Object.hasOwn(titles,mode)?mode:'dictionary'});
  }
};
