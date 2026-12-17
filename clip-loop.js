// A saved loop stores only its two time offsets in this browser’s learning state.
(function (root) {
  'use strict';
  const speeds = [0.5, 0.75, 1, 1.25, 1.5];
  const minLength = .35;
  const clock = seconds => {
    const tenths = Math.round(seconds * 10);
    return Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2,'0') + '.' + tenths % 10;
  };
  const mounted = new WeakMap();

  function valid(range,duration) {
    return Number.isFinite(duration) && Number.isFinite(range?.start) && Number.isFinite(range?.end) &&
      range.start >= 0 && range.end <= duration && range.end - range.start >= minLength;
  }
  const times = (a,b) => '\u2066' + clock(a) + ' – ' + clock(b) + '\u2069';

  function mount({ video, host, lang = 'en', onRate, onPlay, saved, onSave }) {
    mounted.get(host)?.();
    const t = (en,zh,ar) => lang === 'zh' ? zh : lang === 'ar' ? ar : en;
    const doc = host.ownerDocument;
    const events = new AbortController();
    const listen = (el,type,callback) => el.addEventListener(type,callback,{signal:events.signal});
    let start = null, end = null, timer;

    host.hidden = true;
    host.replaceChildren();
    const el = (tag,name,parent = host) => {
      const node = doc.createElement(tag);
      node.className = name;
      parent.append(node);
      return node;
    };
    const buttons = el('div','clip-loop-actions');
    buttons.setAttribute('role','group');
    buttons.setAttribute('aria-label',t('Listening tools','精听工具','أدوات الاستماع'));
    const speed = el('select','clip-rate',buttons);
    speed.dir = 'ltr';
    speed.setAttribute('aria-label',t('Playback speed','播放速度','سرعة التشغيل'));
    for (const n of speeds) {
      const option = el('option','',speed);
      option.value = String(n);
      option.textContent = n + '×';
    }
    const button = (name,label,hint,parent=buttons) => {
      const b = el('button',name,parent);
      b.type = 'button';
      b.textContent = label;
      b.title = hint;
      b.setAttribute('aria-label',hint);
      return b;
    };
    const back = button('clip-back',t('↶ 3s','↶ 3 秒','↶ ٣ ث'),t('Rewind 3 seconds','回退 3 秒','ارجع ٣ ثوانٍ'));
    const mark = button('clip-mark','','');
    const clear = button('clip-clear','×',t('Clear loop','清除循环','إلغاء التكرار'));
    const meta = el('div','clip-loop-meta');
    const status = el('div','clip-loop-status',meta);
    status.setAttribute('role','status');
    status.setAttribute('aria-atomic','true');

    const save = button('clip-save','','',meta);
    const recall = button('clip-recall','','',meta);
    const remove = button('clip-remove',t('Remove','删除','حذف'),
      t('Remove saved loop','删除已保存的循环','حذف المقطع المحفوظ'),meta);
    function savedControls() {
      const available = valid(saved,video.duration);
      const same = available && start === saved.start && end === saved.end;
      const editable = typeof onSave === 'function';
      save.hidden = !editable || !valid({start,end},video.duration) || same;
      save.textContent = available ? t('Replace loop','替换循环','استبدال المقطع') : t('Save loop','保存循环','حفظ المقطع');
      save.setAttribute('aria-label',save.textContent);
      recall.hidden = !available || start !== null;
      if (available) {
        recall.textContent = t('Play saved loop','播放已存循环','شغّل المحفوظ') + ' · ' + times(saved.start,saved.end);
        recall.setAttribute('aria-label',recall.textContent);
      }
      remove.hidden = !editable || !available || (start !== null && !same);
      return same;
    }
    function paint(message) {
      const active = end !== null;
      const initial = start === null;
      mark.textContent = initial ? t('Loop start','标记起点','بدء التكرار')
        : active ? t('Replay','重听','إعادة') : t('Loop end','标记终点','نهاية التكرار');
      mark.title = initial ? t('Set the start of a phrase here','从这里开始截取一句','حدّد بداية العبارة هنا')
        : active ? t('Replay from the start of the loop','从起点重新播放','أعد التشغيل من بداية المقطع')
        : t('Set the end and start repeating','设定终点并开始循环','حدّد النهاية وابدأ التكرار');
      mark.setAttribute('aria-label',mark.textContent + '. ' + mark.title);
      clear.hidden = initial;
      host.classList.toggle('clip-marked',!initial);
      const same = savedControls();
      status.textContent = message || (initial ? '' : active
        ? (same ? t('Saved','已保存','محفوظ') : t('Repeating','循环播放','تكرار')) + ' ' + times(start,end)
        : t('From','起点','من') + ' \u2066' + clock(start) + '\u2069 · ' +
          t('Play or seek to the end.','播放或拖动到终点。','شغّل الفيديو أو انتقل إلى النهاية.'));
    }

    function disarm() {
      clearTimeout(timer);
    }
    function reset() {
      disarm();
      start = end = null;
      paint();
    }
    // Native timeupdate can be several hundred milliseconds apart. Schedule a
    // boundary check at the current rate, rechecking media time after stalls.
    function sync() {
      disarm();
      if (end === null || video.seeking || video.paused || host.hidden || video.readyState < 2) return;
      if (video.currentTime >= end || video.currentTime < start - .04) {
        video.currentTime = start;
      }
      const remaining = (end - video.currentTime) / video.playbackRate;
      timer = setTimeout(sync,Math.max(20,remaining * 1000));
    }
    function ready() {
      host.hidden = video.hidden || !!video.error || video.readyState < 2 ||
        !Number.isFinite(video.duration) || video.duration <= 0;
      speed.value = String(video.playbackRate);
      if (end > video.duration || start > video.duration) reset();
      else savedControls();
    }
    function dispose() {
      if (events.signal.aborted) return;
      events.abort();
      disarm();
      host.hidden = true;
      host.classList.remove('clip-marked');
      host.replaceChildren();
      mounted.delete(host);
    }
    listen(speed,'change',() => {
      const n = Number(speed.value);
      if (!speeds.includes(n)) return;
      video.playbackRate = n;
      onRate?.(n);
      sync();
    });
    listen(back,'click',() => {
      const limit = end === null ? 0 : start;
      video.currentTime = Math.max(limit, video.currentTime - 3);
      sync();
    });
    function replay() {
      video.currentTime = start;
      if (video.paused) {
        if (onPlay) onPlay();
        else video.play().catch(() => {}); // Browser can require a second tap.
      }
      sync();
    }
    function remember(range) {
      try {
        if (onSave(range) !== false) {
          saved = range;
          paint();
          mark.focus({preventScroll:true});
          return;
        }
      } catch { /* A browser may refuse storage. Leave the controls usable. */ }
      paint(t('Couldn’t save this change.','更改未能保存。','تعذّر حفظ التغيير.'));
    }
    listen(save,'click',() => {
      if (!host.hidden && !save.hidden && valid({start,end},video.duration)) remember({start,end});
    });
    listen(remove,'click',() => {
      if (!host.hidden && !remove.hidden) remember(null);
    });
    listen(recall,'click',() => {
      if (host.hidden || recall.hidden || !valid(saved,video.duration)) return;
      start = saved.start;
      end = saved.end;
      paint();
      mark.focus({preventScroll:true});
      replay();
    });
    listen(mark,'click',() => {
      if (host.hidden) return;
      if (start === null) {
        if (video.duration - video.currentTime < minLength) {
          paint(t('Rewind a little to start.','请先回退一点再标记起点。','ارجع قليلاً لتحديد البداية.'));
          return;
        }
        start = video.currentTime;
        paint();
        return;
      }
      if (end === null) {
        if (video.currentTime - start < minLength) {
          paint(t('Move further past the start.','请将进度拖到起点之后。','تقدّم قليلاً بعد البداية.'));
          return;
        }
        end = video.currentTime;
        paint();
      }
      replay();
    });
    listen(clear,'click',() => {
      reset();
      mark.focus({preventScroll:true});
    });
    // A deliberate scrub outside A–B exits the loop, whereas a video whose
    // native loop wraps at the final frame should resume at A.
    const seek = video.parentElement?.querySelector('.playback-bar input[type=range]');
    if (seek) listen(seek,'input',() => {
      const target = Number(seek.value) / Number(seek.max) * video.duration;
      if (end !== null && (target < start || target >= end)) reset();
    });
    for (const event of ['loadeddata','playing','durationchange']) listen(video,event,ready);
    for (const event of ['timeupdate','playing','seeked']) listen(video,event,sync);
    for (const event of ['pause','waiting','seeking']) listen(video,event,disarm);
    listen(video,'ratechange',() => {
      speed.value = String(video.playbackRate);
      sync();
    });
    listen(video,'emptied',() => { reset(); host.hidden = true; });
    listen(video,'error',dispose);
    mounted.set(host,dispose);
    paint();
    ready();
    return dispose;
  }

  if (typeof module === 'object' && module.exports) module.exports = { mount };
  else root.ClipLoop = { mount };
})(globalThis);
