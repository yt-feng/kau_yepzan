# Sentence translation

The static site supports any distinct pair of `zh`, `en` and `ar`. Use the authored lesson translation for an exact course line. For a learner's own sentence, offer the browser translator first. Keep the original next to the translation so learners can check a word in context.

## Interface

Load `translation-core.js` before the UI that calls `window.TikTranslate`. The module has no dependencies, API credentials, persistent history, analytics, or startup requests.

- `await TikTranslate.availability(from, to)` probes support without initiating a model download. It returns `available`, `downloadable`, `downloading` or `unavailable`. Use a fresh probe for each language pair. A probe that takes over three seconds returns `unavailable`.
- Call `await TikTranslate.translate(text, from, to, { signal, onProgress })` directly from a click to keep user activation for the browser's first language pack download. Progress values are fractions between 0 and 1. The browser manages its models. A translator instance is released after each request. The operation times out after three minutes.
- The separate online action calls `await TikTranslate.translate(text, from, to, { signal, online: true })`. This creates one MyMemory lookup with a 15-second deadline. Device errors never trigger a lookup. Do not persist consent or invoke online translation on typing, opening a lesson, changing languages, or after a device error.
- Both paths return plain text. Use `textContent` or HTML escaping for both the source and result, including when rendering previously saved material. Keep submitted text out of site URLs. Pass an `AbortController` signal when a change of text, language, or view would invalidate the result.
- `TikTranslate.bytes(text.trim())` counts UTF-8 bytes. Both paths accept up to `TikTranslate.maxBytes` (500). The online path accepts a single paragraph without embedded line breaks.
- Handle `error.code` in the active UI language. Input errors are `empty`, `length`, `paragraph`, and `language`. Runtime errors are `unavailable`, `quota`, `timeout`, and `failed`. Ignore `aborted` for superseded requests.

## Online processing

Name MyMemory in the action label. Before sending, tell learners MyMemory may keep their text long term and share it with translation partners. Ask them to avoid personal and confidential details. An HTTPS GET carries the sentence and language pair in the provider's request URL. The provider sees normal network metadata, including the IP address. The client omits credentials and referrer, refuses redirects and requests no HTTP caching.

The public [MyMemory API](https://mymemory.translated.net/doc/spec.php) accepts anonymous lookups. We use only its `get` operation with the default machine translation option. Results may come from translation memory or a machine translator. The [service terms and privacy policy](https://mymemory.translated.net/terms-and-conditions) permit appropriate automated access. Keep this an optional free learner aid. Do not batch queries, scrape the archive, bypass usage limits, contribute learner text with `set`, or resell the service. Quotas and availability can change. An online request can fail even after the device reports that a language pair is supported.

## Design references

- The [W3C translation API proposal](https://github.com/webmachinelearning/translation-api) and [Chrome implementation guide](https://developer.chrome.com/docs/ai/translator-api) document pair availability, model downloads, progress, cancellation and browser support.
- [Edge's Translator playground](https://github.com/MicrosoftEdge/Demos/tree/main/built-in-ai/playgrounds/translator-api) separates checking a language pair from starting a translation.
- [Inline Translate](https://github.com/WINEEL/chrome-inline-translate) and [Chrome Translate](https://github.com/lete114/chrome-translate) show how to keep a translation close to the original text.
- [Local Translator](https://github.com/mikakostoev/local-translator) distinguishes local translation from an optional online provider. TikTalk requires a new action for each online query and uses the documented MyMemory endpoint.

These are design and API references. This module was written for TikTalk and bundles no extension code, model weights or external scripts.

## Verification

Run `node --test tests/translation.test.cjs`. The suite uses controlled browser and provider stand-ins with no live requests. To verify live integration, try a public travel phrase in both directions, confirm the source stays visible, check the online action in a browser without the Translator API, and test a model download in a supported browser. Inspect the request count when editing or changing the selected pair.
