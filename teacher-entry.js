// Explicit links to an existing recording always win over the default feed.
(function(root){
  'use strict';
  function preview({course,level,teach}){
    if(level!=='starter'||teach!=='zh'||!['arabic','quran'].includes(course))return;
    const v=root.TeacherPlan?.create(course).current();
    if(v)return {teacher:true,id:v.id,focus:v.focus,name:'中文带练 · '+v.focus,cover:'arabic/shorts/'+v.source+'.jpg',
      seconds:Math.round(v.duration),line:v.clip.latin,meaning:v.focus+' · '+v.scene};
  }
  function open(course,autoplay=false){
    if(!root.TeacherPlan||!root.TeacherPlayer?.open({plan:root.TeacherPlan.create(course),autoplay}))return false;
    try{localStorage.setItem('tiktalk.lastPath',course);}catch{}
    return true;
  }
  function eligible(profile){
    if(!preview(profile))return false;
    try{
      const p=JSON.parse(localStorage.getItem('tiktalk.learner.v1'));
      return p?.course===profile.course||!!p?.[profile.course]?.level||!!localStorage.getItem('tiktalk.teacher.v1');
    }catch{return false;}
  }
  function resume(course){
    const q=new URLSearchParams(location.search);
    if(root.TikWelcome?.pending||location.hash||
      ['lesson','clip','reel','verse','place','play','practice','short','cc','teach','focus','topic','saved','start'].some(k=>q.has(k)))return false;
    if(q.has('mode'))return q.get('mode')==='teacher'&&open(course);
    return eligible(root.TikLearner.read(course))&&open(course);
  }
  root.TeacherEntry={preview,eligible,resume,open};
})(window);
