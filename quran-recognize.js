// Whole-cue listening for passages without a word exercise. No review card is created.
(function(root){
  'use strict';
  // Compare unvocalized text only for deduplication. Display the original cue verbatim.
  const key=c=>c.ar.normalize('NFD').replace(/[\p{M}\p{P}\sـ]/gu,'');
  function alternative(track,target){
    const source=root.QuranCatalog.find(x=>x.id===track.id);
    const text=key(target);
    const different=c=>c.n>0&&key(c)!==text;
    if(track.kind==='surah'){
      // A reel may be just one verse. Look on both sides in the full chapter.
      const i=source.cues.findIndex(c=>c.n===target.n);
      for(let d=1;d<source.cues.length;d++){
        const neighbors=[source.cues[i-d],source.cues[i+d]].filter(c=>c&&different(c));
        if(neighbors.length)return neighbors[Math.floor(Math.random()*neighbors.length)];
      }
    }
    const others=root.QuranCatalog.filter(x=>x.kind===track.kind&&x!==source)
      .flatMap(x=>x.cues).filter(different);
    return others[Math.floor(Math.random()*others.length)];
  }

  root.quranRecognize=function({body,track,current,dialog,excerpt,tr,icon,stopAux,reading,heardAnswer}){
    const target=track.cues.find(c=>c.n===current?.n)||track.cues[0];
    const title=tr('Listen and choose','听音选句','استمع واختر');
    const prompt=tr('Which text matches the recording?','听到的是哪一段原文？','أي نص يطابق التسجيل؟');
    const again=tr('Listen again','再听一遍','استمع مرة أخرى');
    body.innerHTML=`<p class="q-note">${tr('Listen to this passage, then choose the matching Arabic text.',
      '听当前这段诵读，从两段阿语原文中选出你听到的那一段。','استمع إلى هذا المقطع ثم اختر النص العربي المطابق.')}</p>
      <div class="q-actions"><button id="qRecognize" class="q-primary">${icon('audio')}${title}</button></div>`;
    body.querySelector('#qRecognize').onclick=()=>{
      const foil=alternative(track,target);
      if(!foil)return;
      const source=c=>root.QuranCatalog.find(x=>x.cues.includes(c))?.id||track.id;
      const options=Math.random()<.5?[target,foil]:[foil,target];
      dialog(title,`<div class="q-task"><p id="qPrompt" class="q-note">${prompt}</p>
        <div id="qAudioWarning" role="alert"></div>
        <button id="qReplay" class="q-sample" aria-label="${again}">${icon('play')}</button>
        <div id="qResult" class="q-feedback" role="status"></div>
        <div id="qAnswers" class="q-answers" style="flex-direction:column"></div></div>`);
      const $=id=>document.getElementById(id);
      const answers=$('qAnswers'), replay=$('qReplay');
      options.forEach((cue,i)=>{
        const button=document.createElement('button');
        button.dataset.answer=i;
        button.disabled=true;
        const line=document.createElement('span');
        line.className='q-ar';line.lang='ar';line.dir='rtl';
        line.textContent=cue.ar;
        button.append(line);
        button.insertAdjacentHTML('beforeend',reading.text(source(cue),cue));
        button.onclick=()=>{
          stopAux();
          heardAnswer(track.id+':'+target.n,cue===target);
          $('qPrompt').hidden=true;
          $('qResult').textContent=cue===target
            ?tr('Correct. You heard this passage.','选对了。你听到的是这一段。','إجابة صحيحة. هذا ما سمعت.')
            :tr('You heard the passage below. Listen again.','原音对应下面这段，可以再听一遍。','هذا هو النص المطابق. استمع مرة أخرى.');
          const original=answers.querySelector('[data-answer="'+options.indexOf(target)+'"] .q-ar');
          answers.replaceChildren(original);
          answers.insertAdjacentHTML('beforeend',reading.text(track.id,target));
          replay.focus();
        };
        answers.append(button);
      });
      replay.onclick=()=>excerpt([track.id,target.n],replay,()=>{
        for(const button of answers.querySelectorAll('button'))button.disabled=false;
      });
      replay.onclick();
    };
  };
})(window);
