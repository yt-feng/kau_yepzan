// One record per successful exercise and local calendar day, across courses.
(function (root) {
  'use strict';
  const KEY='tiktalk.journey.v1';
  const courses=['zh','en','music','quran'], goals=[1,3,5,10];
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
        days[day]=[...new Set(ids.filter(id=>typeof id==='string' && /^(zh|en|music|quran):[\w-]+$/.test(id)))];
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
    return {streak, xp, level:1+Math.floor(xp/100), today:today.length, counts, week};
  }
  if (typeof module!=='undefined' && module.exports) {
    module.exports={KEY,read,dateKey,credit,stats};
    return;
  }

  let storage, dialog, toast, timer, state;
  try { storage=root.localStorage; } catch { /* Keep this tab usable. */ }
  state=read(storage);
  function save() {
    try { storage.setItem(KEY,JSON.stringify(state)); }
    catch { storage=null; }
  }
  const fire='<svg aria-hidden="true" class="streak-icon" viewBox="0 0 24 24"><path fill="#d55322" d="M13 1C9 3 11 9 6 11L5 6C-3 17 6 23 12 23c9 0 14-10 5-17 1 3-1 5-1 5 0-5-1-8-3-10Z"/><path fill="#ffcf65" d="M12 12c0 3-5 4-4 7 1 4 8 4 8-1 0-3-3-6-4-6Z"/></svg>';
  function paint() {
    const {tr,icon}=root.tiktalk;
    const {xp,streak,today,week,level,counts}=stats(state);
    const goalLabel=tr('Daily goal','每日目标','الهدف اليومي');
    const heading=tr('Your progress','我的进度','تقدّمك');
    const arabicDays=streak===1?'يوم واحد':streak===2?'يومان متتاليان':streak+' '+(streak>=3&&streak<=10?'أيام متتالية':'يومًا متتاليًا');
    const streakLabel=tr(streak+' day streak','连续学习 '+streak+' 天',arabicDays);
    const days=week.map(d=>'<i class="'+(d?'met':'')+'"></i>').join('');
    for (const host of document.querySelectorAll('[data-journey]')) {
      host.innerHTML=`<button type="button" class="journey-line" aria-haspopup="dialog" title="${heading}">
        <span>${fire}${streakLabel}</span>
        <span class="journey-week" aria-hidden="true">${days}</span>
        <span class="journey-goal"><span>${goalLabel}</span><progress max="${state.goal}" value="${today}"></progress><bdi dir="ltr">${today} / ${state.goal}</bdi></span>
        <span dir="ltr">${xp} XP</span>${icon('down')}</button>`;
      host.firstElementChild.onclick=()=>dialog.showModal();
    }
    if (!dialog) {
      dialog=document.createElement('dialog');
      dialog.className='journey-dialog';
      dialog.setAttribute('aria-labelledby','journeyHeading');
      document.body.append(dialog);
      dialog.onclick=e=>{if(e.target===dialog) dialog.close();};
    }
    const paths=tr(['Chinese','English','Music','Quran Arabic'],['学中文','学英语','学音乐','古兰经阿语'],['الصينية','الإنجليزية','الموسيقى','لغة القرآن']);
    dialog.innerHTML=`<section>
      <form method="dialog"><h2 id="journeyHeading">${heading}</h2><button aria-label="${tr('Close','关闭','إغلاق')}">×</button></form>
      <div class="journey-level">${tr('Level','等级','المستوى')} ${level} <bdi dir="ltr">${xp} XP</bdi></div>
      <progress max="100" value="${xp%100}"></progress>
      <p>${tr('Next level in '+(100-xp%100)+' XP','再得 '+(100-xp%100)+' XP 升级','تبقّى '+(100-xp%100)+' نقطة للمستوى التالي')}</p>
      <h3>${fire} ${streakLabel}</h3>
      <div class="journey-week">${days}</div>
      <p>${tr('Last 7 days. Complete one exercise to keep your streak.','最近七天。每天完成一题即可延续连续学习记录。','آخر سبعة أيام. أكمل تمرينًا كل يوم لتواصل سلسلتك.')}</p>
      <label>${goalLabel} <select>${goals.map(g=>`<option value="${g}" ${state.goal===g?'selected':''}>${g} · ${g*10} XP</option>`).join('')}</select></label>
      <p>${tr('Each exercise earns 10 XP once a day.','同一练习每天首次成功可得 10 XP。','تكسب ١٠ نقاط لكل تمرين تنجح فيه مرة واحدة في اليوم.')}</p>
      <div class="journey-counts">${paths.map((p,i)=>`<a href="${['chinese','learn','music','quran'][i]}.html">${p}<strong>${counts[i]}</strong></a>`).join('')}</div>
      <p>${storage?tr('Today · Saved in this browser','今日完成 · 仅保存在此浏览器','اليوم · محفوظ في هذا المتصفح'):tr('Progress only lasts in this tab.','进度仅在当前页面有效。','التقدّم مؤقت في هذه الصفحة.')}</p>
    </section>`;
    dialog.querySelector('select').onchange=e=>{
      state.goal=Number(e.target.value);
      save(); paint(); dialog.querySelector('select').focus();
    };
  }
  function award(course,id,silent=false) {
    if (storage) state=read(storage);
    const gained=credit(state,course,id);
    if (!gained) return 0;
    save(); paint();
    if(silent) return gained;
    const {tr}=root.tiktalk;
    const {today,xp,level}=stats(state);
    if (!toast) {
      toast=document.createElement('div');
      toast.className='journey-toast';
      toast.setAttribute('role','status');
    }
    (document.querySelector('dialog[open]')||document.body).append(toast);
    toast.textContent='+10 XP · '+ (xp%100===0 ? tr('Level ','等级 ','المستوى ')+level :
      today===state.goal ? tr('Daily goal reached!','每日目标达成！','حققت هدف اليوم!') :
      today===1 ? tr('Streak started for today','今天已打卡','أنجزت تمرين اليوم') :
      tr(today+' completed today','今天完成 '+today+' 项','أنجزت اليوم '+today));
    clearTimeout(timer);
    timer=setTimeout(()=>toast.remove(),2600);
    return gained;
  }
  function refresh() {
    if (storage) state=read(storage);
    paint();
  }
  document.addEventListener('DOMContentLoaded',paint,{once:true});
  root.addEventListener('pageshow',e=>{ if(e.persisted) refresh(); });
  root.addEventListener('storage',e=>{ if(e.key===KEY || !e.key) refresh(); });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh();});
  root.Journey={award,refresh};
})(typeof window==='undefined'?globalThis:window);
