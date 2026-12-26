// Aligned acoustic similarity, NOT a phone classifier. Compare two renditions of
// the same expression, using intermediate multilingual Whisper encoder frames.
// See docs/voice.md for scope, data flow, test fixtures and limitations.
(function(root){
  'use strict';
  const hz=16000;
  function trim(samples){
    if(!samples||samples.length<3400||samples.length>hz*25)return null;
    const rms=[];
    let clipped=0;
    for(let i=0;i+320<=samples.length;i+=320){
      let power=0;
      for(let j=i;j<i+320;j++){
        const x=samples[j];
        if(!Number.isFinite(x))return null;
        if(Math.abs(x)>.99)clipped++;
        power+=x*x;
      }
      rms.push(Math.sqrt(power/320));
    }
    const sorted=[...rms].sort((a,b)=>a-b),peak=sorted.at(-2);
    const floor=sorted[Math.floor(sorted.length*.12)];
    if(peak<.006||clipped>samples.length*.025||floor>peak*.6)return null;
    const on=x=>x>Math.max(.0025,peak*.07,Math.min(floor*2,peak*.32));
    if(rms.filter(on).length<7)return null;
    const start=Math.max(0,rms.findIndex(on)-2)*320;
    const end=Math.min(samples.length,(rms.findLastIndex(on)+3)*320);
    if(end-start<3200)return null;
    const signal=samples.slice(start,end);
    for(let i=0;i<signal.length;i++)signal[i]*=.16/peak;
    const padded=new Float32Array(signal.length+6400);
    padded.set(signal,3200);
    return {signal:padded,start:start/hz,end:end/hz,length:(end-start)/hz};
  }
  function vectors(values){
    const w=384,n=Math.floor(values.length/w);
    const out=[],avg=new Float32Array(w);
    // Center each channel across time, including the surrounding silence.
    for(let i=0;i<values.length;i++)avg[i%w]+=values[i]/n;
    for(let i=10;i<n-10;i++){
      const v=new Float32Array(w);
      let norm=0;
      for(let j=0;j<w;j++){
        v[j]=values[i*w+j]-avg[j];norm+=v[j]*v[j];
      }
      if(!(norm>1e-7))return [];
      const scale=1/Math.sqrt(norm);
      for(let j=0;j<w;j++)v[j]*=scale;
      out.push(v);
    }
    return out;
  }
  function align(a,b){
    const n=a.length,m=b.length,width=m+1;
    if(!n||!m||n>1050||m>1050||n/m>2.7||m/n>2.7)return null;
    const d=new Float32Array((n+1)*width).fill(Infinity),step=new Int32Array(d.length);
    const dots=new Float32Array(d.length);
    d[0]=0;
    for(let i=1;i<=n;i++){
      const x=a[i-1];
      const band=Math.ceil(m*.25)+4,center=Math.round(i*m/n);
      for(let j=Math.max(1,center-band);j<=Math.min(m,center+band);j++){
        const y=b[j-1],k=i*width+j;
        let dot=0;
        for(let t=0;t<x.length;t++)dot+=x[t]*y[t];
        dots[k]=dot;
        let stride=width+1, cost=d[k-stride];
        if(d[k-width]+.095<cost){stride=width;cost=d[k-width]+.095;}
        if(d[k-1]+.095<cost){stride=1;cost=d[k-1]+.095;}
        d[k]=cost+1-dot;
        step[k]=stride;
      }
    }
    if(!Number.isFinite(d.at(-1)))return null;
    const rows=Array.from({length:n},()=>[]);
    for(let k=d.length-1;k>0;k-=step[k]){
      if(!step[k])return null;
      rows[Math.floor(k/width)-1].push({frame:k%width-1,sim:dots[k]});
    }
    return rows.map(row=>({first:row.at(-1).frame,last:row[0].frame,sim:row.reduce((s,x)=>s+x.sim,0)/row.length}));
  }
  function evaluate(a,b,model,mine,segments){
    const path=align(vectors(a),vectors(b));
    if(!path)return {reliable:false,results:[]};
    const results=segments.map(({start,end},index)=>{
      const from=Math.max(0,Math.round((start-model.start)*50));
      const to=Math.min(path.length,Math.round((end-model.start)*50));
      const slice=path.slice(from,to);
      if(to-from<4||slice.at(-1).last-slice[0].first<3)return {index,status:'unknown'};
      const local=slice.map((r,i)=>slice.slice(Math.max(0,i-2),i+3).reduce((s,x)=>s+x.sim,0)/(Math.min(i+3,slice.length)-Math.max(0,i-2)));
      const low=Math.min(...local);
      const similarity=.8*slice.reduce((s,r)=>s+r.sim,0)/slice.length+.2*low;
      const score=Math.max(0,Math.min(100,Math.round(148*similarity-3)));
      return {index,similarity,focus:local.indexOf(low)/slice.length,score,
        selfStart:mine.start+slice[0].first/50,selfEnd:mine.start+(slice.at(-1).last+1)/50,
        status:score<48?'retry':score>=74?'match':'practice'};
    });
    const valid=results.filter(r=>Number.isFinite(r.score));
    if(valid.length<segments.length*.7)return {reliable:false,results};
    const score=Math.round(valid.reduce((s,x)=>s+x.score,0)/valid.length);
    // Very low template matches are ambiguous across speakers. Never use
    // them to lower a learner's level or label individual pronunciation.
    return {score,results,reliable:score>=32};
  }
  const api={trim,vectors,align,evaluate};
  if(typeof module!=='undefined')module.exports=api;
  else root.VoiceScore=api;
})(globalThis);
