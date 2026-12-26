// Local calculation only. This module never requests, stores or transmits a location.
// Load assets/vendor/adhan.js (adhan@4.4.6 UMD, MIT, Batoul Apps) first.
// https://github.com/batoulapps/adhan-js/blob/b6e04cd9da28fffc66773404a0a2e9c739370baf/METHODS.md
(function(root) {
  'use strict';
  const methods = [
    ['MuslimWorldLeague','Muslim World League','伊斯兰世界联盟','رابطة العالم الإسلامي'],
    ['UmmAlQura','Umm al-Qura · Makkah','麦加乌姆古拉大学','جامعة أم القرى بمكة'],
    ['Egyptian','Egyptian Survey Authority','埃及测绘局','الهيئة المصرية العامة للمساحة'],
    ['Karachi','University of Islamic Sciences · Karachi','卡拉奇伊斯兰科学大学','جامعة العلوم الإسلامية بكراتشي'],
    ['Singapore','Singapore','新加坡','سنغافورة'],
    ['Dubai','Dubai · UAE','阿联酋迪拜','دبي، الإمارات'],
    ['Kuwait','Kuwait','科威特','الكويت'],
    ['Qatar','Qatar','卡塔尔','قطر'],
    ['Turkey','Turkey · Diyanet estimate','土耳其宗教事务局估算','تقريب لطريقة ديانت التركية'],
    ['Tehran','University of Tehran','德黑兰大学','جامعة طهران'],
    ['MoonsightingCommittee','Moonsighting Committee','观月委员会','لجنة تحرّي الهلال'],
    ['NorthAmerica','North America · ISNA','北美伊斯兰协会','الجمعية الإسلامية لأمريكا الشمالية']
  ].map(([id,en,zh,ar])=>({id,en,zh,ar}));

  // Approximate city centres. The presets are starting points, not mosque timetables.
  const cities = [
    ['makkah','Makkah','麦加','مكة المكرمة',21.4225,39.8262,'Asia/Riyadh','UmmAlQura'],
    ['madinah','Madinah','麦地那','المدينة المنورة',24.4686,39.6142,'Asia/Riyadh','UmmAlQura'],
    ['riyadh','Riyadh','利雅得','الرياض',24.7136,46.6753,'Asia/Riyadh','UmmAlQura'],
    ['jeddah','Jeddah','吉达','جدة',21.5433,39.1728,'Asia/Riyadh','UmmAlQura'],
    ['dubai','Dubai','迪拜','دبي',25.2048,55.2708,'Asia/Dubai','Dubai'],
    ['abu-dhabi','Abu Dhabi','阿布扎比','أبوظبي',24.4539,54.3773,'Asia/Dubai','Dubai'],
    ['doha','Doha','多哈','الدوحة',25.2854,51.531,'Asia/Qatar','Qatar'],
    ['kuwait','Kuwait City','科威特城','مدينة الكويت',29.3759,47.9774,'Asia/Kuwait','Kuwait'],
    ['muscat','Muscat','马斯喀特','مسقط',23.588,58.3829,'Asia/Muscat'],
    ['amman','Amman','安曼','عمّان',31.9539,35.9106,'Asia/Amman'],
    ['jerusalem','Jerusalem','耶路撒冷','القدس',31.7683,35.2137,'Asia/Jerusalem'],
    ['baghdad','Baghdad','巴格达','بغداد',33.3152,44.3661,'Asia/Baghdad'],
    ['tehran','Tehran','德黑兰','طهران',35.6892,51.389,'Asia/Tehran','Tehran'],
    ['istanbul','Istanbul','伊斯坦布尔','إسطنبول',41.0082,28.9784,'Europe/Istanbul','Turkey'],
    ['ankara','Ankara','安卡拉','أنقرة',39.9334,32.8597,'Europe/Istanbul','Turkey'],
    ['cairo','Cairo','开罗','القاهرة',30.0444,31.2357,'Africa/Cairo','Egyptian'],
    ['alexandria','Alexandria','亚历山大','الإسكندرية',31.2001,29.9187,'Africa/Cairo','Egyptian'],
    ['casablanca','Casablanca','卡萨布兰卡','الدار البيضاء',33.5731,-7.5898,'Africa/Casablanca'],
    ['algiers','Algiers','阿尔及尔','الجزائر العاصمة',36.7538,3.0588,'Africa/Algiers'],
    ['tunis','Tunis','突尼斯市','تونس',36.8065,10.1815,'Africa/Tunis'],
    ['lagos','Lagos','拉各斯','لاغوس',6.5244,3.3792,'Africa/Lagos'],
    ['nairobi','Nairobi','内罗毕','نيروبي',-1.2921,36.8219,'Africa/Nairobi'],
    ['cape-town','Cape Town','开普敦','كيب تاون',-33.9249,18.4241,'Africa/Johannesburg'],
    ['karachi','Karachi','卡拉奇','كراتشي',24.8607,67.0011,'Asia/Karachi','Karachi'],
    ['islamabad','Islamabad','伊斯兰堡','إسلام آباد',33.6844,73.0479,'Asia/Karachi','Karachi'],
    ['lahore','Lahore','拉合尔','لاهور',31.5204,74.3587,'Asia/Karachi','Karachi'],
    ['delhi','Delhi','德里','دلهي',28.6139,77.209,'Asia/Kolkata','Karachi'],
    ['mumbai','Mumbai','孟买','مومباي',19.076,72.8777,'Asia/Kolkata','Karachi'],
    ['dhaka','Dhaka','达卡','دكا',23.8103,90.4125,'Asia/Dhaka','Karachi'],
    ['jakarta','Jakarta','雅加达','جاكرتا',-6.2088,106.8456,'Asia/Jakarta','Singapore'],
    ['surabaya','Surabaya','泗水','سورابايا',-7.2575,112.7521,'Asia/Jakarta','Singapore'],
    ['kuala-lumpur','Kuala Lumpur','吉隆坡','كوالالمبور',3.139,101.6869,'Asia/Kuala_Lumpur','Singapore'],
    ['singapore','Singapore','新加坡','سنغافورة',1.29,103.85,'Asia/Singapore','Singapore'],
    ['beijing','Beijing','北京','بكين',39.9042,116.4074,'Asia/Shanghai'],
    ['shanghai','Shanghai','上海','شنغهاي',31.2304,121.4737,'Asia/Shanghai'],
    ['guangzhou','Guangzhou','广州','غوانزو',23.1291,113.2644,'Asia/Shanghai'],
    ['hong-kong','Hong Kong','香港','هونغ كونغ',22.3193,114.1694,'Asia/Hong_Kong'],
    ['urumqi','Ürümqi · China Standard Time','乌鲁木齐（北京时间）','أورومتشي بتوقيت بكين',43.8256,87.6168,'Asia/Shanghai'],
    ['tokyo','Tokyo','东京','طوكيو',35.6762,139.6503,'Asia/Tokyo'],
    ['sydney','Sydney','悉尼','سيدني',-33.8688,151.2093,'Australia/Sydney'],
    ['london','London','伦敦','لندن',51.5074,-0.1278,'Europe/London','MoonsightingCommittee'],
    ['paris','Paris','巴黎','باريس',48.8566,2.3522,'Europe/Paris'],
    ['berlin','Berlin','柏林','برلين',52.52,13.405,'Europe/Berlin'],
    ['new-york','New York','纽约','نيويورك',40.7128,-74.006,'America/New_York','MoonsightingCommittee'],
    ['chicago','Chicago','芝加哥','شيكاغو',41.8781,-87.6298,'America/Chicago','MoonsightingCommittee'],
    ['los-angeles','Los Angeles','洛杉矶','لوس أنجلوس',34.0522,-118.2437,'America/Los_Angeles','MoonsightingCommittee'],
    ['toronto','Toronto','多伦多','تورونتو',43.6532,-79.3832,'America/Toronto','MoonsightingCommittee']
  ].map(([id,en,zh,ar,lat,lon,timeZone,method='MuslimWorldLeague'])=>
    ({id,en,zh,ar,lat,lon,timeZone,method}));

  const getCity = id=>cities.find(city=>city.id===id);
  const regional = new Map(cities.map(c=>[c.timeZone,c.method]));
  regional.set('Asia/Calcutta','Karachi');
  for(const zone of ['Asia/Makassar','Asia/Jayapura','Asia/Pontianak','Asia/Kuching']){
    regional.set(zone,'Singapore');
  }
  const prayerIds = ['fajr','dhuhr','asr','maghrib','isha'];
  const DAY = 86400000, MINUTE = 60000;
  const unavailable = reason=>({ok:false,reason,prayers:[],current:null,next:null});

  // Keep wall-clock dates separate from instants. Offsets can change between prayers.
  function clock(timeZone) {
    const fmt = new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn',{
      timeZone,year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'
    });
    return at=>{
      const p={};
      for(const {type,value} of fmt.formatToParts(at)) if(type!=='literal') p[type]=value;
      return {year:+p.year,month:+p.month,day:+p.day,hour:+p.hour,minute:+p.minute,
        date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};
    };
  }

  // Adhan 4 takes the host-local year/month/day as input, returning UTC instants.
  // Represent a target civil day as UTC noon to shift calendar dates safely across DST.
  const civilDay = p=>Date.UTC(p.year,p.month-1,p.day,12);
  function daySchedule(A, day, local, coords, method, madhab) {
    const params=A.CalculationMethod[method]();
    params.madhab=madhab==='hanafi'?A.Madhab.Hanafi:A.Madhab.Shafi;
    params.polarCircleResolution=A.PolarCircleResolution.Unresolved;
    params.highLatitudeRule=A.HighLatitudeRule.recommended(coords);
    if(method==='UmmAlQura'){
      // Islamic dates begin at sunset. Use the next civil day's Umm al-Qura month
      // to estimate the additional 30 minutes for Isha on Ramadan nights.
      const month=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{timeZone:'UTC',month:'numeric'});
      if(month.resolvedOptions().calendar==='islamic-umalqura' && +month.format(day+DAY)===9)
        params.adjustments.isha=30;
    }
    function getTimes(civil) {
      const d=new Date(civil);
      const date=new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12);
      return new A.PrayerTimes(coords,date,params);
    }
    let times=getTimes(day);
    if(!Number.isFinite(+times.dhuhr)) return null;
    // Across the date line a longitude-derived solar date can differ by one day.
    const shift=day-civilDay(local(times.dhuhr));
    if(shift) times=getTimes(day+shift);
    if(!Number.isFinite(+times.dhuhr) || civilDay(local(times.dhuhr))!==day ||
       !(times.fajr<times.sunrise && times.sunrise<times.dhuhr && times.asr<times.sunset)) return null;
    if(!prayerIds.every(id=>Number.isFinite(+times[id]))) return null;
    return prayerIds.map(id=>{
      const at=+times[id], {date,time}=local(at);
      return {id,at,date,time};
    });
  }

  function calculate(options={}) {
    const A=root.adhan || globalThis.adhan;
    if(!A) return unavailable('library');
    if(!options || typeof options!=='object') return unavailable('location');
    const {cityId,madhab='standard',now=Date.now()}=options;
    const city=getCity(cityId);
    if(cityId && !city) return unavailable('city');
    const {lat,lon,timeZone}=city || options;
    if(!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180)
      return unavailable('location');
    if(typeof timeZone!=='string' || !timeZone.trim()) return unavailable('timezone');
    const method=(!options.method || options.method==='auto')
      ? regional.get(timeZone) || 'MuslimWorldLeague' : options.method;
    if(!methods.some(m=>m.id===method)) return unavailable('method');
    if(madhab!=='standard' && madhab!=='hanafi') return unavailable('madhab');
    let at;
    try { at=typeof now==='number'?+new Date(now):Date.prototype.getTime.call(now); }
    catch { return unavailable('date'); }
    if(!Number.isFinite(at)) return unavailable('date');
    let local;
    try { local=clock(timeZone); } catch { return unavailable('timezone'); }

    const here=local(at), day=civilDay(here);
    const coordinates=new A.Coordinates(lat,lon);
    const schedule=d=>daySchedule(A,d,local,coordinates,method,madhab);
    const prayers=schedule(day);
    if(!prayers) return unavailable('unavailable');
    // Isha occasionally falls after midnight. Use actual starts from adjacent
    // schedules, never a fixed 24-hour offset or sunrise as a sixth prayer.
    const previous=schedule(day-DAY), following=schedule(day+DAY);
    if(!previous || !following) return unavailable('unavailable');
    const timeline=previous.concat(prayers,following);
    if(timeline.some((p,i)=>i && p.at<=timeline[i-1].at)) return unavailable('unavailable');
    const index=timeline.findIndex(p=>p.at>at);
    if(index<1) return unavailable('unavailable');
    const last=timeline[index-1], upcoming=timeline[index];
    // "current" denotes the most recent start, not an assertion about validity.
    return {ok:true,reason:null,...here,timeZone,method,madhab,prayers,
      current:{...last,minutes:Math.floor((at-last.at)/MINUTE)},
      next:{...upcoming,minutes:Math.ceil((upcoming.at-at)/MINUTE)}};
  }

  root.QuranTimes={cities,methods,getCity,calculate};
})(typeof window==='undefined'?globalThis:window);
