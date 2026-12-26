// One voice for listening and drills. Sample-accurate stops also work when
// requestAnimationFrame is suspended, including the boundaries in OD-099.
(function(root) {
  'use strict';
  root.quranVoice = function() {
    let ctx, source, serial=0, start=0, offset=0, limit=0, rate=1;
    const cache=new Map();
    function stop() {
      serial++;
      if (source) {
        source.onended=null;
        source.stop();
        source.disconnect();
        source=null;
      }
    }
    function load(url) {
      if (!cache.has(url)) {
        const request=fetch(url).then(response=>{
          if(!response.ok) throw new Error('Missing audio');
          return response.arrayBuffer();
        }).then(bytes=>ctx.decodeAudioData(bytes)).catch(error=>{ if(cache.get(url)===request) cache.delete(url); throw error; });
        cache.set(url,request);
        // Each decoded chapter can occupy tens of MB. Keep a single lookahead.
        while(cache.size>2) cache.delete(cache.keys().next().value);
      } else {
        const hit=cache.get(url);
        cache.delete(url);
        cache.set(url,hit);
      }
      return cache.get(url);
    }
    async function play(url, from, to, speed, callbacks) {
      stop();
      const id=serial;
      try {
        ctx ||= new (root.AudioContext || root.webkitAudioContext)();
        const [, buffer]=await Promise.all([ctx.resume(),load(url)]);
        if(id!==serial) return;
        offset=from;
        limit=Math.min(buffer.duration,to);
        if(limit<=from) throw new Error('Invalid segment');
        rate=speed;
        source=ctx.createBufferSource();
        source.buffer=buffer;
        source.playbackRate.value=rate;
        source.connect(ctx.destination);
        source.onended=()=>{
          if(id!==serial) return;
          source.disconnect();
          source=null;
          callbacks.end();
        };
        start=ctx.currentTime;
        source.start(0,from,limit-from);
        callbacks.start?.();
      } catch(e) {
        if(id!==serial) return;
        stop();
        callbacks.error(e);
      }
    }
    function warm(url) {
      if(ctx && !cache.has(url)) load(url).catch(()=>{}); // Retry normally on playback.
    }
    return {play,stop,warm,position:()=>source?Math.min(limit,offset+(ctx.currentTime-start)*rate):null};
  };
})(typeof window==='undefined'?globalThis:window);
