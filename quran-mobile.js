// The same controls serve the desktop workspace and the mobile feed. Moving
// them, rather than cloning a panel, keeps votes, timers and practice in sync.
(function(root){
  'use strict';
  root.quranMobile=function({tr,lang,icon,svg,openLibrary,suspend,restore,onLayout,onClose,renderTab}){
    const $=id=>document.getElementById(id);
    const narrow=matchMedia('(max-width: 760px), (max-width: 1024px) and (max-height: 540px) and (orientation: landscape)');
    const drawer=document.createElement('dialog');
    drawer.id='qDrawer';
    drawer.setAttribute('aria-labelledby','qDrawerHeading');
    $('quranApp').append(drawer);
    const learn=tr('Study','学习','تعلّم');
    const settings=tr('Playback & preferences','播放与推荐','التشغيل والتفضيلات');
    const close=tr('Close','关闭','إغلاق');
    const home=tr('Home','首页','الرئيسية');
    const language=tr('Language','界面语言','اللغة');
    const menu=tr('More','更多','المزيد');
    const locationLink='index.html?lang='+lang;
    drawer.innerHTML=`
      <header id="qDrawerBar">
        <div id="qGrip" aria-hidden="true"></div>
        <h2 id="qDrawerHeading"></h2>
        <button id="qDrawerClose" aria-label="${close}">${svg('<path d="m6 6 12 12m0-12L6 18"/>')}</button>
      </header>
      <section id="qStudyPane"></section>
      <section id="qMenuPane">
        <div id="qSettingsRow"></div>
        <div id="qNowSlot"></div>
        <div id="qMenuLinks">
          <button id="qMySaved">${icon('bookmark')}${tr('Saved clips','我的收藏','المحفوظات')}</button>
        </div>
        <div id="qCourseSlot"></div>
        <label id="qLocaleRow">${language}</label>
        <a class="q-mobile-home" href="${locationLink}">${home} · <bdi>tiktalk</bdi>${icon('arrow')}</a>
      </section>`;
    const swipeHint=$('qTip').innerHTML;
    const top=document.querySelector('.q-top');
    const rail=document.createElement('div');
    rail.id='qRail';
    $('qPlayer').append(rail);
    top.insertAdjacentHTML('afterbegin',`<a id="qHome" href="${locationLink}" aria-label="${home}">${svg('<path d="m15 5-7 7 7 7"/>')}</a>`);
    top.insertAdjacentHTML('beforeend',`<button id="qOptions" aria-label="${menu}" aria-haspopup="dialog">${svg('<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></g>')}</button>`);
    const panel=document.querySelector('.q-panel');
    const undo=[];
    function move(el,parent){
      if(!el)return;
      const mark=document.createComment('mobile slot');
      el.before(mark);
      parent.append(el);
      undo.push(()=>mark.replaceWith(el));
    }
    for(const [key,name] of [
      ['qFav',tr('Save','收藏','حفظ')],['qHide',tr('Text','字幕','النص')],['qLoop',tr('Repeat','循环','تكرار')]
    ]){
      const label=document.createElement('span');
      label.textContent=name;
      label.className='q-mobile-label';
      label.setAttribute('aria-hidden','true');
      $(key).append(label);
    }
    function mount(){
      for(const id of ['qFav','qHide','qLoop'])move($(id),rail);
      move($('qToWords'),document.querySelector('.q-base'));
      move($('qNumber'),document.querySelector('.q-stream'));
      for(const id of ['qMode','qAuto'])move($(id),$('qSettingsRow'));
      for(const id of ['qNow','qShortcuts'])move($(id),$('qNowSlot'));
      move($('qBrowse'),$('qMenuLinks'));
      move(document.querySelector('.q-ear-link'),$('qCourseSlot'));
      move($('langSelect'),$('qLocaleRow'));
      move($('qCredits'),$('qMenuPane'));
      for(const el of [$('qReadingPrefs'),panel.querySelector('.q-tabs'),$('qBody'),$('qClipWarning'),$('qLocal')])move(el,$('qStudyPane'));
      $('qToWords').innerHTML=icon('book')+'<span>'+learn+'</span>';
    }
    let saved=null;
    function open(view){
      if(!narrow.matches)return;
      const study=view==='study';
      if(!drawer.open)saved=suspend();
      drawer.dataset.view=view;
      $('qDrawerHeading').textContent=study?$('qTitle').textContent:settings;
      $('qStudyPane').hidden=!study;
      $('qMenuPane').hidden=study;
      if(!drawer.open)drawer.showModal();
      drawer.scrollTop=0;
      if(study){
        renderTab();
        const current=$('qStudyPane').querySelector('.q-tabs [aria-pressed=true]');
        current?.focus({preventScroll:true});
      }
    }
    function hide(resume=true){
      if(!drawer.open)return;
      const previous=saved;
      saved=null;
      drawer.close();
      onClose();
      if(resume)restore(previous);
    }
    function layout(){
      document.querySelector('meta[name=theme-color]').content=narrow.matches?'#06151e':'#faf9f5';
      $('qTip').innerHTML=narrow.matches?icon('sound')+tr('Tap to listen · Swipe up','轻点听诵 · 上滑切换','اضغط للاستماع · مرّر لأعلى'):swipeHint;
      if(narrow.matches)mount();
      else{
        hide();
        while(undo.length)undo.pop()();
      }
      document.documentElement.classList.toggle('q-immersive',narrow.matches);
      onLayout(narrow.matches);
    }
    $('qToWords').setAttribute('aria-haspopup','dialog');
    $('qDrawerClose').onclick=()=>hide();
    $('qOptions').onclick=()=>open('menu');
    $('qMySaved').onclick=()=>openLibrary('saved');
    drawer.oncancel=e=>{e.preventDefault();hide();};
    drawer.onclick=e=>{
      if(e.target!==drawer)return;
      const r=drawer.getBoundingClientRect();
      if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)hide();
    };
    let startY;
    const bar=$('qDrawerBar');
    bar.ontouchstart=e=>{startY=e.touches.length===1?e.touches[0].clientY:null;};
    bar.ontouchcancel=()=>{startY=null;};
    bar.ontouchend=e=>{
      if(startY!=null&&e.changedTouches[0].clientY-startY>52)hide();
      startY=null;
    };
    narrow.addEventListener('change',layout);
    return {init:layout,open,hide,get active(){return narrow.matches;},get visible(){return drawer.open;}};
  };
})(window);
