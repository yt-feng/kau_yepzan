const test = require('node:test');
const assert = require('node:assert/strict');
const { mount } = require('../clip-loop.js');
const learning = require('../learning-core.js');

// Exercise the same DOM event bindings as the page without a browser, timers,
// media service or credentials. Only features used by the controls are stubbed.
class Element extends EventTarget {
  constructor() {
    super();
    this.ownerDocument = { createElement: () => new Element() };
    this.children = [];
    this.classList = {toggle() {}, remove() {}};
  }
  append(child) { this.children.push(child); }
  replaceChildren() { this.children = []; }
  setAttribute(attr,val) { this[attr] = val; }
  emit(type) { this.dispatchEvent(new Event(type)); }
  focus() { this.focused = true; }
}
function setup(lang = 'en', host = new Element(), options={}) {
  const video = new Element(), seek = new Element(), rates = [];
  seek.max = '1000';
  Object.assign(video,{
    duration: 12, currentTime: 0, playbackRate: 1, paused: true, readyState: 0,
    parentElement: { querySelector: () => seek }
  });
  const unmount = mount({
    video,host,lang,...options,onRate: rate => rates.push(rate),
    onPlay: () => { video.paused = false; video.emit('playing'); }
  });
  const [buttons,meta] = host.children;
  const [status,save,recall,remove] = meta.children;
  const [speed,back,mark,clear] = buttons.children;
  return {host,video,seek,speed,back,mark,clear,status,save,recall,remove,rates,unmount,ready() {
    video.readyState = 2;
    video.emit('loadeddata');
  }};
}

test('listening controls require usable media and a finite duration',t => {
  const f = setup();
  t.after(f.unmount);
  assert.equal(f.host.hidden,true);
  f.video.duration = Infinity;
  f.ready();
  assert.equal(f.host.hidden,true);
  f.video.duration = 12;
  f.video.emit('durationchange');
  assert.equal(f.host.hidden,false);
  f.video.emit('error');
  assert.equal(f.host.hidden,true);
  assert.equal(f.host.children.length,0);
  f.video.emit('playing');
  assert.equal(f.host.hidden,true);
});

test('speed selection respects preference, controls are localized, rewind never seeks before zero', t => {
  const f = setup('ar');
  t.after(f.unmount);
  f.video.playbackRate = .75;
  f.ready();
  assert.match(f.speed['aria-label'],/\p{Script=Arabic}/u);
  assert.equal(f.speed.value,'0.75');
  assert.deepEqual(f.speed.children.map(n => n.value),['0.5','0.75','1','1.25','1.5']);
  for (const option of f.speed.children) {
    assert.equal(learning.normalize({rate:option.value}).rate,Number(option.value));
  }
  f.speed.value = '0.5';
  f.speed.emit('change');
  assert.equal(f.video.playbackRate,.5);
  assert.deepEqual(f.rates,[.5]);
  f.video.currentTime = 5;
  f.back.emit('click');
  assert.equal(f.video.currentTime,2);
  f.back.emit('click');
  assert.equal(f.video.currentTime,0);
});

test('A/B can start at zero, rejects invalid bounds, replays, respects pause and clears', t => {
  const f = setup('zh');
  t.after(f.unmount);
  f.ready();
  f.video.currentTime = 11.9;
  f.mark.emit('click');
  assert.equal(f.clear.hidden,true);
  f.video.currentTime = 0;
  f.mark.emit('click');
  assert.equal(f.mark.textContent,'标记终点');
  f.video.currentTime = .1;
  f.mark.emit('click');
  assert.equal(f.video.paused,true);
  assert.equal(f.mark.textContent,'标记终点');
  f.video.currentTime = 2.4;
  f.mark.emit('click');
  assert.equal(f.video.currentTime,0);
  assert.equal(f.video.paused,false);
  assert.match(f.status.textContent,/0:00.0 – 0:02.4/);
  f.video.currentTime = 1;
  f.mark.emit('click');
  assert.equal(f.video.currentTime,0);
  f.video.currentTime = 2.45;
  f.video.emit('timeupdate');
  assert.equal(f.video.currentTime,0);
  f.video.paused = true;
  f.video.emit('pause');
  f.video.currentTime = 2.45;
  f.video.emit('timeupdate');
  assert.equal(f.video.currentTime,2.45);
  f.clear.emit('click');
  assert.equal(f.mark.focused,true);
  assert.equal(f.clear.hidden,true);
  f.video.paused = false;
  f.video.emit('playing');
  assert.equal(f.video.currentTime,2.45);
});

test('rewind stays inside the loop, while deliberate seeking outside exits', t => {
  const f = setup();
  t.after(f.unmount);
  f.ready();
  f.video.currentTime = 4;
  f.mark.emit('click');
  f.video.currentTime = 7;
  f.mark.emit('click');
  f.video.currentTime = 5;
  f.back.emit('click');
  assert.equal(f.video.currentTime,4);
  f.video.currentTime = 0; // Native video loop wrapped.
  f.video.emit('seeked');
  assert.equal(f.video.currentTime,4);
  f.seek.value = '500';
  f.seek.emit('input');
  assert.equal(f.clear.hidden,false);
  f.seek.value = '840';
  f.seek.emit('input');
  assert.equal(f.clear.hidden,true);
  f.video.currentTime = 10.08;
  f.video.emit('seeked');
  assert.equal(f.video.currentTime,10.08);
});

test('a replacement clip cannot inherit marks, a stale retry, or a stale rate event', t => {
  const old = setup();
  old.ready();
  old.mark.emit('click');
  old.video.currentTime = 1;
  old.mark.emit('click');
  const next = setup('en',old.host);
  t.after(next.unmount);
  old.unmount();
  old.video.emit('error');
  old.speed.value = '.75';
  old.speed.emit('change');
  assert.deepEqual(old.rates,[]);
  old.video.currentTime = 5;
  old.video.emit('timeupdate');
  assert.equal(old.video.currentTime,5);
  assert.equal(next.host.hidden,true);
  next.ready();
  assert.equal(next.host.hidden,false);
  assert.equal(next.clear.hidden,true);
  assert.equal(next.mark.textContent,'Loop start');
  assert.equal(next.host.children.length,2);
});

test('a saved range survives clearing, requires a tap to recall and can be removed',t => {
  const writes = [];
  const onSave = range => { writes.push(range); return true; };
  const f = setup('en',new Element(),{onSave});
  f.ready();
  assert.equal(f.save.hidden,true);
  f.video.currentTime = 2.5;
  f.mark.emit('click');
  assert.equal(f.save.hidden,true);
  f.video.currentTime = 4;
  f.mark.emit('click');
  assert.equal(f.save.hidden,false);
  f.save.emit('click');
  f.save.emit('click');
  assert.deepEqual(writes,[{start:2.5,end:4}]);
  assert.equal(f.save.hidden,true);
  f.clear.emit('click');
  assert.equal(f.recall.hidden,false);
  assert.equal(writes.length,1);
  f.unmount();

  const next = setup('ar',f.host,{saved:writes[0],onSave});
  t.after(next.unmount);
  assert.equal(next.host.hidden,true);
  next.ready();
  assert.equal(next.video.paused,true);
  assert.equal(next.video.currentTime,0);
  assert.equal(next.recall.hidden,false);
  assert.match(next.recall.textContent,/\p{Script=Arabic}/u);
  next.recall.emit('click');
  assert.equal(next.video.currentTime,2.5);
  assert.equal(next.video.paused,false);
  assert.equal(next.save.hidden,true);
  next.video.currentTime = 4.2;
  next.video.emit('timeupdate');
  assert.equal(next.video.currentTime,2.5);
  next.clear.emit('click');
  next.remove.emit('click');
  assert.deepEqual(writes,[{start:2.5,end:4},null]);
  assert.equal(next.recall.hidden,true);
  assert.equal(next.remove.hidden,true);
});

test('invalid or stale loops cannot seek the clip, including after duration changes',() => {
  for(const saved of [null,{}, {start:-1,end:2}, {start:'1',end:2}, {start:0,end:Infinity},
                     {start:1,end:1.2}, {start:4,end:2}, {start:0,end:12.3}]) {
    const f = setup('en',new Element(),{saved});
    f.ready();
    assert.equal(f.recall.hidden,true);
    f.recall.emit('click');
    assert.equal(f.video.paused,true);
    f.unmount();
  }
  const f = setup('en',new Element(),{saved:{start:0,end:12}});
  f.ready();
  assert.equal(f.recall.hidden,false);
  f.video.duration = 10;
  f.video.emit('durationchange');
  assert.equal(f.recall.hidden,true);
  f.unmount();
});

test('replacing a saved loop is explicit and failed storage allows retry',t => {
  const writes = [];
  const f = setup('zh',new Element(),{saved:{start:1,end:3},onSave(value){
    writes.push(value);
    return writes.length > 1;
  }});
  t.after(f.unmount);
  f.ready();
  f.mark.emit('click');
  f.video.currentTime = 3;
  f.mark.emit('click');
  assert.deepEqual(writes,[]);
  assert.equal(f.save.textContent,'替换循环');
  f.save.emit('click');
  assert.match(f.status.textContent,/未能保存/);
  assert.equal(f.save.hidden,false);
  f.save.emit('click');
  f.clear.emit('click');
  assert.match(f.recall.textContent,/0:00.0 – 0:03.0/);
  assert.deepEqual(writes,[{start:0,end:3},{start:0,end:3}]);
});
