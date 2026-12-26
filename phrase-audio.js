// Play only the original caption interval. No media is loaded until a tap.
(() => {
  const buttons = document.querySelectorAll('[data-pronounce]');
  if (!buttons.length) return;
  const ar = document.documentElement.lang === 'ar';
  let active;
  function stop() {
    if (!active) return;
    const {audio,button} = active;
    active = null;
    button.setAttribute('aria-pressed','false');
    audio.pause();
    audio.removeAttribute('src');
  }
  document.addEventListener('play',event=>{
    if (event.target.matches?.('video,audio')) stop();
  },true);
  window.addEventListener('pagehide',stop);
  for (const button of buttons) button.hidden = false;
  document.addEventListener('click',event=>{
    const button = event.target.closest?.('[data-pronounce]');
    if (!button) return;
    const replay = active?.button === button;
    stop();
    if (replay) return;
    for (const media of document.querySelectorAll('audio,video')) if (!media.paused) media.pause();
    const note = button.parentElement.querySelector('[data-sound-error]');
    note?.remove();
    const start = Number(button.dataset.start), end = Number(button.dataset.end);
    const audio = new Audio();
    active = {audio,button};
    const current = () => active?.audio === audio;
    const signal = action => button.dispatchEvent(new CustomEvent('tiktalk:sound',{bubbles:true,detail:{action}}));
    audio.addEventListener('playing',()=>{if (current()) signal('playing');},{once:true});
    const error = () => {
      if (!current()) return;
      signal('failed');
      stop();
      const warning = document.createElement('small');
      warning.dataset.soundError='';
      warning.setAttribute('role','status');
      warning.textContent = ar ? 'تعذّر تشغيل الصوت. افتح الفيديو للاستماع.' :
        'Audio unavailable. Open the video to listen.';
      button.after(warning);
    };
    audio.addEventListener('error',error);
    audio.addEventListener('loadedmetadata',()=>{
      if (current() && Math.abs(audio.currentTime-start) > 0.04) audio.currentTime = start;
    },{once:true});
    audio.addEventListener('timeupdate',()=>{
      if (current() && audio.currentTime >= end) stop();
    });
    for (const event of ['ended','pause']) {
      audio.addEventListener(event,()=>{if (current()) stop();});
    }
    button.setAttribute('aria-pressed','true');
    audio.src='/assets/chinese/'+button.dataset.pronounce+'.mp4#t='+start+','+end;
    audio.play().catch(error);
  });
})();
