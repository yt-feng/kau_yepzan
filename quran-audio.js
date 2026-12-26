// One Web Audio voice for regular files and independently decoded ayahs.
// The UI always uses chapter-relative seconds, even across a network gap.
(function(root) {
  'use strict';
  const origin='https://everyayah.com/data/Alafasy_128kbps/';
  const fallback='https://verses.quran.com/Alafasy/mp3/';
  const pad=n=>String(n).padStart(3,'0');
  const chapters=new Map((root.QuranCatalog||[]).filter(x=>x.verseFiles).map(x=>[x.audio,x]));
  function file(x,c){
    return c.n?origin+pad(x.id)+pad(c.n)+'.mp3':origin+'001001.mp3';
  }
  root.quranFile=(x,c)=>x.verseFiles?file(x,c):x.audio;
  root.quranVoice = function() {
    let ctx, source, serial=0, start=0, offset=0, limit=0, rate=1, waiting=null;
    const cache=new Map();
    function stop() {
      serial++;
      waiting=null;
      if (source) {
        source.onended=null;
        source.stop();
        source.disconnect();
        source=null;
      }
    }
    async function decode(url,cue){
      const remote=url.startsWith(origin);
      const candidates=remote?[url,url.replace(origin,fallback)]:[url];
      let failed;
      for(const path of candidates){
        try{
          const opts=remote?{credentials:'omit',referrerPolicy:'no-referrer'}:{};
          if(remote&&root.AbortSignal?.timeout)opts.signal=root.AbortSignal.timeout(10000);
          const response=await fetch(path,opts);
          if(!response.ok)throw new Error('Missing audio');
          const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
          if(cue&&Math.abs(buffer.duration-(cue.end-cue.start))>.18)throw new Error('Incorrect verse duration');
          return buffer;
        }catch(error){failed=error;}
      }
      throw failed;
    }
    function load(url,cue) {
      if (!cache.has(url)) {
        const request=decode(url,cue).catch(error=>{if(cache.get(url)===request)cache.delete(url);throw error;});
        cache.set(url,request);
        while(cache.size>2)cache.delete(cache.keys().next().value);
      }else{
        const hit=cache.get(url);
        cache.delete(url);
        cache.set(url,hit);
      }
      return cache.get(url);
    }
    async function play(url,from,to,speed,callbacks) {
      stop();
      const id=serial,x=chapters.get(url);
      const part=async(at,first)=>{
        try{
          ctx ||= new (root.AudioContext || root.webkitAudioContext)();
          const cue=x?.cues.find(c=>at<c.end);
          if(x&&!cue)throw new Error('Unknown verse');
          const audio=cue?file(x,cue):url;
          const [,buffer]=await Promise.all([ctx.resume(),load(audio,cue)]);
          if(id!==serial)return;
          const relative=at-(cue?.start||0);
          const until=cue?Math.min(cue.end,to):Math.min(buffer.duration,to);
          const length=cue&&until===cue.end?buffer.duration-relative:until-at;
          if(until<=at||length<=0)throw new Error('Invalid segment');
          waiting=null;offset=at;limit=until;rate=speed;
          const node=source=ctx.createBufferSource();
          node.buffer=buffer;
          node.playbackRate.value=rate;
          node.connect(ctx.destination);
          node.onended=()=>{
            if(id!==serial||source!==node)return;
            node.disconnect();
            source=null;
            if(cue&&until<to){
              waiting=until;
              part(until,false);
            }else callbacks.end();
          };
          start=ctx.currentTime;
          node.start(0,relative,length);
          if(first)callbacks.start?.();
          if(cue&&until<to&&id===serial&&!root.navigator?.connection?.saveData)warm(url,until);
        }catch(e){
          if(id!==serial)return;
          stop();
          callbacks.error(e);
        }
      };
      return part(from,true);
    }
    function warm(url,at=0) {
      if(!ctx)return;
      const x=chapters.get(url),cue=x?.cues.find(c=>at<c.end);
      if(x&&!cue)return;
      const key=cue?file(x,cue):url;
      if(!cache.has(key))load(key,cue).catch(()=>{});
    }
    return {play,stop,warm,position:()=>source?Math.min(limit,offset+(ctx.currentTime-start)*rate):waiting};
  };
})(typeof window==='undefined'?globalThis:window);
