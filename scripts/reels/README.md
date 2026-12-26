# Exporting the short video collection

[Export Quran short videos](https://github.com/yt-feng/kau_yepzan/actions/workflows/quran-reels.yml) is a manual GitHub Actions workflow. Select the study language and supply a comma-separated list of reel keys or `all`. The Arabic and source recording stay the same. Each output artifact includes MP4s, cue boundaries, checksums and source notices. The default retention is 14 days.

To export a selection from the command line, run this once in the site checkout.

```sh
gh workflow run quran-reels.yml --ref main -f lang=en -f keys=94-5-6,113-1-5,OD-121
```

## Editing the collection

* Keep the original opening 10 tracks in quran-catalog.js. Append verified recordings and prompts to prayers.json or chapters.json. The latter stores times in seconds and inclusive final verse numbers in ends. A zero cue holds the separate opening. Mark complete thoughts, check pauses against the recording, and keep section boundaries contiguous.
* Preserve the Arabic source lines with the notice in assets/quran/Tanzil.txt. The grouped prompts for chapters 78–89 summarize a passage and are labeled in quran.js. Update that label logic if the scope of the prompts changes. The study prompts are editorial memory aids.
* Use audio.json to pin each original recording URL, Commons page, SHA-1 and licence. The audio.py preparation step verifies the pinned original before encoding. Use a cloud runner for encoding. Keep each new OpenDua recording hash in recordings.lock.json.
* Use build.py to assign editorial scenes in featured. The key 94-5-6 means chapter 94, verses 5 through 6. A prayer uses its source ID, such as OD-121. One slot per distinct passage, independent of the artwork.
* Run `python3 scripts/reels/build.py` and `node --test tests/*.test.cjs`. Check coverage and adjust the inventory assertions when adding sources. Commit the generated quran-reels.js with the inputs. The cloud workflow checks that a clean rebuild produces the committed catalogue.
* The site reads the same offsets as render_reels.py. The film for 94-5-6 starts at 28.33 s, changes captions at 34.11 s in the source, and stops at 40.30 s. The switch is frame 139 counting from zero at 24 fps. Caption.py uses RAQM for shaping on Linux. Caption.swift supports the macOS equivalent.
* For each export, the cloud runner checks video dimensions, codecs, duration, frame count and artist, then fully decodes the result. Review new material by ear and check the longest caption visually. See [source terms](CREDITS.md).
