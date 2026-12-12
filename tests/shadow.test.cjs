const test = require('node:test');
const assert = require('node:assert/strict');
const { contour, path } = require('../shadow.js');
function tone(rate, low, high=low, volume=.12, seconds=.7) {
  const data = new Float32Array(Math.round(rate*seconds));
  let phase=0;
  for(let i=0; i<data.length; i++){
    phase += 2*Math.PI*(low+(high-low)*i/data.length)/rate;
    data[i] = volume*(Math.sin(phase)+.35*Math.sin(2*phase));
  }
  return data;
}
test('YIN estimates fundamentals across ordinary browser sample rates',()=>{
  for(const rate of [8000,16000,22050,24000,44100,48000]){
    for(const f of [85,130,185,270,370]){
      const curve=contour(tone(rate,f),rate);
      assert.ok(Math.abs(curve.center/f-1)<.015,rate+' / '+f);
      assert.ok(curve.points.length>50);
    }
  }
});
test('curves align per speaker while preserving rises and falls',()=>{
  const a=contour(tone(24000,95,190),24000);
  const b=contour(tone(24000,175,350),24000);
  const c=contour(tone(24000,240,120),24000);
  assert.ok(a.points[0]<-4 && a.points.at(-1)>4);
  assert.ok(c.points[0]>4 && c.points.at(-1)<-4);
  assert.ok(Math.abs(a.points[10]-b.points[10])<.3);
});
test('unvoiced gaps survive rendering and edge silence is removed',()=>{
  const gap = new Float32Array(4000);
  const voiced=tone(16000,165);
  const data=Float32Array.from([...gap,...voiced,...gap,...voiced,...gap]);
  const c=contour(data,16000);
  assert.ok(c.duration<1.8 && c.duration>1.5);
  const svg=path(c.points,7);
  assert.ok(svg.startsWith('M8.0 ') && svg.includes('L472.0 '));
  assert.equal(svg.split('M').length,3);
  assert.ok(!/NaN|Infinity/.test(svg));
});
test('silence, noise, very low levels and extremely short sounds have no curve',()=>{
  let seed=437;
  const noise=Float32Array.from({length:16000},()=>((seed=seed*16807%2147483647)/2147483647-.5)*.2);
  for(const data of [noise,new Float32Array(16000),tone(16000,180,180,.001),tone(16000,200,200,.2,.08)]){
    assert.equal(contour(data,16000),null);
  }
});
