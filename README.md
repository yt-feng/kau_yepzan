# tiktalk

Learning paths for [Chinese](https://tiktalk.ac/chinese.html), [English](https://tiktalk.ac/learn.html), [music](https://tiktalk.ac/music.html), [Quran Arabic](https://tiktalk.ac/quran.html) and [Arabic for Chinese speakers](https://tiktalk.ac/arabic.html?lang=zh). The site supports Arabic, English and Chinese interfaces.

This repository contains the multilingual website for:

- 20 short Mandarin lessons taught in English and 20 taught in Arabic with timed study subtitles, audio excerpts and practice
- 30 short clips from 14 original videos for Chinese-speaking learners of Arabic, with repeatable expressions and interest-based recommendations
- 16 Arabic listening lessons for Chinese speakers with syllable, word and verse practice from eight surahs
- 213 short recitations and supplications from 38 surahs and 67 daily duas, with word recognition and review
- two piano pieces with 36 melody, rhythm and ear-training exercises
- six free illustrated Mandarin conversations, listening practice, quick checks and a phrasebook
- interest-led English video practice, expression notes, quick checks, and review
- KAU language courses that can be uploaded and published in stages
- Paddle checkout for the existing digital-course bundle
- email-based learning inquiries and human services

## Beta

[Mandarin in English](https://tiktalk.ac/?lang=en&course=zh&teach=en) · [Mandarin in Arabic](https://tiktalk.ac/?lang=ar&course=zh&teach=ar) · [Arabic teaching with English subtitles](https://tiktalk.ac/?lang=ar&course=zh&teach=ar&cc=en) · [Design decisions and acceptance checks](docs/beta-product.md)

The first visit opens a playable example. The next visit uses local learning records to suggest a due review, an unfinished lesson or a new exercise. Open Progress to change the daily goal or transfer records using a local JSON file.

## Arabic listening

[Browse short clips](https://tiktalk.ac/arabic.html?lang=zh). Tap to play with sound. Muting applies only while browsing the current feed. The first pass shows the entire scene. Two short replays focus on the spoken expression. The default level is beginner and all four interests are selected. Each author link leads to the source video. The on-screen tips and Latin prompts follow the recording, including regional speech.

The queue in `arabic-review.js` groups variants by expression. It prioritizes a new encounter after two intervening clips, then five, then on a later day. A quick swipe or a muted preview earns no listening credit. The learner can request earlier repetition. Stage, interests, playback preferences and phrase history stay on the device and support manual progress transfer.

[Start with ma · li · ki](https://tiktalk.ac/arabic.html?lang=zh&lesson=114-2). Learners can preview all three stages before choosing. Beginner practice plays each sound three times at 0.75×, with a pause to imitate, then plays the connected word. Select a sound to repeat it alone or enable continuous lessons to advance through the collection. The browser saves the stage, settings, last lesson, listening history and bookmarks.

The verse, scene and Arabic text map to the existing Quran catalog. Latin cues approximate connected speech in each recording. Timing windows in `arabic-data.js` are relative to the normal-speed verse. Each slow track preserves pitch. See [source credits](https://tiktalk.ac/arabic.html?lang=zh#credits).

## Local preview

Run `node scripts/preview.cjs` and open [the local home page](http://127.0.0.1:8628/). The preview only listens on loopback. An optional port can be supplied as the first argument. No access keys or build step are required. English streaming and the original creator links require internet access.

- [English teaching and Arabic study subtitles](http://127.0.0.1:8628/chinese.html?lang=en&teach=en&cc=ar#E01)
- [Arabic interface with English study subtitles](http://127.0.0.1:8628/chinese.html?lang=ar&cc=en#C02). Select a subtitle line to jump to the matching time in the original clip.
- [English listening](http://127.0.0.1:8628/learn.html?lang=ar) and [piano practice](http://127.0.0.1:8628/music.html?lang=ar&mode=ear) use independent catalogs.
- [Design and research notes](docs/research-learning-design.md) and [product history](docs/product-direction.md) explain the proposed evaluation.

## Pages

- index.html — course chooser, illustrated Mandarin lesson library, inline listening sample, topic filters and resume link
- journal.html — six tiktalk stories in English, Chinese and Arabic, each paired with a Mandarin dialogue.
- journal-data.js, journal.js, journal.css — stories, listening pairs, reader and home sections. Student comments describe Yutong’s earlier classes.
- routine.js, routine.css — three suggested five-minute sessions within each Mandarin lesson. Use `?lesson=noodles&practice=listen`, `&practice=words` or `&practice=speak`. The local bookmark `tiktalk.routine.v1` is separate from lesson completion.
- mandarin.html — free lessons and saved phrases. Link to a lesson with `?lesson=noodles` or open `?saved`
- mandarin.js, mandarin-data.js — reader controls, local progress, lesson texts, pinyin and question keys
- chinese.html, chinese-core.js, chinese-data.js, english-mandarin.js, chinese.js — Mandarin clips, scenarios and subtitle tracks. Catalog IDs C01–C20 and E01–E20 have a local MP4, JPEG poster and MP3 excerpt each. The cue array holds start, end, Chinese, English and Arabic. Times are in seconds. The original post link and creator stay on each lesson. Region labels describe posts.
- music.html, music-core.js, music.js — keyboard, note recognition and timed taps. The two performances come from the piano project. The upper voice of the first five bars of Star Lake and seven bars of A Path of Light drives the exercises.
- quran.html, quran-*.js, quran.js — full recordings, timed playback, paired examples and a local review queue. See [recording credits, research and testing](docs/quran-arabic.md).
- journey.js — daily credit, levels, streak, last seven days and daily counts per path. One successful exercise earns 10 XP once per local calendar day. One success maintains the streak, independently of the daily target.
- learn.html — personalized English feed, interest and starting-point preferences, saved expressions and review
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

## Public Mandarin guides

[Arabic](https://tiktalk.ac/ar/mandarin/) and [English](https://tiktalk.ac/en/mandarin/) each have a directory and six task-based reading pages. A page contains a complete dialogue, audio, a usage note, a question and links to the original practice and story. The guides keep their own language even when a different interface language is saved. Reader and player URLs continue to work.

Edit the task introductions in `scripts/mandarin-guides.cjs`, the dialogue in `mandarin-data.js` and the associated article in `journal-data.js`. Run `node scripts/build-guides.cjs` and commit the generated pages and `sitemap.xml` together. If retiring a slug, handle links and legacy paths separately. The generator never removes an old page. The deployment tests compare the checked-in output with a fresh build and verify the public links, reciprocal language versions, audio and quiz.

The quiz gives immediate feedback without awarding credit in the original course. The document emits a local `tiktalk:guide` event for the first occurrence of each action per page load. Actions are `audio_started`, `question_answered`, `question_solved` and `practice_clicked`. Completion after displaying the answer is marked separately. Practice clicks indicate intent only. The optional measurement listener counts the outcomes described below.

## Public tools, videos and search review

The English and Arabic directories at `/{lang}/dictionary/`, `/{lang}/translate/` and `/{lang}/watch/` work alongside the existing study panel. Dictionary pages cover six everyday terms and six conversational phrases. The full dictionary loads only on demand. Translation first checks lesson text and timed captions, then offers device translation when available. The separate full translator has an explicit online option. Never add visitor input to public page URLs or sitemaps.

Edit tool examples in `scripts/build-tool-pages.cjs`, teaching notes in `scripts/watch-notes.cjs` and cues in `chinese-data.js` or `english-mandarin.js`. Before adding a video, check its source, stable files, captions and first confirmed publication on this site. Rebuild **all** guides, watch pages, tool pages, WebVTT and both sitemaps with `node scripts/build-guides.cjs`. Commit outputs together. Keep both Search Console verification tags on the homepage. Test the live MP4 byte range, poster, caption and time link after deploying. The first result on a tool page emits `tiktalk:tool` with action and interface language. Watch pages emit `tiktalk:watch` for first play, completion and practice click. The listener converts eligible actions to fixed counter names.

### Spoken dictionary entries

Keep the six phrase lessons in `scripts/phrase-lessons.cjs` together with their translations, usage notes and complete dialogue pairs. The audio button plays the matching caption interval from the credited lesson. The dialogue is a separate written example. `scripts/build-phrase-paths.cjs` rejects a headword without an exact full subtitle. Rebuild with `node scripts/build-guides.cjs` and check both directions in the dictionary, translator and video pages. Keep query text out of links and analytics events.

### Product measurement

Give the translation or definition first. The six conversation entries and their lookup results offer an optional, two-choice exercise in a new situation. A first attempt, a correction and opening an answer have different meanings. A solved exercise says nothing about recall tomorrow.

The production-only `learning-metrics.js` observer sends fixed categories to the same site's `/_growth/events` route. Count once per visible document and action. New loads count again. There is no identifier for joining separate pages. Limit sources to known search or assistant referrers, tagged traffic, internal, other and unknown. Do not divide these counts by Search Console clicks. Requests omit credentials, restrict the referrer to the origin and honor DNT and GPC. See [privacy](https://tiktalk.ac/privacy.html).

Use `?tt_qa=1` on each test page for the isolated QA bucket. Confirm the private product report after a real submission, an audio start, a wrong choice and a correction. Page requests and playback links do not prove that playback started. Check reports for missing counters before interpreting a change. Compare only complete windows after launch. Keep the real definitions, audio, captions and translation usable even if the count endpoint is unreachable.

### Search Console

The private reporting workflow runs on GitHub-hosted runners each Monday at 10:30 Shanghai time. It uses short-lived Google credentials, stores aggregate history privately and never pushes raw queries to this site. The manual export instructions below are an optional fallback.

The independent `.github/workflows/search-links.yml` job runs at 11:17 Shanghai time on Mondays. It uses the read-only Search Console scope for finalized dates and page metrics, with no query dimension. The result is limited to one existing exercise in the matching Mandarin directory. Only a separate job can publish the prewritten link through the standard Pages deployment. It checks the changed paths and compares the live directory with its generated HTML.

A candidate needs two complete 28-day windows, at least 100 impressions, 5 clicks and 14 active days in each, with impressions in every week. Both recent counts must be at least 60% of the previous counts. Insufficient or stale evidence leaves the directory unchanged. Once a link changes, allow two full post-change windows before reevaluating it. At most one click in each window despite sufficient impressions retires it. These thresholds are editorial choices. They cannot establish that a link caused a change in search traffic. To pause automatic changes, disable the link workflow. To undo a selection, revert its generated commit and keep the two homepage verification tags.

#### Manual review

1. Select the verified URL prefix `https://tiktalk.ac/`. Check the [sitemap report](https://search.google.com/search-console/sitemaps?resource_id=https%3A%2F%2Ftiktalk.ac%2F) for `sitemap.xml` and `video-sitemap.xml`. Verify representative URLs through URL Inspection. Record indexing and video indexing separately. A successful live fetch establishes crawlability at test time. It cannot establish inclusion in search results.
2. In [Search results](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Ftiktalk.ac%2F), use Web, final Pacific dates and identical filters. Export each period separately as CSV. Keep downloads and reports private under ignored `.artifacts/search-console/YYYY-MM-DD/` or outside the repository. Never commit credentials, private reports or query data. Use an existing authorized read-only API client when available.
3. Run the command below with actual dates and downloaded files. It accepts a Google CSV ZIP or a page-only CSV. A ZIP contributes only the Pages table. Verify the property, filter and date selections before importing. Omit both previous options until a comparable window exists. The optional `--ai` file covers the same current dates. Its data overlaps Web.

```sh
python3 scripts/search-review.py --current "$CURRENT" --window "$START" "$END" \
  --previous "$PREVIOUS" --previous-window "$PREV_START" "$PREV_END" \
  --output ".artifacts/search-console/$END/review.md"
```

4. Start with a baseline or equal seven-day windows, then compare adjacent 28-day windows. Retain the first indexed date observed and first observed impression for new pages. Investigate CTR candidates in Search Console by page, query intent, country, device and position. Treat missing or suppressed rows as unknown. Separate impressions, clicks and actual tool use.
5. Record one supported change, a comparison group, release date, expected result and rollback in the private run log. Revisit the prior change before doing more. If the reports are still processing, check technical health and preserve the baseline without guessing performance.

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

Mandarin includes 20 English-led videos from eight accounts with 111 study cues and 20 Arabic-led videos from nine accounts with 135 cues. Both sets were sourced through TikHub. Select the teaching language with `teach=en|ar`. A specific video ID takes precedence. Returning learners keep their last choice and existing Arabic course progress. For newcomers, the English interface starts in English and the other interfaces start in Arabic. These are concise translations for study. The text in the source frames remains visible. A shared `cc=ar|en|both|zh|off` parameter previews an option until the learner switches it. With no override, the app restores the saved preference or defaults to Arabic for the Arabic interface and English otherwise. `lang` only picks the interface. The English catalog has 28 teaching clips with its original captions and phrase notes. Editorial labels do not certify proficiency.

Browser records are separate for Mandarin in Arabic (`tiktalk.chinese.v1`), Mandarin in English (`tiktalk.chineseEn.v1`), English videos (`tiktalk.learning.v1`), piano (`tiktalk.music.v1`), Quran Arabic (`tiktalk.quran.v1`) and daily rewards (`tiktalk.journey.v1`). Chinese and English videos are selected from their own course before scoring. The ranking uses goal fit, topic, level, recent first attempts, feedback, exposure, overdue reviews and creator/subject variety. These are hand-set weights. A separate delayed recall count credits a distinct phrase when a learner answers a due review correctly on a later day without a hint or retry.

Review includes saved phrases, mistakes, and due expressions. In review mode, the question appears before the original wording or notes. Independent recognition schedules another look after 1, 2, 4, then 7 days. An assisted round shortens the wait to at most ten minutes. Same-day repeats count once. Existing saved phrases and answer records migrate from the earlier interface.

See `docs/product-direction.md` for the intended product structure and next content work.

The KAU course cards remain a public scaffold for the lesson content. Upload the final lesson files, learning outcomes, and access rules as they are ready. The bundle price is already configured in Paddle and the other course paths remain inquiry-based until their content and prices are published.

Paid enrollment is reserved for the digital course products. Human translation and one-to-one support remain separate inquiry-based services. The self-study translation tool is free.

## Contact

Use info@tiktalk.ac for customer questions, learning plans, and translation quotes.

## Deploy

GitHub Pages publishes main through .github/workflows/deploy.yml. Deploy `media-resolver/` to the Vercel project `tiktalk-media-resolver` when its source or lesson IDs change. The learning page resolves playback on demand. If the video provider cannot load a clip, the lesson still offers the exercise, notes, and original watch page.

To update the editorial catalog from the lesson workbook, run `python3 scripts/build_video_data.py`. Keep the lesson IDs, their original pages, the resolver's allowlist, and the editorial notes in sync.

Run `node --test tests/*.test.cjs` to check catalog coverage, recommendation behavior, progress counting, review timing, and migration. The same checks run before publishing.
