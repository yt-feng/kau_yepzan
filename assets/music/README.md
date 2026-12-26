# Piano lessons

These are two original performances from the adjacent `piano` project.

| Files | Source performance in `piano` | Source score | Practiced bars |
| --- | --- | --- | --- |
| `lake.mp4`, `lake.jpg` | `piano-hands/outputs/星湖-山景版.mp4` | `piano-hands/examples/make_demo.py`, `score()` | 1–5 at 100 BPM |
| `path.mp4`, `path.jpg` | `output/弦动/浮光小径-击弦机.mp4` | `examples/make_demo.py`, `BARS` | 1–7 at 116 BPM |

Both films play all the way through the closing sustained chord. The exercises use each bar’s top melody, including the highest note when a chord starts. The film and practice share beat zero and a four-beat meter. Keep the time origin and tempo unchanged on export so that the learner can jump from the film to the correct bar.

The practice audio is synthesized on the device. Its electric piano timbre uses the partials and decay from `piano/examples/make_demo.py`. The performances retain their own audio.

To regenerate the site files, run these commands from this repository’s root with the rendered originals present.

```sh
ffmpeg -i '../piano/piano-hands/outputs/星湖-山景版.mp4' -vf scale=1152:-2 -c:v libx264 -pix_fmt yuv420p -crf 23 -c:a copy -movflags +faststart assets/music/lake.mp4
ffmpeg -ss 6 -i '../piano/piano-hands/outputs/星湖-山景版.mp4' -frames:v 1 -vf scale=960:-2 -q:v 3 assets/music/lake.jpg
ffmpeg -i '../piano/output/弦动/浮光小径-击弦机.mp4' -vf scale=1152:-2 -c:v libx264 -pix_fmt yuv420p -crf 23 -c:a copy -movflags +faststart assets/music/path.mp4
ffmpeg -ss 6 -i '../piano/output/弦动/浮光小径-击弦机.mp4' -frames:v 1 -vf scale=900:-2 -q:v 3 assets/music/path.jpg
node --test tests/music.test.cjs
```
