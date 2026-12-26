// Browse by camera, keeping the same shareable verse, audio and playback controls.
(function(root){
  'use strict';
  root.openSightBrowser=function({dialog,select,svg}){
    const {tr,icon}=root.tiktalk;
    const shots=root.QuranSights, entries=Object.entries(shots);
    const places={makkah:tr('Makkah','麦加','مكة'),madinah:tr('Madinah','麦地那','المدينة'),
      hajj:tr('Pilgrimage','朝觐与副朝','الحج والعمرة')};
    const gallery=tr('On location','圣地实拍','مشاهد من الحرمين');
    const location=tr('Browse scenes','看实拍','تصفّح المشاهد');
    const notice=tr('Footage trimmed, cropped, color adjusted and muted. Recitations are separate recordings.',
      '实拍经节选、竖屏裁切、调色和静音处理。诵读使用独立录音。','قُصّت المشاهد وعُدّلت ألوانها وكُتم صوتها. التلاوات من تسجيلات مستقلة.');
    const pin=svg('<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>');
    const byId=new Map(root.QuranCatalog.map(x=>[x.id,x]));
    const clips=new Map();
    for(const r of root.QuranReels){
      if(!shots[r.scene])continue;
      const prev=clips.get(r.scene);
      if(!prev || (r.featured&&!prev.featured))clips.set(r.scene,r);
    }
    // Use the same editorial choices in the gallery and in the feed.
    for(const [id,s] of entries){
      if(s.reel)clips.set(id,root.QuranFeed.byKey.get(s.reel));
    }
    const label=document.getElementById('qLocation');
    const credits=document.getElementById('qFilms');
    credits.textContent=gallery+' · '+entries.length;
    let current;
    function sync(scene){
      current=scene;
      const p=shots[scene]?.place;
      const name=p==='hajj'?tr('Pilgrims','巡礼','الحجاج'):places[p]||location;
      label.innerHTML=(p?pin:svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 9 5 3-5 3Z"/>'))+'<span>'+name+'</span>';
      label.title=gallery;
      label.setAttribute('aria-label',name+' · '+gallery);
      document.getElementById('qPlayer').classList.toggle('on-location',!!p);
    }
    function open(initial){
      const place=Object.hasOwn(places,initial)?initial:shots[current]?.place||'makkah';
      dialog(gallery,`<div class="q-tabs q-places">${Object.entries(places).map(([key,value])=>
        `<button data-place="${key}">${value} <bdi>${entries.filter(([,s])=>s.place===key).length}</bdi></button>`).join('')}</div>
        <p class="q-film-note">${notice}</p><div id="qFilmsList"></div>`);
      const list=document.getElementById('qFilmsList');
      const buttons=document.querySelectorAll('#qSheet [data-place]');
      function link(url,name){
        const el=document.createElement('a');
        el.href=url;el.textContent=name;el.target='_blank';el.rel='noreferrer';
        return el;
      }
      function show(key){
        for(const btn of buttons)btn.setAttribute('aria-pressed',btn.dataset.place===key);
        list.replaceChildren();
        // Show each angle once before displaying more examples of that angle.
        const counts=new Map(), ranks=new Map();
        const rows=entries.filter(([,s])=>s.place===key);
        rows.sort(([a],[b])=>Number(b===current)-Number(a===current));
        for(const [id,s] of rows){
          const rank=counts.get(s.group)||0;
          counts.set(s.group,rank+1);
          ranks.set(id,id===current?-1:rank);
        }
        rows.sort(([a],[b])=>ranks.get(a)-ranks.get(b));
        for(const [id,s] of rows){
          const r=clips.get(id), x=byId.get(r.id);
          const card=document.createElement('div'), btn=document.createElement('button');
          const ref=x.kind==='surah'?`<bdi dir="ltr">${r.id}:${r.first}${r.last!==r.first?'–'+r.last:''}</bdi>`:tr('Dua','祈求','دعاء');
          btn.dataset.shot=id;
          btn.setAttribute('aria-current',id===current);
          btn.innerHTML=`<img loading="lazy" src="assets/quran/${id}.jpg" alt=""><span>${icon('play')}${ref}</span><strong></strong>`;
          btn.querySelector('strong').textContent=tr(...x.title);
          btn.onclick=()=>select(r);
          const credit=document.createElement('small');
          credit.dir='ltr';
          credit.append(link(s.page,s.title&&!s.title.includes(s.author)?s.title+' · '+s.author:s.title||s.author),' · ',link(s.licenseUrl,s.license));
          card.append(btn,credit);list.append(card);
        }
      }
      for(const b of buttons)b.onclick=()=>show(b.dataset.place);
      show(place);
    }
    label.onclick=credits.onclick=()=>open();
    return {sync,open};
  };
})(window);
