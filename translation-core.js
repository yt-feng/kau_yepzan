(function (root) {
  'use strict';
  const codes = new Map([['en', 'en'], ['zh', 'zh-CN'], ['ar', 'ar']]);
  const maxBytes = 500;

  function bytes(text) {
    // Count UTF-8, including supplementary characters, without constructing a request.
    let size = 0;
    for (const char of text) {
      const cp = char.codePointAt(0);
      size += cp <= 0x7f ? 1 : cp <= 0x7ff ? 2 : cp <= 0xffff ? 3 : 4;
    }
    return size;
  }

  class TranslationError extends Error {
    constructor(code) {
      super(code);
      this.code = code;
    }
  }

  function valid(from, to) {
    return from !== to && codes.has(from) && codes.has(to);
  }

  // Bound the wait even when the browser ignores a signal during model creation.
  async function run(task, parent, ms) {
    if (parent?.aborted) throw new TranslationError('aborted');
    const controller = new AbortController();
    const { signal } = controller;
    let cancel;
    const interrupted = new Promise((_, reject) => {
      cancel = code => {
        reject(new TranslationError(code));
        controller.abort();
      };
    });
    const stop = () => cancel('aborted');
    parent?.addEventListener('abort', stop, { once: true });
    const timer = setTimeout(() => cancel('timeout'), ms);
    try {
      return await Promise.race([task(signal), interrupted]);
    } catch (error) {
      // Never propagate an upstream message containing submitted text or a request URL.
      if (error instanceof TranslationError) throw error;
      if (['NotSupportedError', 'NotAllowedError'].includes(error?.name)) throw new TranslationError('unavailable');
      if (error?.name === 'QuotaExceededError') throw new TranslationError('length');
      throw new TranslationError('failed');
    } finally {
      clearTimeout(timer);
      parent?.removeEventListener('abort', stop);
    }
  }

  async function availability(from, to) {
    try {
      if (!valid(from, to) || !root.Translator?.create || !root.Translator.availability) return 'unavailable';
      const state = await run(() => root.Translator.availability({ sourceLanguage: from, targetLanguage: to }), null, 3000);
      return ['available', 'downloadable', 'downloading'].includes(state) ? state : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  async function local(text, from, to, signal, onProgress) {
    if (!root.Translator?.create) throw new TranslationError('unavailable');
    // Start during the click handler. Downloading a pack can require user activation.
    const translator = await root.Translator.create({
      sourceLanguage: from, targetLanguage: to, signal,
      monitor(monitor) {
        if (typeof onProgress !== 'function') return;
        monitor.addEventListener('downloadprogress', ({ loaded }) => {
          if (!signal.aborted && Number.isFinite(loaded)) onProgress(Math.min(1, Math.max(0, loaded)));
        }, { signal });
      }
    });
    try {
      if (signal.aborted) throw new TranslationError('aborted');
      return await translator.translate(text, { signal });
    } finally {
      translator.destroy?.();
    }
  }

  // Translation memory matches sometimes include inline XLIFF tags and entities.
  // Treat the result strictly as plain text. Never parse a response as a DOM.
  function cleanMatch(text) {
    const entities = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ' };
    return text
      .replace(/<\/?(?:g|x|ph|bx|ex|mrk|bpt|ept|it|b|i|u|strong|em|span|a|font)\b[^>]*>/gi, '')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/&(amp|apos|quot|lt|gt|nbsp|#\d{1,7}|#x[\da-fA-F]{1,6});/g, (source, key) => {
        if (key[0] !== '#') return entities[key];
        const value = key[1] === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
        if (value < 32 || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) return source;
        return String.fromCodePoint(value);
      });
  }

  async function online(text, from, to, signal) {
    if (/[\r\n\u2028\u2029]/.test(text)) throw new TranslationError('paragraph');
    const url = new URL('https://api.mymemory.translated.net/get');
    url.searchParams.set('q', text);
    url.searchParams.set('langpair', codes.get(from) + '|' + codes.get(to));
    const response = await root.fetch(url.href, {
      signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error'
    });
    if (response.status === 429) throw new TranslationError('quota');
    if (!response.ok) throw new TranslationError('failed');
    const data = await response.json();
    const result = data?.responseData?.translatedText;
    if (data?.quotaFinished === true || Number(data?.responseStatus) === 429 || /^MYMEMORY WARNING:/i.test(result)) {
      throw new TranslationError('quota');
    }
    if (Number(data?.responseStatus) !== 200 || typeof result !== 'string') throw new TranslationError('failed');
    return cleanMatch(result);
  }

  async function translate(input, from, to, options = {}) {
    if (!valid(from, to)) throw new TranslationError('language');
    const text = typeof input === 'string' ? input.trim() : '';
    if (!text) throw new TranslationError('empty');
    if (bytes(text) > maxBytes) throw new TranslationError('length');
    // Only a single, explicit online action can send a sentence to MyMemory.
    const external = options.online === true;
    const output = await run(signal => external
      ? online(text, from, to, signal)
      : local(text, from, to, signal, options.onProgress),
    options.signal, external ? 15000 : 180000);
    if (typeof output !== 'string' || !output.trim()) throw new TranslationError('failed');
    return output.trim();
  }

  const api = Object.freeze({ availability, translate, bytes, maxBytes });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TikTranslate = api;
})(typeof window === 'undefined' ? globalThis : window);
