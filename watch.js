// The video and subtitles are native. Add shareable lesson timestamps and
// highlight the matching row without moving keyboard focus during playback.
(() => {
  'use strict';
  const player = document.querySelector('.watch-player video');
  if (!player) return;
  const rows = [...document.querySelectorAll('.watch-cues a[data-seek]')];
  const language = document.querySelector('.watch-language');
  // Match the guide pages' local events. No persistence or network requests.
  const signal = action => document.dispatchEvent(new CustomEvent('tiktalk:watch', {detail:{
    action, clip:player.closest('[data-clip]').dataset.clip, lang:document.documentElement.lang
  }}));
  player.addEventListener('playing', () => signal('video_started'), {once:true});
  player.addEventListener('ended', () => signal('video_ended'), {once:true});
  document.querySelector('[data-practice]').addEventListener('click', () => signal('practice_clicked'), {once:true});
  const requested = new URL(location.href).searchParams.get('t');
  // The final cue ends at the movie duration. Validate deep links even when
  // the native player postpones metadata until the first user interaction.
  const end = Number(rows.at(-1)?.dataset.end);
  let pending = /^\d+(?:\.\d+)?$/.test(requested) && Number(requested) < end
    ? Number(requested) : null;
  let active = null;
  function highlight() {
    const time = player.currentTime;
    const row = rows.find(a => time >= Number(a.dataset.seek) && time < Number(a.dataset.end));
    if (row === active) return;
    active?.removeAttribute('aria-current');
    row?.setAttribute('aria-current','time');
    active = row;
  }
  function seek() {
    if (pending === null) return;
    if (language) language.search = '?t=' + pending;
    if (!player.readyState || !Number.isFinite(player.duration) || player.duration <= 0) return;
    if (pending < player.duration) {
      try {
        player.currentTime = pending;
      } catch (error) {
        if (error.name === 'InvalidStateError') return;
        throw error;
      }
      // Some players silently ignore the first seek while buffering.
      if (Math.abs(player.currentTime - pending) > 0.05 && !player.seeking) return;
    }
    pending = null;
    highlight();
  }
  for (const event of ['loadedmetadata','durationchange','loadeddata','canplay','play']) {
    player.addEventListener(event, seek);
  }
  player.addEventListener('timeupdate', highlight);
  player.addEventListener('seeked', highlight);
  seek();

  for (const link of document.querySelectorAll('a[data-seek]')) {
    link.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      pending = Number(link.dataset.seek);
      seek();
      // Some mobile players load metadata only when play() is called.
      player.play().catch(() => { player.focus(); });
      const box = player.getBoundingClientRect();
      if (box.bottom < box.height / 2 || box.top >= innerHeight) player.scrollIntoView({block:'center'});
      const url = new URL(location.href);
      url.searchParams.set('t', link.dataset.seek);
      history.replaceState(history.state, '', url);
    });
  }
})();
