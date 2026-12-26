# Quran listening and reading aids

Keep the source Arabic and its sequence unchanged. To rebuild, download the following files to one directory. Run `python3 scripts/reels/reading-data.py DIRECTORY` from the site root. The builder checks every input hash, chapter, verse number and Latin transcript before publication.

| Local name | Source |
| --- | --- |
| romanize.py | [quran-json renderer, revision 73a9326](https://raw.githubusercontent.com/risan/quran-json/73a9326e1a6439e533addb042a4238afe68376c6/src/quranjson/romanize.py) |
| kemenag.json | [Kemenag Standard Mushaf](https://quran-json.risanb.com/text/kemenag/quran.json) |
| transliteration-en-quran.json | [Machine-generated connected readings](https://quran-json.risanb.com/transliteration/en/quran.json) |
| zh-makin.json | [Muhammad Makeen, V1.0.2](https://quran-json.risanb.com/translations/zh-makin/quran.json) |
| en-rwwad.json | [Rowwad Translation Center, V1.0.19](https://quran-json.risanb.com/translations/en-rwwad/quran.json) |

[Risan Bagja Pradana, quran-json](https://github.com/risan/quran-json) publishes the Latin reading under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The derived Latin data is also CC BY-SA 4.0. Spaces have been adapted to the displayed Arabic word boundaries. Joined forms and pauses are approximate learning aids. They have not been checked word by word by a qualified reciter.

The translations remain verbatim under [QuranEnc.com’s publication terms](https://quranenc.com/en/home/api). Credit goes to [Muhammad Makeen](https://quranenc.com/en/browse/chinese_makin) and the [Rowwad Translation Center](https://quranenc.com/en/browse/english_rwwad). Retain the editions, all verses and English notes. Check for [translation updates](https://quran-json.risanb.com/translations/index.json) and send any source corrections to QuranEnc.com. The invocation before the first chapter is separate from the numbered verses. Its study meaning is supplied by tiktalk.

Estimated word offsets for the Alafasy recordings come from [cpfair/quran-align](https://github.com/cpfair/quran-align/releases/tag/release-2016-11-24), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Only monotonic boundaries with matching word counts and durations are used. See [the recording credits](CREDITS.md).

The [OpenDua](https://opendua.org/licence/data) readings use a separate [builder](dua-readings.cjs). Their Chinese meanings are study paraphrases, independent of the Quran translation.
