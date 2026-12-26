// Today's clock, optional prayer schedule and controls for this browser's recommendations.
(function(root){
  'use strict';
  root.quranNow=function({picks,adaptive,getFeed,getTrack,dialog,dismiss,advance,icon,tr,lang}){
    const P=root.QuranPicks,T=root.QuranTimes,topics=root.QuranTopics;
    const $=id=>document.getElementById(id), t=a=>tr(...a), word=k=>t(topics.labels[k]);
    const names=k=>t(P.names[k]);
    const tag=tr('Adjust recommendations','调整推荐','خصّص المقترحات');
    const scheduleTitle=tr('Prayer times','礼拜时间','مواقيت الصلاة');
    const clockOnly=tr('Local time only','仅使用设备时间','وقت الجهاز فقط');
    const nearby=tr('My area','我的附近','موقعي التقريبي');
    const clockIcon='<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>';
    const tuneIcon='<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M3 7h4m5 0h9M3 17h10m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg>';
    const locality=cfg=>T.getCity(cfg?.cityId)?.[lang]||nearby;
    function period(c){
      if(!c.prayer)return t(P.periods[c.slot]);
      const title=names(c.prayer);
      return c.window==='before'?tr('Before '+title,title+'前','قبل '+title):
        tr('After '+title+' starts',title+'开始后','بعد دخول وقت '+title);
    }
    function strip(s){
      if(!s?.ok)return '';
      return '<span class="qp-five">'+s.prayers.map(p=>
        `<span class="${p.at===s.next.at?'qp-coming':''}">${names(p.id)}<bdi dir="ltr">${p.time}${p.date>s.date?'<sup>+1</sup>':''}</bdi></span>`).join('')+'</span>';
    }
    function remaining(s){
      const n=s.next.minutes, span=(n>=60?Math.floor(n/60)+tr('h ','小时',' س '):'')+
        (n%60?n%60+tr('m','分',' د'):'');
      return tr(names(s.next.id)+' in '+span,'距'+names(s.next.id)+' '+span,'باقي على '+names(s.next.id)+' '+span);
    }
    function summary(s){
      if(!s?.ok)return tr('No reliable times here. Try a different city or method.','暂时无法估算，请换个城市或计算方法。','تعذّر حساب المواقيت. جرّب مدينة أو طريقة مختلفة.');
      return s.date+' · '+T.methods.find(x=>x.id===s.method)[lang]+' · '+remaining(s);
    }
    const slot=$('qNow');
    slot.innerHTML=`<div class="qp-bar"><button id="qpClock"></button><button id="qpTune" title="${tag}" aria-label="${tag}">${tuneIcon}<span>${tr('Tune','调整推荐','تخصيص')}</span></button></div>
      <div id="qpSchedule"></div><button id="qpNext"></button><div id="qpStatus" role="status"></div>`;
    const cardTitle=r=>{
      const x=root.QuranCatalog.find(x=>x.id===r.id);
      return t(x.title)+(x.kind==='surah'?' · <bdi dir="ltr">'+r.id+':'+r.first+(r.first===r.last?'':'–'+r.last)+'</bdi>':'');
    };
    function reason(r,c){
      const a=picks.evaluate(r,c);
      const why=a.reason==='time'?period(c):a.reason==='focus'?tr('Your choice','此刻想听','اختيارك'):
        a.reason==='taste'?tr('Based on your listening','按收听偏好','بحسب تفضيلاتك'):tr('Discover','换个主题','اكتشف');
      const {shift,pace}=adaptive.status();
      const label=shift>0?tr('Try a challenge','试试进阶','جرّب تحديًا'):shift<0?
        tr('Consolidate','先巩固','للتثبيت'):pace<0?tr('Shorter clips','短句优先','مقاطع أقصر'):'';
      return [label||why,word(a.tag)].filter((v,i,arr)=>arr.indexOf(v)===i).join(' · ');
    }
    function paint(){
      const c=picks.context(),s=c.schedule;
      const clock=s?.ok?locality(picks.place):t(P.periods[c.slot]);
      const sub=s?.ok?remaining(s):s?tr('Check location','检查位置','تحقّق من الموقع'):tr('Set prayer times','设置礼拜时间','اضبط مواقيت الصلاة');
      $('qpClock').innerHTML=clockIcon+`<span><strong>${clock} <bdi dir="ltr">${c.clock}</bdi></strong><small>${sub}</small></span>${icon('down')}`;
      $('qpClock').title=scheduleTitle;
      $('qpSchedule').innerHTML=s?.ok?`<button id="qpView" aria-label="${scheduleTitle}">${strip(s)}</button>`:'';
      if($('qpView'))$('qpView').onclick=settings;
      const feed=getFeed(),track=getTrack(), r=feed.at(track.reel?1:0);
      const next=track.reel?tr('Next','接下来','التالي'):tr('Back to clips','回到短片','عودة للمقاطع');
      $('qpNext').innerHTML=`<img alt="" src="assets/quran/${r.scene}.jpg"><span><small>${next} · ${reason(r,c)}</small>
        <strong>${cardTitle(r)}</strong></span>${icon('play')}`;
      $('qpStatus').textContent=picks.temporary?tr('Changes saved for this tab only.','设置仅在本页生效。','تُحفظ التغييرات في علامة التبويب هذه فقط.'):'';
    }
    function settings(){
      const place=picks.place;
      const cities=[...T.cities].sort((a,b)=>a[lang].localeCompare(b[lang],lang));
      let gps=place?.until?place:null,request=0;
      const options=list=>list.map(x=>`<option value="${x.id}">${x[lang]}</option>`).join('');
      dialog(scheduleTitle,`<div class="qp-dialog">
        <p>${tr('Choose a city, or use your approximate location and device time zone for 24 hours. Times are calculated on this device.','可手选城市，或使用近似位置和设备时区，有效期 24 小时。礼拜时间在本机计算。','اختر مدينة أو استخدم موقعًا تقريبيًا ومنطقة جهازك الزمنية لمدة ٢٤ ساعة. تُحسب المواقيت على جهازك.')}</p>
        <label>${tr('Location','位置','الموقع')}<select id="qpCity"><option value="">${clockOnly}</option>
        <option value="area" hidden>${nearby}</option>${options(cities)}</select></label>
        <button id="qpLocate">${tr('Use my location','使用我的位置','استخدم موقعي')}</button>
        <div role="status" id="qpNotice"></div>
        <div id="qpOptions"><label>${tr('Calculation method','计算方法','طريقة الحساب')}
          <select id="qpMethod"><option value="auto">${tr('Regional default','按地区选择','حسب المنطقة')}</option>${options(T.methods)}</select></label>
        <label>${tr('Asr calculation','晡礼算法','حساب العصر')}<select id="qpSchool">
          <option value="standard">${tr('Standard','标准','الجمهور')}</option>
          <option value="hanafi">${tr('Hanafi','哈乃斐','حنفي')}</option></select></label></div>
        <div id="qpPreview"></div>
        <p>${tr('Estimates can differ from your mosque’s timetable. Check locally. Recommendations follow time windows, not prayer attendance.','时间为估算值，请以当地清真寺公布的时间为准。推荐按时段调整，不记录是否礼拜。','المواقيت تقريبية. راجع توقيت مسجدك المحلي. تراعي المقترحات الوقت ولا تسجّل أداء الصلاة.')}</p>
        <div class="qp-end"><button class="q-primary" id="qpApply">${tr('Apply','应用设置','تطبيق')}</button>
        ${place?'<button id="qpForget">'+tr('Remove location','移除位置','إزالة الموقع')+'</button>':''}</div></div>`);
      const city=$('qpCity'),method=$('qpMethod'),school=$('qpSchool'),locate=$('qpLocate'),notice=$('qpNotice');
      city.options[1].hidden=!gps;
      city.value=place?.cityId||(gps?'area':'');
      method.value=place?.method||'auto';school.value=place?.madhab||'standard';
      function draft(){
        if(!city.value)return null;
        return {...(city.value==='area'?gps:{cityId:city.value}),method:method.value,madhab:school.value};
      }
      function preview(){
        const cfg=draft();
        $('qpOptions').hidden=!cfg;
        let s;
        if(cfg)try{s=T.calculate(cfg);}catch{}
        $('qpApply').disabled=!!cfg&&!s?.ok;
        $('qpPreview').innerHTML=!cfg?'':strip(s)+'<small>'+summary(s)+'</small>';
      }
      function release(){
        request++;locate.disabled=false;notice.textContent='';preview();
      }
      city.onchange=method.onchange=school.onchange=release;
      locate.onclick=()=>{
        const nonce=++request;
        const valid=()=>nonce===request&&city.isConnected&&$('qSheet').open;
        const fail=()=>{
          if(!valid())return;
          release();
          notice.textContent=tr('Location unavailable. Choose a city or keep device time.','暂时无法定位。请手选城市，或保留设备时间。','تعذّر تحديد موقعك. اختر مدينة أو استخدم وقت الجهاز.');
        };
        if(!navigator.geolocation)return fail();
        locate.disabled=true;$('qpApply').disabled=true;
        notice.textContent=tr('Locating…','正在定位…','جارٍ تحديد الموقع…');
        try{navigator.geolocation.getCurrentPosition(p=>{
          if(!valid())return;
          gps={lat:Math.round(p.coords.latitude*10)/10,lon:Math.round(p.coords.longitude*10)/10,
            timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,until:Date.now()+86400000};
          city.options[1].hidden=false;city.value='area';method.value='auto';release();
          notice.textContent=tr('Approximate area · ','近似位置 · ','منطقة تقريبية · ')+gps.timeZone;
        },fail,{enableHighAccuracy:false,maximumAge:300000,timeout:10000});}catch{fail();}
      };
      function apply(cfg){
        if(!picks.setPlace(cfg)){release();return;}
        dismiss();paint();
      }
      $('qpApply').onclick=()=>apply(draft());
      if($('qpForget'))$('qpForget').onclick=()=>apply(null);
      preview();
    }
    function tune(){
      const track=getTrack(),r=track.reel,active=picks.focus;
      const more=tr('More like this','多看这类','المزيد مثل هذا');
      const less=tr('Less like this','少看这类','أقل من هذا');
      const opts=['',...P.focusOptions];
      dialog(tag,`<div class="qp-dialog">
        <h3>${tr('For this session','此刻想听','في هذه الجلسة')}</h3>
        <div class="qp-tags">${opts.map(k=>`<button data-topic="${k}" aria-pressed="${active===k}">${k?word(k):tr('Automatic','自动','تلقائي')}</button>`).join('')}</div>
        <p>${tr('The next clips will favor this topic until you leave.','本次浏览优先推送所选主题，离开页面后恢复自动。','ستظهر المقاطع الأقرب لهذا الموضوع أولًا حتى تغادر الصفحة.')}</p>
        <label class="qp-toggle"><input type="checkbox" id="qpLearn" ${picks.enabled?'checked':''}>${tr('Learn from my listening','根据收听偏好推荐','تعلّم من استماعي')}</label>
        <p>${tr('Listening, skips, saves and replays adjust suggestions in this browser. Turning this off clears your taste history. Your bookmarks stay.','听完、划走、收藏和复听会调整排序。偏好只保存在当前浏览器，关闭即清除偏好，收藏不变。','يؤثّر الاستماع والتخطي والحفظ والتكرار في ترتيب المقاطع على هذا المتصفح فقط. إيقاف الخيار يمسح التفضيلات ويحافظ على المحفوظات.')}</p>
        <div id="qpLearnBody">
        <label class="qp-toggle"><input type="checkbox" id="qpAdapt">${tr('Adjust difficulty as I practise','根据练习自动调整难度','اضبط الصعوبة حسب أدائي')}</label>
        <p id="qpDifficulty" role="status"></p>
        ${r?`<h3>${cardTitle(r)}</h3><p>${topics.tags[r.key].map(word).join(' · ')}</p><div class="qp-tags">
          <button data-vote="more">${more}</button><button data-vote="less">${less}</button></div>`:''}
        <p id="qpLikes"></p><button id="qpReset">${tr('Clear listening preferences','清除收听偏好','مسح تفضيلات الاستماع')}</button>
        </div><div class="qp-end"><button id="qpDone" class="q-primary">${tr('Done','完成','تم')}</button>
        <button id="qpGo">${tr('Play next','播放下一条','شغّل التالي')}</button></div></div>`);
      function update(){
        $('qpLearnBody').hidden=!picks.enabled;
        const {auto,shift,pace}=adaptive.status();
        $('qpAdapt').checked=auto;
        $('qpDifficulty').textContent=!auto?
          tr('Using your chosen level.','按你选择的水平推荐。','نعتمد المستوى الذي اخترته.') :
          (shift>0?tr('Ready for a challenge. ','最近几句练得顺，试试更长的段落。','حان وقت تحدٍّ جديد. '):
          shift<0?tr('Let’s consolidate. ','最近几句有点难，先用短句巩固。','لنراجع بجمل أقصر. '):
          pace<0?tr('Shorter clips first. ','近期优先短句。','مقاطع أقصر أولًا. '):
          tr('At your chosen level. ','目前按所选水平推荐。','بمستواك المختار. '))+
          tr('Viewing shapes clip length. Listening answers, self-ratings and clear AI read-along results adjust difficulty. Your hints stay as set.',
          '观看进度影响长短。听辨答题、跟读自评和有把握的 AI 跟读结果会影响难度。保留你选的注音和译文。',
          'مدة المشاهدة تحدّد طول المقطع، وإجابات الاستماع وتقييمك للقراءة ونتائج الترديد الواضحة بالذكاء الاصطناعي تحدّد الصعوبة. تبقى التلميحات كما اخترتها.');
        for(const b of document.querySelectorAll('[data-topic]'))b.setAttribute('aria-pressed',b.dataset.topic===picks.focus);
        for(const b of document.querySelectorAll('[data-vote]'))b.setAttribute('aria-pressed',picks.vote(r)===(b.dataset.vote==='more'?1:-1));
        const top=picks.favorites().map(word);
        $('qpLikes').textContent=top.length?tr('Your frequent themes · ','近期偏好 · ','مواضيعك المتكررة · ')+top.join(' · '):'';
        paint();
      }
      for(const b of document.querySelectorAll('[data-topic]'))b.onclick=()=>{picks.setFocus(b.dataset.topic);update();};
      for(const b of document.querySelectorAll('[data-vote]'))b.onclick=()=>{picks.note(r,b.dataset.vote);update();};
      $('qpAdapt').onchange=e=>{adaptive.toggle(e.target.checked);update();};
      $('qpLearn').onchange=e=>{picks.setEnabled(e.target.checked);adaptive.clear();update();};
      $('qpReset').onclick=()=>{picks.clear();adaptive.clear();update();$('qpLikes').textContent=tr('Preferences cleared.','已清除收听偏好。','مُسحت التفضيلات.');};
      $('qpDone').onclick=dismiss;
      $('qpGo').onclick=()=>{dismiss();advance();};
      update();
    }
    $('qpClock').onclick=settings;
    $('qpTune').onclick=tune;
    $('qpNext').onclick=advance;
    return {paint,settings,tune};
  };
})(window);
