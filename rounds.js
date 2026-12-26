'use strict';
/* Each round uses the editorial example, then a new situation with the same expression.
   The spoken examples are local recordings, separate from the original clip soundtrack. */
window.createRounds = function({items, getState, visit, update, pause, resume, topicName, nextRound, translationControl, renderTranslation}) {

  const {tr,lang,icon}=window.tiktalk, R=window.TikRounds, C=window.LearningCore;
  const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const dlg=document.createElement('dialog');
  dlg.id='playRound'; dlg.className='play-round'; dlg.setAttribute('aria-labelledby','roundTitle');
  document.body.append(dlg);
  const $=s=>dlg.querySelector(s);
  const t={
    title:tr('Listen and build','听音拼句','استمع ورتّب'),
    normal:tr('Hear the example','听例句','استمع إلى المثال'),
    slow:tr('Slow','慢放','ببطء'),
    close:tr('Close','关闭','إغلاق'),
    album:tr('My postcards','我的明信片','بطاقاتي البريدية'),
    quiz:tr('Try it somewhere new','换个场景试试','جرّب في موقف جديد'),
    tiles:tr('Word tiles','拼单词','كلمات'),
    type:tr('Type it','听写','إملاء'),
    hint:tr('Hint','提示','تلميح'),
    check:tr('Check','检查','تحقّق'),
    watch:tr('Watch clip','看原片','شاهد المقطع'),
    next:tr('Next round','再来一局','جولة أخرى'),
    undo:tr('Undo','撤销','تراجع'),
    saved:tr('Postcards stay in this browser. Take a break whenever you like.','明信片保存在这台设备的浏览器里，随时可以休息。','تبقى البطاقات في هذا المتصفح. خذ استراحة متى شئت.'),
    now:tr('You can still play, but this browser can’t save your postcards.','浏览器无法保存明信片，仍可继续练习。','يمكنك اللعب لكن لا يمكن حفظ البطاقات في هذا المتصفح.'),
    due:tr('Try it again in 10 minutes from Review.','10 分钟后，可在“复习”里再练一次。','ستجدها في المراجعة بعد عشر دقائق.'),
    round:tr('Play a round','玩一局','العب جولة'),
    done:tr('All done','先到这里','اكتفيت الآن'),
    try:tr('Try another answer.','再选一次。','جرّب إجابة أخرى.'),
    tap:tr('Tap the words in order.','按听到的顺序点选单词。','اختر الكلمات بالترتيب.'),
    model:tr('Example audio unavailable. Use the text clue.','例句音频暂不可用，请看文字提示。','التسجيل غير متاح. استخدم التلميح النصي.'),
    peek:tr('Read the sentence','查看例句','اعرض الجملة'),
    phrase:tr('Type the sentence you hear.','写下你听到的句子。','اكتب الجملة التي تسمعها.'),
  };
  let item, audio, slow=false, stopped=true, mode='tiles', tiles, picked, typed, assisted, step, view, fresh, stored, showing=false;
  const count=()=>R.collected(items,getState()).length;
  const awake=()=>dlg.open;
  function refresh() {
    const countEl=document.getElementById('cardCount');
    if(countEl)countEl.textContent=count()+' / '+items.length;
  }
  function stop() {
    stopped=true;
    if(audio){audio.pause(); audio.onended=audio.onerror=null;audio=null}
    $('[data-r="hear"]')?.classList.remove('speaking');
  }
  function hear() {
    stop();
    const sound=new Audio('assets/listening/'+item.id+'.mp3');
    audio=sound;stopped=false;
    sound.playbackRate=slow ? .75 : 1;
    const lamp=$('[data-r="hear"]');
    lamp?.classList.add('speaking');
    const failed=()=>{
      if(sound!==audio || stopped || !dlg.open)return;
      stop();
      if($('.round-error'))$('.round-error').textContent=t.model;
      if(view==='build'){showing=assisted=true;$('.round-clue').hidden=false;}
    };
    sound.onended=()=>{if(sound===audio)stop();};
    sound.onerror=failed;
    sound.play().catch(failed);
  }
  function shell(title,body,category) {
    const stepLabel=step ? '<span dir="ltr">'+step+' / 2</span>' : '';
    dlg.innerHTML=`<div class="round-wrap">
      <header class="round-top">
        <div class="round-kicker"><img src="./logo.svg" alt="">${esc(category)}</div>
        ${step?'<progress max="2" value="'+step+'" aria-label="'+esc(title)+'"></progress>':''}
        ${stepLabel}<button class="round-close" data-r="close" aria-label="${t.close}">×</button>
      </header>
      <h2 tabindex="-1" id="roundTitle">${title}</h2>${body}
      <p role="status" class="round-error"></p>
    </div>`;
    renderTranslation();
    if(!dlg.open){pause(); dlg.showModal();}
    dlg.scrollTop=0;
    $('#roundTitle').focus({preventScroll:true});
  }
  const speaker=()=>`<div class="round-sound">
    <button data-r="hear" class="play-voice">${icon('sound')}${t.normal}</button>
    <button data-r="slow" aria-pressed="${slow}"><bdi>0.75×</bdi> ${t.slow}</button>
  </div>`;
  function start(i,autoplay=true) {
    stop();
    // Returning to the original clip keeps the learner’s draft in this tab.
    if(view==='build' && i.id===item?.id && !dlg.open) {
      drawBuild();
      if(autoplay)hear();
      return;
    }
    item=i; assisted=showing=false; typed=''; picked=[]; tiles=R.scramble(item.example);
    step=1;view='build'; slow=false;
    drawBuild();
    if(autoplay) hear();
  }
  function drawBuild() {
    const typing=mode==='type';
    shell(t.title,`<div class="round-toolbar">${speaker()}
      <div class="round-modes" role="group" aria-label="${t.title}">
        <button data-r="tiles" aria-pressed="${!typing}">${t.tiles}</button>
        <button data-r="type" aria-pressed="${typing}">${t.type}</button>
      </div></div>
      <div class="round-directions">
        <p class="round-instruction">${typing?t.phrase:t.tap}</p>
        ${translationControl('roundLanguage')}
      </div>
      <p class="example-translation" hidden></p>
      ${typing ? `<textarea id="roundInput" dir="ltr" lang="en" maxlength="250" rows="2" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" aria-label="${t.phrase}">${esc(typed)}</textarea>` :
      `<div class="round-answer" dir="ltr" lang="en" role="group" aria-label="${t.title}"></div>
      <div class="round-bank" dir="ltr" lang="en">${tiles.map((w,j)=>`<button class="word-tile" data-tile="${j}">${esc(w)}</button>`).join('')}</div>`}
      <div class="round-help"><button data-r="hint">${t.hint}</button>
        <button data-r="peek">${t.peek}</button>${typing?'':`<button data-r="undo">${t.undo}</button>`}</div>
      <div role="status" class="round-message"></div>
      <p class="round-clue" lang="en" dir="ltr" ${showing?'':'hidden'}>${esc(item.example)}</p>
      <footer class="round-bottom"><button data-r="watch">${icon('play')}${t.watch}</button><button class="round-primary" data-r="check">${t.check} ${icon('arrow')}</button></footer>`, topicName(item.topic));
    if(typing){
      $('#roundInput').oninput=e=>{typed=e.target.value;sync();};
      $('#roundInput').onkeydown=e=>{if(!e.isComposing && e.key==='Enter'){e.preventDefault();$('[data-r="check"]').click();}};
    }
    sync();
  }
  const response=()=>mode==='type'?typed:picked.map(k=>tiles[k]).join(' ');
  const feedback=(text,kind='')=>{
    const msg=$('.round-message');
    if(!msg)return;
    msg.textContent=text;msg.dataset.kind=kind;
  };
  function sync() {
    feedback('');
    if(mode==='tiles') {
      const answer=$('.round-answer');
      answer.innerHTML=picked.map((n,j)=>`<button class="word-tile" data-remove="${j}" aria-label="${t.undo} ${esc(tiles[n])}">${esc(tiles[n])}</button>`).join('');
      if(!picked.length)answer.innerHTML='<span aria-hidden="true">'+tiles.map(()=>'<i></i>').join('')+'</span>';
      dlg.querySelectorAll('[data-tile]').forEach(b=>{
        b.disabled=picked.includes(Number(b.dataset.tile));
        b.classList.remove('suggest');
      });
      $('[data-r="undo"]').disabled=!picked.length;
    }
    $('[data-r="check"]').disabled=!response().trim();
  }
  function evaluate(hint=false) {
    const check=R.compare(item.example,response());
    if(check.ok && !hint) {situation();return;}
    if(check.ok){feedback(tr('Ready to check!','可以检查啦！','جاهز للتحقق!'));return;}
    assisted=true;
    const place=check.match+1;
    if(!check.next){
      feedback(tr('The sentence ends earlier. Remove the extra words.','句子已经结束了，去掉多余的单词。','انتهت الجملة. احذف الكلمات الزائدة.'),'retry');
    } else if(hint) {
      const k=tiles.findIndex((w,n)=>w===check.next&&!picked.slice(0,check.match).includes(n));
      if(mode==='tiles'){
        picked=picked.slice(0,check.match);sync();
        $('[data-tile="'+k+'"]')?.classList.add('suggest');
      }
      feedback(tr('Word '+place+' is “'+check.next+'”.','第 '+place+' 个词是 “'+check.next+'”。','الكلمة رقم '+place+' هي «'+check.next+'».'),'hint');
    }else{
      if(mode==='tiles')picked=picked.slice(0,check.match);
      sync();
      feedback(tr('Listen again and check word '+place+'.','再听一遍，留意第 '+place+' 个词。','استمع مجددًا وانتبه للكلمة رقم '+place+'.'),'retry');
      if(mode==='type'){
        const input=$('#roundInput');input.focus();
        const wrong=[...typed.matchAll(/[\p{L}0-9’']+/gu)][check.match];
        if(wrong)input.setSelectionRange(wrong.index,wrong.index+wrong[0].length);
      }
    }
  }
  function situation() {
    stop();step=2;view='context';
    const [prompts,answers]=window.REVIEW_QUESTIONS[item.id];
    shell(t.quiz,`<button class="round-reveal" data-r="recall">${icon('sound')} ${t.hint}</button>
      <div class="round-right" hidden>${icon('check')} <div><bdi lang="en">${esc(item.example)}</bdi>
        <p class="example-translation" hidden></p></div></div>
      <p class="round-situation">${esc(prompts[lang])}</p>
      <div class="round-options" dir="ltr" lang="en">${C.questionChoices({answers}).map(({text,index},pos)=>`<button data-pick="${index}"><span>${String.fromCharCode(65+pos)}</span>${esc(text)}</button>`).join('')}</div>
      <div class="round-message" role="status"></div>`,
      tr('Sentence complete!','拼对啦！','أحسنت!'));
  }
  function choose(btn) {
    if(btn.disabled||view!=='context')return;
    const state=getState(), choice=Number(btn.dataset.pick);
    const result=C.answer(state,{id:item.id,correctIndex:0},choice,Date.now(),false,assisted);
    if(!result.correct) {
      assisted=true;btn.disabled=true;
      feedback(t.try+' '+item.meaning,'retry');
      stored=update();return;
    }
    fresh=R.finish(state,item,assisted);
    stored=update();refresh();reward();
    window.Journey?.award('en',item.id);
  }
  function card(i) {
    return `<div class="round-picture"><div class="scene-art art-${R.picture(i.id)}"></div>
      <b dir="ltr" class="postmark">tiktalk<br>№ ${String(items.indexOf(i)+1).padStart(2,'0')}</b></div>`;
  }
  function reward() {
    stop();step=0;view='won';
    const scene=window.MANDARIN.find(s=>s.id===R.pairs[item.id]);
    const canContinue=!!nextRound(item.id);
    const prompts={
      tea:tr('Order milk tea in Mandarin','用中文点奶茶','اطلب شاي الحليب بالصينية'),
      market:tr('Ask the price in Mandarin','用中文问价','اسأل عن السعر بالصينية'),
      metro:tr('Find the subway in Mandarin','用中文问路去地铁站','اسأل عن محطة المترو بالصينية'),
      friends:tr('Make plans in Mandarin','用中文和朋友约时间','اتفق على موعد بالصينية'),
      photo:tr('Ask for a photo in Mandarin','用中文请人拍照','اطلب صورة بالصينية'),
      noodles:tr('Order noodles in Mandarin','用中文点一碗面','اطلب النودلز بالصينية')
    };
    shell(fresh?tr('You earned a postcard!','收到了一张明信片！','حصلت على بطاقة!'):tr('That one stuck!','又记牢了一句！','تذكّرتها!'),
      `<div class="won-card">${card(item)}
        <div><button data-r="hear" aria-label="${t.normal}">${icon('sound')}</button>
        <p dir="ltr" lang="en">${esc(item.example)}</p>
        <p class="example-translation" hidden></p>
        <small>${esc(item.meaning)}</small></div>
      </div>
      <p class="round-return">${!stored?t.now:assisted?t.due:tr('It’s yours to keep, even if you take a break.','休息几天，明信片也会一直在。','ستبقى معك حتى لو أخذت استراحة.')}</p>
      ${scene?`<a class="round-bridge" href="mandarin.html?lesson=${scene.id}&amp;from=${item.id}">${prompts[scene.id]} ${icon('arrow')}</a>`:''}
      <footer class="round-bottom"><button data-r="album">${t.album} · ${count()}</button>
        ${canContinue ? `<button class="round-primary" data-r="next">${t.next} ${icon('arrow')}</button>`
          : `<button class="round-primary" data-r="close">${t.done}</button>`}</footer>
      ${canContinue ? `<button class="round-done" data-r="close">${t.done}</button>` : ''}`,topicName(item.topic));
  }
  function album() {
    stop();step=0;view='album';
    const owned=R.collected(items,getState()).sort((a,b)=>getState().postcards[b.id].earned-getState().postcards[a.id].earned);
    shell(t.album,`<p class="round-note">${stored===false?t.now:t.saved}</p>
      <div class="round-album">${owned.map(i=>`<button data-open="${i.id}">${card(i)}<bdi lang="en">${esc(i.phrase)}</bdi></button>`).join('')}</div>
      ${!owned.length?`<div class="album-preview">${card(items.find(i=>i.id==='A010'))}<p>${tr('Listen, build a sentence and use it in a new situation to collect your first postcard.','听例句、拼单词，再换个场景用一次，收下第一张明信片。','استمع ورتّب الجملة ثم استخدمها في موقف جديد لتحصل على بطاقتك الأولى.')}</p></div>`:''}
      <footer class="round-bottom"><button data-r="close">${t.done}</button><button class="round-primary" data-r="next">${t.round} ${icon('arrow')}</button></footer>`,
      count()+' / '+items.length);
  }
  const actions={
    recall:()=>{assisted=true;$('.round-right').hidden=false;$('[data-r="recall"]').hidden=true;hear();},
    hear, album, close:()=>dlg.close(), hint:()=>evaluate(true), check:()=>evaluate(),
    slow:()=>{slow=!slow;$('[data-r="slow"]').setAttribute('aria-pressed',String(slow)); hear();},
    peek:()=>{showing=!showing;assisted=true;$('.round-clue').hidden=!showing;},
    undo:()=>{picked.pop();sync();},
    next:()=>{
      const i=nextRound(view==='won'?item.id:null);
      if(i){visit(i);start(i);}
    },
    watch:()=>{dlg.close();visit(item);},
    tiles:()=>{if(mode!=='tiles'){mode='tiles';drawBuild();}},
    type:()=>{if(mode!=='type'){mode='type';drawBuild();$('#roundInput').focus();}}
  };
  dlg.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.r){actions[b.dataset.r]();return;}
    if(b.hasAttribute('data-tile')) {
      picked.push(Number(b.dataset.tile));sync();
      if(picked.length===tiles.length)$('[data-r="check"]').focus({preventScroll:true});
    } else if(b.hasAttribute('data-remove')) {
      const [key]=picked.splice(Number(b.dataset.remove),1);sync();
      $('[data-tile="'+key+'"]').focus({preventScroll:true});
    } else if(b.hasAttribute('data-pick'))choose(b);
    else if(b.dataset.open){const i=items.find(i=>i.id===b.dataset.open);if(i){visit(i);start(i);}}
  });
  dlg.addEventListener('close',()=>{stop();dlg.replaceChildren();resume();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  refresh();
  return {start,album,refresh,awake};
};
