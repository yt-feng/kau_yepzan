// One record per successful exercise and local calendar day, across courses.
(function (root) {
  'use strict';
  const KEY='tiktalk.journey.v1';
  const courses=['zh','en','music','quran','arabic'], goals=[1,3,5,10];
  function dateKey(at, offset=0) {
    const d=new Date(at);
    d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function read(storage) {
    let raw;
    try { raw=JSON.parse(storage.getItem(KEY)); } catch { /* Private browsing. */ }
    const days={};
    for (const [day,ids] of Object.entries(raw?.days || {})) {
      if (/^\d{4}-\d\d-\d\d$/.test(day) && Array.isArray(ids))
        days[day]=[...new Set(ids.filter(id=>typeof id==='string' && /^(zh|en|music|quran|arabic):[\w-]+$/.test(id)))];
    }
    return {goal:goals.includes(raw?.goal)?raw.goal:3,days};
  }
  function credit(state,course,id,at=Date.now()) {
    if (!courses.includes(course) || typeof id!=='string' || !/^[\w-]+$/.test(id)) return 0;
    const key=course+':'+id;
    const list=state.days[dateKey(at)] ||= [];
    if (list.includes(key)) return 0;
    list.push(key);
    return 10;
  }
  function stats(state,at=Date.now()) {
    const today=state.days[dateKey(at)]||[];
    const xp=Object.values(state.days).reduce((n,list)=>n+list.length*10,0);
    let streak=0, offset=today.length ? 0 : -1;
    while (state.days[dateKey(at,offset--)]?.length) streak++;
    const counts=courses.map(course=>today.filter(id=>id.startsWith(course+':')).length);
    const week=Array.from({length:7},(_,i)=>!!state.days[dateKey(at,i-6)]?.length);
    if(!counts[4])counts.pop();
    return {streak, xp, level:1+Math.floor(xp/100), today:today.length, counts, week};
  }
  if (typeof module!=='undefined' && module.exports) {
    module.exports={KEY,read,dateKey,credit,stats};
    return;
  }

  let storage, dialog, toast, timer, midnight;
  try { storage=root.localStorage; } catch { /* Keep this page usable. */ }
  let state=read(storage), displayedDay;
  const summary=()=>({...stats(state),goal:state.goal});
  const fire='<svg aria-hidden="true" class="jt-fire" viewBox="0 0 24 24"><path fill="currentColor" d="M13 1C9 3 11 9 6 11L5 6C-3 17 6 23 12 23c9 0 14-10 5-17 1 3-1 5-1 5 0-5-1-8-3-10Z"/><path fill="#ffd698" d="M12 12c0 3-5 4-4 7 1 4 8 4 8-1 0-3-3-6-4-6Z"/></svg>';
  function save(){
    try{ storage.setItem(KEY,JSON.stringify(state)); }
    catch{ storage=null; }
    paint(true);
  }
  function labels(values=summary()){
    const {tr}=root.tiktalk;
    const {xp,streak,today,goal}=values;
    const streakText=streak===0?tr('Start a streak','开始打卡','ابدأ سلسلتك'):
      tr(streak+'-day streak','已连续 '+streak+' 天',streak===1?'يوم واحد':streak===2?'يومان متتاليان':
        streak+' '+(streak<=10?'أيام متتالية':'يومًا متتاليًا'));
    return {streakText,heading:tr('Your progress','学习进度','تقدّمك'),goalText:tr('Daily goal','每日目标','الهدف اليومي'),
      points:`<bdi dir="ltr">${xp} XP</bdi>`,fraction:`<bdi dir="ltr">${today} / ${goal}</bdi>`};
  }
  function bar(){
    const {icon,tr}=root.tiktalk;
    const values=summary();
    const {today,goal,xp}=values;
    const {streakText,heading,goalText,points,fraction}=labels(values);
    for(const host of document.querySelectorAll('[data-journey]')){
      let button=host.querySelector('.jt-bar');
      if(!button){
        button=document.createElement('button');
        button.type='button';
        button.className='jt-bar';
        button.title=heading;
        button.setAttribute('aria-haspopup','dialog');
        button.onclick=open;
        host.append(button);
      }
      button.setAttribute('aria-label',[heading,streakText,goalText+' '+today+' / '+goal,xp+' XP'].join(' · '));
      button.innerHTML=`<span class="jt-streak">${fire}${streakText}</span>
        <span class="jt-daily"><span>${goalText}</span><progress aria-hidden="true" max="${goal}" value="${Math.min(today,goal)}"></progress>${fraction}${today>=goal?icon('check'):''}</span>
        <span class="jt-total">${points}</span><span class="jt-open"><span>${tr('Progress','进度','التقدّم')}</span>${icon('down')}</span>`;
    }
  }
  function dueCount(key){
    try{
      const data=JSON.parse(storage.getItem('tiktalk.'+key+'.v1'));
      return Object.values(data?.answers||{}).filter(a=>a&&(!a.correct||!(a.dueAt>Date.now()))).length;
    }catch{return 0;}
  }
  function courseLinks(counts){
    const {lang,tr,icon,mandarinPath,chineseLabel}=root.tiktalk;
    const {teach,cc}=mandarinPath();
    const videoKey=language=>language==='en'?'chineseEn':'chinese';
    const review=n=>tr('Review '+n,'复习 '+n+' 项','راجع '+n);
    const chineseQuery=language=>{
      const params=new URLSearchParams({lang,teach:language});
      if(cc)params.set('cc',cc);
      return params;
    };
    const names=tr(['Chinese','English','Music','Quran Arabic'],['学中文','学英语','学音乐','古兰经阿语'],['الصينية','الإنجليزية','الموسيقى','لغة القرآن']);
    if(counts[4])names.push(tr('Everyday Arabic','阿语带练','العربية اليومية'));
    const links=names.map((name,i)=>{
      const query=i===0?chineseQuery(teach):new URLSearchParams({lang});
      let action=tr('Practice','练习','تدرّب');
      try{
        if(i<2){
          const due=dueCount(i===0?videoKey(teach):'learning');
          if(due){
            query.set('mode','review');
            action=review(due);
          }
          if(i===0)action=tr(teach==='en'?'In English':'In Arabic',teach==='en'?'英语讲解':'阿语讲解',teach==='en'?'بالإنجليزية':'بالعربية')+' · '+action;
        }else if(i===2){
          const recent=JSON.parse(storage.getItem('tiktalk.music.v1'))?.at(-1);
          const match=/^(lake|path)-(melody|rhythm|ear)-\d$/.exec(recent);
          if(match){query.set('song',match[1]);query.set('mode',match[2]);}
        }
      }catch{ /* Use the standard practice link. */ }
      if(i===4){query.set('lang','zh');query.set('mode','teacher');}
      const href=['chinese','learn','music','quran','arabic'][i]+'.html?'+query.toString().replaceAll('&','&amp;');
      return `<a href="${href}"><strong>${name}</strong><bdi dir="ltr">${counts[i]*10} XP</bdi><span>${action} ${icon('arrow')}</span></a>`;
    }).join('');
    // One Chinese XP total, two independent review queues. Do not change
    // the selected teacher merely because a different class has cards due.
    const other=teach==='en'?'ar':'en';
    const pending=dueCount(videoKey(other));
    let extra='';
    if(pending){
      const query=chineseQuery(other);
      query.set('mode','review');
      extra=`<p><a class="text-link jt-other-review" href="chinese.html?${query.toString().replaceAll('&','&amp;')}">${chineseLabel(other)} · ${review(pending)} ${icon('arrow')}</a></p>`;
    }
    return `<div class="jt-links">${links}</div>${extra}`;
  }
  function calendar(week){
    const {tr,lang}=root.tiktalk;
    const now=new Date();
    const format=opts=>new Intl.DateTimeFormat(lang,{calendar:'gregory',...opts});
    const short=format({weekday:lang==='ar'?'narrow':'short'});
    const full=format({weekday:'long',day:'numeric',month:'long'});
    return week.map((yes,i)=>{
      const d=new Date(now);
      d.setDate(now.getDate()+i-6);
      const label=full.format(d)+' · '+(yes?tr('Practiced','已练习','تمرّنت'):tr('No practice','未练习','لم تتمرّن'));
      return `<time datetime="${dateKey(d)}" title="${label}" aria-label="${label}" class="${yes?'is-done':''}" ${i===6?'aria-current="date"':''}>
        ${short.format(d)}<b>${d.getDate()}</b></time>`;
    }).join('');
  }
  function dashboard(){
    const {tr,lang}=root.tiktalk;
    const values=summary();
    const {xp,week,today,goal,level,counts}=values;
    const {points,fraction,streakText,goalText}=labels(values);
    const remaining=100-xp%100;
    const date=new Date().toLocaleDateString(lang,{month:'short',day:'numeric',calendar:'gregory'});
    const pane=dialog.querySelector('.jt-pane');
    const goalFocused=pane.contains(document.activeElement)&&document.activeElement.matches('input[name="jt-goal"]');
    pane.innerHTML=`<div class="jt-today">
      <div class="jt-ring" style="--jt-fill:${Math.min(1,today/goal)*100}%"><strong>${fraction}</strong></div>
      <div><span>${date} · ${tr('Today','今日','اليوم')}</span>
        <h3>${today>=goal?tr('Goal reached!','今日目标已达成！','حقّقت هدفك!'):tr('Daily practice','今日练习','تمارين اليوم')}</h3>
        <p>${tr('Level '+level,'等级 '+level,'المستوى '+level)} · ${points} · ${tr(remaining+' XP to level up','再得 '+remaining+' XP 升级','تبقّى '+remaining+' نقطة للترقية')}</p>
      </div></div>
      <fieldset><legend>${goalText}</legend><div class="jt-goals">${goals.map(g=>`<label>
        <input type="radio" name="jt-goal" value="${g}" ${goal===g?'checked':''}><span>${g} <small dir="ltr">${g*10} XP</small></span></label>`).join('')}</div></fieldset>
      <p>${tr('Earn 10 XP the first time you pass each exercise every day.','每道练习每天首次答对可得 10 XP。','تكسب ١٠ نقاط عند اجتياز كل تمرين لأول مرة في اليوم.')}</p>
      <div class="jt-days"><h3>${fire}${streakText}</h3><span>${tr('Last 7 days','最近七天','آخر ٧ أيام')}</span></div>
      <div class="jt-calendar">${calendar(week)}</div>
      <p>${tr('Pass one exercise each day to keep your streak.','每天完成一项练习即可延续打卡。','اجتز تمرينًا واحدًا كل يوم لمواصلة سلسلتك.')}</p>
      <h3>${tr('Today by course','今日各课程进度','تقدّم اليوم حسب الدورة')}</h3>
      ${courseLinks(counts)}`;
    if(goalFocused)pane.querySelector('input:checked').focus({preventScroll:true});
    dialog.querySelector('.jt-local').textContent=storage?tr('Saved only in this browser','仅存于当前浏览器','محفوظ في هذا المتصفّح فقط'):
      tr('Temporary progress. This page can’t save changes.','当前页面无法保存进度，关闭后将丢失。','التقدّم مؤقت. يتعذّر حفظ التغييرات في هذه الصفحة.');
    dialog.querySelector('details').hidden=!storage||!root.JourneyTransfer;
  }
  function transfer(){
    const {tr,lang}=root.tiktalk;
    const api=root.JourneyTransfer;
    const box=dialog.querySelector('details');
    box.innerHTML=`<summary>${tr('Move progress to another device','迁移学习记录','نقل التقدّم إلى جهاز آخر')}</summary>
      <p>${tr('Save a private file with your learning history, settings and saved words. Import it here on your other device.',
        '导出文件含学习历史、偏好及生词，请妥善保管。在另一台设备的此处导入即可。',
        'احفظ ملفًا خاصًا يضم سجلّ تعلّمك وتفضيلاتك وكلماتك المحفوظة، ثم استورده هنا على جهازك الآخر.')}</p>
      <div class="jt-actions"><button data-export>${tr('Save file','导出文件','حفظ الملف')}</button>
      <button data-select>${tr('Import file','导入文件','استيراد الملف')}</button><input hidden type="file" accept=".json,application/json"></div>
      <p role="status" aria-live="polite"></p>
      <div class="jt-preview" hidden><p>${tr('Merge both histories and saved items. Newer reviews win. Keep settings on this device. The page will reload.',
        '合并练习和收藏，重复项保留最新复习进度，已有本机设置优先。确认后刷新页面。','سندمج السجلّين والمحفوظات ونحتفظ بأحدث مراجعة وبإعدادات هذا الجهاز. ستُعاد تحميل الصفحة.')}</p>
        <div class="jt-actions"><button data-cancel>${tr('Cancel','取消','إلغاء')}</button><button data-merge>${tr('Merge & reload','合并并刷新','دمج وإعادة تحميل')}</button></div></div>`;
    const status=box.querySelector('[role=status]');
    const input=box.querySelector('input');
    const preview=box.querySelector('.jt-preview');
    const select=box.querySelector('[data-select]');
    box.ontoggle=()=>{if(box.open)box.scrollIntoView?.({block:'nearest'});};
    let pending;
    function clear(){
      pending=null;
      preview.hidden=true;
      input.value='';
      status.textContent='';
    }
    box.querySelector('[data-export]').onclick=()=>{
      clear();
      try{
        const url=URL.createObjectURL(new Blob([api.snapshot(storage)],{type:'application/json'}));
        const a=document.createElement('a');
        a.download='tiktalk-'+dateKey(Date.now())+'.json';
        a.href=url;
        box.append(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      }catch(e){
        status.textContent=e.message==='empty'?tr('Complete an exercise first.','先完成一项练习吧。','أكمل تمرينًا أولًا.'):
          tr('Couldn’t export these records.','无法导出当前记录。','تعذّر تصدير هذا السجلّ.');
      }
    };
    select.onclick=()=>{clear();input.click();};
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file)return;
      select.disabled=true;
      try{
        if(file.size>api.limit)throw Error('size');
        const raw=await file.text();
        if(!dialog.open||!input.isConnected||!box.open)return;
        const {records,exportedAt}=api.parse(raw);
        const xp=Object.values(records.journey?.days||{}).reduce((n,ids)=>n+new Set(ids).size*10,0);
        const words=records.vocabulary?.length||0;
        const date=new Date(exportedAt).toLocaleDateString(lang,{dateStyle:'medium',calendar:'gregory'});
        status.textContent=tr('File from '+date,date+' 的记录','ملف بتاريخ '+date)+' · '+xp+' XP · '+tr(words+' saved words',words+' 个生词','كلمات محفوظة '+words);
        pending=raw;
        preview.hidden=false;
        box.querySelector('[data-cancel]').focus();
      }catch(error){
        status.textContent=error.message==='size'?tr('Choose a file under 4 MB.','请选择小于 4 MB 的文件。','اختر ملفًا أصغر من ٤ ميغابايت.'):
          tr('Choose a valid tiktalk progress file.','请选择有效的 tiktalk 学习记录文件。','اختر ملف تقدّم صالحًا من tiktalk.');
      }finally{select.disabled=false;}
    };
    box.querySelector('[data-cancel]').onclick=()=>{clear();select.focus();};
    box.querySelector('[data-merge]').onclick=()=>{
      if(!pending)return;
      try{api.restore(storage,pending);}
      catch{
        status.textContent=tr('Couldn’t merge. Check browser storage and try again.','合并失败，请检查浏览器存储空间后重试。','تعذّر الدمج. تحقّق من مساحة التخزين في المتصفّح وحاول مجددًا.');
        return;
      }
      clear();
      refresh();
      root.location.reload();
    };
  }
  function open(){
    if(dialog?.open)return;
    const {tr}=root.tiktalk;
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.className='jt-dialog';
      dialog.setAttribute('aria-labelledby','jt-title');
      document.body.append(dialog);
      dialog.innerHTML=`<section>
        <form method="dialog"><h2 id="jt-title">${labels().heading}</h2><button aria-label="${tr('Close','关闭','إغلاق')}" autofocus>×</button></form>
        <div class="jt-pane"></div><p class="jt-local"></p><details></details></section>`;
      dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
      dialog.onchange=e=>{
        if(e.target.name!=='jt-goal')return;
        if(storage)state=read(storage);
        state.goal=Number(e.target.value);
        save();
      };
      dialog.onclose=()=>{
        const filePanel=dialog.querySelector('details');
        filePanel.open=false;
        filePanel.replaceChildren();
      };
    }
    if(storage)state=read(storage);
    dashboard();
    transfer();
    document.querySelectorAll('video,audio').forEach(el=>{if(!el.paused)el.pause();});
    dialog.showModal();
    dialog.scrollTop=0;
  }
  function award(course,id,silent=false){
    if(storage)state=read(storage);
    const gained=credit(state,course,id);
    if(!gained)return 0;
    save();
    if(silent)return gained;
    const {tr}=root.tiktalk;
    const {today,xp,level}=stats(state);
    if(!toast){
      toast=document.createElement('div');
      toast.className='journey-toast';
      toast.setAttribute('role','status');
    }
    (document.querySelector('dialog[open]')||document.body).append(toast);
    toast.textContent='+10 XP · '+(xp%100===0?tr('Level ','等级 ','المستوى ')+level:
      today===state.goal?tr('Daily goal reached!','每日目标达成！','حققت هدف اليوم!'):
      today===1?tr('Today’s streak secured','今天已打卡','أنجزت تمرين اليوم'):
      tr(today+' completed today','今天完成 '+today+' 项','أنجزت اليوم '+today));
    clearTimeout(timer);
    timer=setTimeout(()=>toast.remove(),2600);
    return gained;
  }
  function paint(changed=false){
    // The syllable player and ordinary shorts have no dashboard. Their
    // only scheduled callbacks should be the controlled listening gaps.
    if(document.body.dataset.page==='arabic'&&!document.getElementById('teacherPlayer'))return;
    displayedDay=dateKey(Date.now());
    bar();
    if(dialog?.open)dashboard();
    if(changed)document.dispatchEvent(new CustomEvent('journeychange',{detail:summary()}));
    clearTimeout(midnight);
    const next=new Date();
    next.setHours(24,0,0,50);
    midnight=setTimeout(refresh,Math.max(100,next-Date.now()));
  }
  function refresh(){
    const previous=state;
    if(storage)state=read(storage);
    paint(displayedDay!==dateKey(Date.now())||JSON.stringify(previous)!==JSON.stringify(state));
  }
  document.addEventListener('DOMContentLoaded',()=>paint(),{once:true});
  root.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  root.addEventListener('storage',e=>{if(e.key===KEY||!e.key)refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  root.Journey={award,refresh,open,summary};
})(typeof window==='undefined'?globalThis:window);
