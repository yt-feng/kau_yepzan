# tiktalk academy

Relax and keep learning. Mandarin conversation lessons and short-video English practice at https://tiktalk.ac/.

This repository contains the multilingual website for:

- six free illustrated Mandarin conversations, listening practice, quick checks and a phrasebook
- interest-led English video practice, expression notes, quick checks, and review
- KAU language courses that can be uploaded and published in stages
- Paddle checkout for the existing digital-course bundle
- email-based learning inquiries and human services

## Pages

- index.html — illustrated Mandarin lesson library, inline listening sample, topic filters and resume link
- journal.html — six stories adapted from the [YepZan archive](https://y-feng.wixsite.com/yepzan/blog) in English, Chinese and Arabic. The original Jeddah photograph and source are linked from [the story](https://tiktalk.ac/journal.html?story=jeddah).
- journal-data.js, journal.js, journal.css — local stories, interactive audio pairs, article reader and the YepZan home sections. Student comments are paraphrases from the [original site](https://y-feng.wixsite.com/yepzan).
- routine.js, routine.css — three suggested five-minute sessions within each Mandarin lesson. Use `?lesson=noodles&practice=listen`, `&practice=words` or `&practice=speak`. The local bookmark `tiktalk.routine.v1` is separate from lesson completion.
- mandarin.html — free lessons and saved phrases. Link to a lesson with `?lesson=noodles` or open `?saved`
- mandarin.js, mandarin-data.js — reader controls, local progress, lesson texts, pinyin and question keys
- learn.html — personalized feed, interest and starting-point preferences, saved expressions and review
- products.html — course and learning-path catalog
- services.html — separate inquiry-only translation and language support services
- order.html — course selection and secure checkout entry for the published bundle
- order-success.html — post-checkout confirmation and transaction reference page
- checkout.html — legacy redirect kept for old links
- terms.html, refund.html, privacy.html — public policy pages for learners and payment review
- styles.css — responsive static styling
- main.js — product rendering, language switching, navigation, and inquiry links
- experience.js — interface language, labels and shared icons
- experience.css — English player, searchable catalog, practice, review and preferences
- learning-core.js — recommendation, review scheduling, unique progress, and old-record migration
- learning.js, learning-copy.js — video practice and English/Chinese/Arabic interface
- lesson-notes.js — editorial difficulty/topics, glosses, and example sentences for the current library
- video-data.js — editorial catalog and links to each original video
- media-resolver/ — Vercel endpoint that requests an active playback URL when a lesson opens
- .github/workflows/deploy.yml — GitHub Pages deployment workflow

## English listening games

All 28 English clips support [a listening round](https://tiktalk.ac/learn.html?play=round&lang=en#A010) with local example audio, word tiles or dictation, an applied question and a collectible phrase postcard. The video player also supports saving an A/B loop. See [listening rounds and research references](docs/rounds.md) for course pairings and review rules.

## In-context study

The [dictionary](https://tiktalk.ac/tools.html?mode=dictionary), [translator](https://tiktalk.ac/tools.html?mode=translate) and [vocabulary deck](https://tiktalk.ac/tools.html?mode=review) also open inside a lesson. A lesson word retains its original sentence and its meaning in that turn. The open-book button opens a sentence for reconstruction or a listen-and-repeat comparison. Use Role-play to practice either side. Typed characters and pinyin work without a microphone.

- `study-data.js` supplies word boundaries, contextual senses and 18 recorded variations on the 24 lines. `example-translations.js` adds matching Chinese and Arabic for the 28 original English examples. Course translations in any of the six directions work without an external translator.
- `study.js` manages the shared tools and their in-panel navigation. `study-core.js` handles matching, scene suggestions, exercise tokens, optional locally generated English recall cues and FSRS reviews. The review deck uses `tiktalk.vocabulary.v1`. The lesson phrasebook and video review stores retain their existing keys.
- `dictionary-core.js` reads [CC-CEDICT and HSK data](assets/dictionary/NOTICE.txt) on first use. See `scripts/build_dictionary.py` to refresh the dataset. Searches are processed in memory. Course chunks use editorial glosses first. Other text uses longest matches and may have more than one possible reading.
- `translation-core.js` has separate on-device and explicitly requested online paths. See [translation behavior and data handling](docs/translation.md). No automatic online fallback. The optional English cue checks for an already available browser language model and never initiates a model download itself.
- `coach.js` compares typed or recognized responses to a curated set of accepted replies. It offers contextual alternatives, hints for common mix-ups and a retry round. `shadow.js` compares the relative pitch of a recording with the course take locally using YIN. It releases audio on exit. Speech recognition for role-play can use an external browser service. Neither tool assigns pronunciation grades.
- `assets/study/` contains the 18 variation recordings and multi-character word audio, synthesized in advance with Xiaoxiao. Other dictionary pronunciations can use the browser’s Mandarin voice. Single-word synthesis can vary on polyphonic characters.
- Licensed dependencies under `assets/vendor/` are loaded only when needed. [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs), [pinyin-pro](https://github.com/zh-lx/pinyin-pro) and [Hanzi Writer](https://github.com/chanind/hanzi-writer) use their respective MIT licenses. The 9,574 stroke guides are grouped by code point into 256 local gzip files under the separate [Arphic Public License](assets/strokes/ARPHICPL.TXT). [Glyph credits](assets/strokes/COPYING.md). Rebuild from pinned npm distributions using `scripts/build_study_assets.cjs`.

## Payment boundary

The published Chinese Foundations + Practice bundle is connected to Paddle Checkout through Paddle.js. The site contains only Paddle's public client-side token and the public price reference for the USD 199 one-time course path. Paddle documents client-side tokens as the browser-safe credential for Paddle.js; API keys and webhook secrets are not included here.

This repository is a static GitHub Pages site, so it does not yet contain a server-side webhook, transaction verification endpoint, order database, or automatic course-entitlement service. The success page is a customer-facing return page, not proof of a server-verified entitlement. Until a backend is added, course access instructions are sent after payment confirmation using the purchaser email.

## Content release

The Mandarin reader uses two alternating synthesized voices, `zh-CN-XiaoxiaoNeural` and `zh-CN-YunxiNeural`, recorded in advance using the [edge-tts client](https://github.com/rany2/edge-tts). Learners play the static audio without contacting the speech service. The normal playback gap is 340 ms, with 950 ms for slow practice. Bump the track version in `mandarin.js` and the matching script versions on the home and reader pages when updating voice files. For every line keep `assets/audio/{lesson-id}-{zero-based-line-number}.mp3` in sync with the text. Lessons use the six cells in `assets/scenes.webp` in reading order. Display settings, saved lines and solved checks use the separate `tiktalk.mandarin.v1` browser storage key.

The English catalog has 28 teaching clips. Topic and difficulty labels are editorial groupings for this catalog, not certified proficiency levels. Chinese and Arabic are also interface/phrase-note languages; they are not additional video-course catalogs. Video-native captions may still contain Arabic. Learning notes are not synchronized subtitles.

Preferences and answers are local to the browser. Ranking combines the chosen topics, three starting bands, recent first attempts, explicit difficulty feedback, and explanation preference. Review includes saved phrases, mistakes, and due expressions. A new scenario tests each expression before the learner opens its original wording or notes. Independent recognition schedules another look after 1, 2, 4, then 7 days. An assisted round shortens the wait to at most ten minutes. Same-day repeats count once. Existing saved phrases and answer records migrate from the earlier interface.

See `docs/product-direction.md` for the intended product structure and next content work.

The KAU course cards remain a public scaffold for the lesson content. Upload the final lesson files, learning outcomes, and access rules as they are ready. The bundle price is already configured in Paddle and the other course paths remain inquiry-based until their content and prices are published.

Paid enrollment is reserved for the digital course products. Human translation and one-to-one support remain separate inquiry-based services. The self-study translation tool is free.

## Contact

Use info@tiktalk.ac for customer questions, learning plans, and translation quotes.

## Deploy

GitHub Pages publishes main through .github/workflows/deploy.yml. Deploy `media-resolver/` to the Vercel project `tiktalk-media-resolver` when its source or lesson IDs change. The learning page resolves playback on demand. If the video provider cannot load a clip, the lesson still offers the exercise, notes, and original watch page.

To update the editorial catalog from the lesson workbook, run `python3 scripts/build_video_data.py`. Keep the lesson IDs, their original pages, the resolver's allowlist, and the editorial notes in sync.

Run `node --test tests/*.test.cjs` to check catalog coverage, recommendation behavior, progress counting, review timing, and migration. The same checks run before publishing.
