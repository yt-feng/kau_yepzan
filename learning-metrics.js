// Count one occurrence per document. No cookies, storage, visit IDs or free-form fields.
(() => {
  'use strict';
  if (location.origin !== 'https://tiktalk.ac' || window.top !== window ||
      typeof window.fetch !== 'function' || navigator.globalPrivacyControl ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  const route = /^\/(en|ar)\/(dictionary|translate|mandarin|watch)\/(?:([a-z0-9-]+)\/)?$/.exec(location.pathname);
  if (!route) return;
  const [,lang,hub,slug] = route;
  const page = hub === 'dictionary' ? (slug ? 'term' : hub) : hub === 'translate' ?
    (!slug && hub) : slug && (hub === 'watch' ? 'video' : 'guide');
  if (!page) return;
  const params = new URLSearchParams(location.search);
  const qa = Number(params.get('tt_qa') === '1');
  if (!qa && navigator.webdriver) return;

  function channel() {
    if (['gclid','msclkid','utm_medium','utm_campaign','utm_source'].some(k=>params.has(k))) return 'campaign';
    if (!document.referrer) return 'unknown';
    let host;
    try { host = new URL(document.referrer).hostname; } catch { return 'unknown'; }
    if (host === 'tiktalk.ac' || host === 'www.tiktalk.ac') return 'internal';
    if (['chatgpt.com','chat.openai.com','perplexity.ai','www.perplexity.ai','claude.ai','gemini.google.com',
      'copilot.microsoft.com','chat.deepseek.com','grok.com'].includes(host)) return 'ai';
    if (/^(?:www\.)?(?:google\.(?:com|com\.sa|ae|com\.eg|co\.uk|ca|com\.au|co\.in|com\.hk|de|fr)|bing\.com|duckduckgo\.com|baidu\.com|yandex\.(?:com|ru)|search\.yahoo\.com|search\.brave\.com)$/.test(host)) return 'search';
    return 'other';
  }
  const source = channel();
  const seen = new Set();
  const pending = [];
  function flush() {
    if (!pending.length) return;
    const events = pending.splice(0,12);
    try {
      fetch('/_growth/events',{method:'POST',mode:'same-origin',credentials:'omit',
        redirect:'error',referrerPolicy:'strict-origin',keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({qa,lang,page,source,events})}).catch(()=>{});
    } catch { /* A blocked measurement must never interrupt an exercise. */ }
    if (pending.length) queueMicrotask(flush);
  }
  function record(event) {
    if (seen.has(event) || !seen.has('view') && event !== 'view') return;
    seen.add(event);
    if (!pending.length) queueMicrotask(flush);
    pending.push(event);
  }
  function visible() {
    if (document.visibilityState !== 'visible' || document.prerendering) return;
    record('view');
    if (document.querySelector('.guide-quiz,.phrase-check:not([hidden])')) record('shown');
  }
  visible();
  document.addEventListener('visibilitychange',visible);
  document.addEventListener('prerenderingchange',visible);

  const inResults = target => seen.has('result') && target.closest?.('#results');
  const pairPlayed = new Set();
  function sound(target) {
    if (page === 'term' && target.closest?.('[data-pair]')) {
      pairPlayed.add(target);
      if (pairPlayed.size === 2) record('both_clips');
    }
    record('audio');
    if (inResults(target)) record('result_audio');
  }
  document.addEventListener('playing',e=>{ if (e.target.matches?.('audio')) sound(e.target); },true);
  document.addEventListener('error',e=>{ if (e.target.matches?.('audio,video')) record('sound_error'); },true);
  document.addEventListener('tiktalk:sound',e=>{
    if (e.detail?.action === 'playing') sound(e.target);
    if (e.detail?.action === 'failed') record('sound_error');
  });
  document.addEventListener('tiktalk:tool',e=>{
    if (['word_found','phrase_translated'].includes(e.detail?.action)) record('result');
  });
  document.addEventListener('tiktalk:attempt',e=>{
    if (['start','miss','unavailable'].includes(e.detail?.action)) record(e.detail.action);
  });
  // Only the first attempted exercise is eligible to contribute a correction.
  let first;
  document.addEventListener('tiktalk:check',e=>{
    const action = e.detail?.action;
    if (action === 'shown') return record('shown');
    if (!first && (action === 'first_right' || action === 'first_wrong')) {
      first = e.target;
      record(action);
      if (inResults(first)) record('result_check');
    } else if (action === 'corrected' && first === e.target && seen.has('first_wrong')) record('corrected');
  });
  document.addEventListener('tiktalk:guide',e=>{
    const {action,correct,revealed} = e.detail || {};
    if (action === 'question_answered') record(revealed ? 'assisted' : correct ? 'first_right' : 'first_wrong');
    if (action === 'question_solved' && !revealed && seen.has('first_wrong')) record('corrected');
    if (action === 'practice_clicked') record('practice');
  });
  document.addEventListener('toggle',e=>{
    if (e.target.open && e.target.matches?.('.phrase-item details,.guide-quiz details') &&
        !seen.has('first_right') && !seen.has('corrected')) record('reveal');
  },true);
  document.addEventListener('tiktalk:watch',e=>{
    const action = e.detail?.action;
    if (action === 'video_started') record('video');
    if (action === 'video_ended' && seen.has('video')) record('ended');
    if (action === 'practice_clicked') record('practice');
  });
  document.addEventListener('click',e=>{
    const link = e.target.closest?.('a[href]');
    if (!link || link.origin !== location.origin || e.defaultPrevented) return;
    if (['greeting','wellbeing','thanks'].includes(link.dataset.topic)) record('topic_'+link.dataset.topic);
    const target = link.pathname;
    if (/^\/(?:en|ar)\/watch\/[ce][0-9]+\/$/.test(target) && target !== location.pathname) {
      record('to_video');
      if (inResults(link)) record('result_video');
    } else if (/^\/(?:en|ar)\/dictionary\/[a-z-]+\/$/.test(target)) record('to_term');
    else if (/^\/(?:en|ar)\/translate\/$/.test(target) && link.hash.startsWith('#example-')) record('to_scene');
    else if (['/chinese.html','/mandarin.html'].includes(target)) record('practice');
  });
})();
