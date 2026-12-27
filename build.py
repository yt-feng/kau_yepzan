"""Make vertical video excerpts with optional repetition and isolated audio.

Usage: python build.py input.json
Supply src/ with named MP4 files and an empty out/ directory.
Each record specifies its input stem, video id, source id for the poster
and audio, text for a spoken intro (guide), source in/out (cut, stop)
and a subrange (a, b) for isolated audio. All timestamps in seconds.
"""
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
import media


def ff(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-nostdin", "-y",
                    "-threads", "1", *map(str, args)], check=True)


def make(args):
    row, narration = args
    name, key = row["id"], row["source"]
    raw = Path("src", row["input"] + ".mp4")
    start, end, a, b = (row[n] for n in ("cut", "stop", "a", "b"))
    length = round(end - start, 3)
    assert 0 <= start <= a < b <= end <= media.probe(raw)[0] + .05, name
    assert b - a >= .25 and .3 <= length < 17, name
    ff("-ss", (a+b)/2, "-i", raw, "-frames:v", "1", "-vf", "scale=360:-2",
       "-q:v", "3", media.CLIPS / (key + ".jpg"))
    # Duplicate very short examples with a gap, keeping the original speed.
    video = ("[0:v]scale=480:854:force_original_aspect_ratio=decrease:"
             "force_divisible_by=2,pad=480:854:(ow-iw)/2:(oh-ih)/2,"
             "setsar=1,fps=25,format=yuv420p,setpts=PTS-STARTPTS")
    sound = (f"[0:a]aresample=48000,atrim=duration={length},asetpts=PTS-STARTPTS,"
             f"afade=in:d=0.008,afade=out:st={length-.015}:d=0.015")
    if length < 2:
        graph = (video + ",split[v1][v2];" + sound + ",asplit[a1][a2];"
                 "[v1]tpad=stop_mode=clone:stop_duration=0.82[hold];"
                 "[a1]apad=pad_dur=0.82[pause];"
                 "[hold][pause][v2][a2]concat=n=2:v=1:a=1[v][a]")
    else:
        graph = video + "[v];" + sound + "[a]"
    ff("-ss", start, "-t", length, "-i", raw, "-filter_complex_threads", 1,
       "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-threads", 1,
       "-preset", "veryfast", "-crf", 17, "-ac", 1, "-b:a", "128k",
       media.CLIPS / (key + ".mp4"))
    dest = Path("out", name + ".mp4")
    intro, duration = media.render(key, narration, dest)
    ff("-ss", round(intro+a-start, 3), "-i", dest, "-t", round(b-a, 3),
       "-ar", 24000, "-ac", 1, "-b:a", "64k", Path("out", key + ".mp3"))
    length = media.probe(Path("out", key + ".mp3"))[0]
    assert abs(length - (b - a)) < .15, name
    (media.CLIPS / (key + ".jpg")).rename(Path("out", key + ".jpg"))
    return name, [intro, duration]


if __name__ == "__main__":
    if os.getenv("RUNNER_ENVIRONMENT") != "github-hosted":
        sys.exit("Use a hosted runner")
    rows = json.loads(Path(sys.argv[1]).read_text())
    for row in rows:
        for label in ("input", "id", "source"):
            assert re.fullmatch(r"[a-zA-Z]{1,3}[0-9]+", row[label])
    with TemporaryDirectory() as tmp:
        media.CLIPS = Path(tmp)
        voices = media.kokoro([r["guide"] for r in rows], Path(tmp))
        with ThreadPoolExecutor(2) as pool:
            results = dict(pool.map(make, zip(rows, voices)))
        Path("out/lengths.json").write_text(json.dumps(results))
