"""Build the Chinese-led Arabic starter clips on a GitHub-hosted Ubuntu runner.

python3 -m pip install edge-tts==7.4.3 sherpa-onnx==2.0.4 numpy
python3 scripts/voice/teacher.py

Requires FFmpeg, ffprobe and curl. Only the public Chinese scripts go to
Edge. If it fails, regenerate the entire set in the same offline Kokoro voice.
Original teacher recordings and their attribution remain intact.
"""

import asyncio
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
from tempfile import TemporaryDirectory
import wave

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CLIPS = ROOT / "assets/arabic/shorts"
OUTPUT = ROOT / "assets/teacher"
MODEL = "kokoro-multi-lang-v1_0"
URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{MODEL}.tar.bz2"
DIGEST = "554078e536e7f426be00f3bda601307dbc26b3baa3607af962abe61fe167c25c"
FPS = 25


def probe(path):
    data = subprocess.check_output([
        "ffprobe", "-v", "error", "-of", "json", "-show_entries",
        "stream=codec_type,width,height,duration:format=duration", str(path)
    ])
    info = json.loads(data)
    return float(info["format"]["duration"]), {s["codec_type"]: s for s in info["streams"]}


async def edge(lines, work):
    import edge_tts
    result = []
    for n, line in enumerate(lines):
        out = work / f"voice{n}.mp3"
        speaker = edge_tts.Communicate(line, "zh-CN-XiaoxiaoNeural", rate="+3%")
        await asyncio.wait_for(speaker.save(str(out)), timeout=20)
        if not 1.6 <= probe(out)[0] <= 11:
            raise ValueError("Incomplete Edge recording")
        result.append(out)
    return result


def kokoro(lines, work):
    import numpy as np
    import sherpa_onnx as so
    archive = work / "model.tar.bz2"
    subprocess.run(["curl", "-fsSL", "--retry", "3", "--max-time", "300",
                    "-o", str(archive), URL], check=True)
    with archive.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != DIGEST:
            raise ValueError("Unexpected Kokoro archive")
    names = ["model.onnx", "voices.bin", "tokens.txt", "lexicon-us-en.txt", "lexicon-zh.txt"]
    paths = {name: str(work / name) for name in names}
    with tarfile.open(archive, "r|bz2") as tar:
        for item in tar:
            name = Path(item.name).name
            if item.isfile() and name in paths:
                with tar.extractfile(item) as src, open(paths[name], "wb") as dst:
                    shutil.copyfileobj(src, dst)
    model = so.OfflineTtsKokoroModelConfig(
        model=paths["model.onnx"], voices=paths["voices.bin"], tokens=paths["tokens.txt"],
        lexicon=paths["lexicon-us-en.txt"] + "," + paths["lexicon-zh.txt"])
    config = so.OfflineTtsConfig(
        model=so.OfflineTtsModelConfig(kokoro=model, num_threads=2, provider="cpu"))
    if not config.validate():
        raise ValueError("Invalid Kokoro configuration")
    speaker = so.OfflineTts(config)
    settings = so.GenerationConfig()
    settings.sid = 47  # zf_xiaoxiao in the v1_0 voice table
    settings.speed = 1.04
    settings.silence_scale = 0.25
    result = []
    for n, line in enumerate(lines):
        speech = speaker.generate(line, settings)
        pcm = np.asarray(speech.samples)
        if not len(pcm) or not np.isfinite(pcm).all() or np.max(np.abs(pcm)) < .01:
            raise ValueError(f"Invalid Kokoro recording {n + 1}")
        out = work / f"voice{n}.wav"
        with wave.open(str(out), "wb") as f:
            f.setparams((1, 2, speech.sample_rate, 0, "NONE", "NONE"))
            f.writeframes((np.clip(pcm, -1, 1) * 32767).astype("<i2").tobytes())
        result.append(out)
    return result


def render(source, narration, out):
    # Round up to a frame boundary so the browser removes the Chinese overlay
    # exactly when the full original starts. Never truncate a spoken syllable.
    seconds = probe(narration)[0]
    if not 1.6 <= seconds <= 11:
        raise ValueError(f"Check duration of {narration}")
    tempo = max(1, seconds / 6.68)
    frames = max(FPS * 3, math.ceil((seconds / tempo + .26) * FPS))
    intro = frames / FPS
    clip = CLIPS / f"{source}.mp4"
    original = probe(clip)[0]
    normal = ("aformat=channel_layouts=mono,loudnorm=I=-17:TP=-2:LRA=8,"
              "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono")
    graph = (
        "[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,"
        "boxblur=10:2,eq=brightness=-0.21:saturation=0.76,"
        f"zoompan=z='1.02+on*0.05/{frames}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':"
        f"d={frames}:s=480x854:fps={FPS},setsar=1,format=yuv420p,setpts=PTS-STARTPTS[still];"
        "[2:v]scale=480:854:force_original_aspect_ratio=decrease:force_divisible_by=2,"
        f"pad=480:854:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={FPS},format=yuv420p,"
        "setpts=PTS-STARTPTS[teacher];"
        f"[1:a]atempo={tempo:.6f},{normal},apad,atrim=duration={intro},asetpts=PTS-STARTPTS[lead];"
        f"[2:a]{normal},asetpts=PTS-STARTPTS[lesson];"
        "[still][lead][teacher][lesson]concat=n=2:v=1:a=1[v][a]"
    )
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-y", "-filter_complex_threads", "2",
        "-i", str(CLIPS / f"{source}.jpg"), "-i", str(narration), "-i", str(clip),
        "-filter_complex", graph, "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-threads", "2", "-crf", "25", "-preset", "fast",
        "-pix_fmt", "yuv420p", "-g", "50", "-c:a", "aac", "-b:a", "80k",
        "-ar", "48000", "-ac", "1", "-movflags", "+faststart", str(out)
    ], check=True)
    duration, streams = probe(out)
    video = streams["video"]
    if ((video["width"], video["height"]) != (480, 854)
            or abs(duration - intro - original) > .2
            or abs(float(streams["audio"]["duration"]) - duration) > .2):
        raise ValueError(f"Invalid output {out}")
    return intro, round(duration, 3)


def main():
    if os.getenv("GITHUB_ACTIONS") != "true" or os.getenv("RUNNER_ENVIRONMENT") != "github-hosted":
        raise SystemExit("Build these clips in GitHub Actions on a GitHub-hosted runner.")
    plan = json.loads((HERE / "teacher.json").read_text(encoding="utf-8"))
    for source, focus, scene, guide in plan:
        if (not re.fullmatch(r"D[0-9]{2}", source) or not all([focus, scene, guide])
                or any(not (CLIPS / f"{source}.{ext}").is_file() for ext in ["mp4", "jpg"])):
            raise ValueError(f"Invalid clip {source}")
    lines = [row[3] for row in plan]
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        try:
            voices = asyncio.run(edge(lines, work))
            print("Narration: XiaoxiaoNeural", flush=True)
        except Exception as error:
            print(f"Edge unavailable ({type(error).__name__}). Using Kokoro zf_xiaoxiao.", flush=True)
            voices = kokoro(lines, work)
        catalog = []
        for i, ((source, focus, scene, guide), voice) in enumerate(zip(plan, voices, strict=True), 1):
            key = f"T{i:02}"
            out = work / f"{key}.mp4"
            intro, duration = render(source, voice, out)
            catalog.append(dict(id=key, source=source, focus=focus, scene=scene,
                                guide=guide, intro=intro, duration=duration))
            print(f"{key} {source} {intro:.2f}s + original = {duration:.3f}s {out.stat().st_size} bytes", flush=True)
        OUTPUT.mkdir(exist_ok=True, parents=True)
        for entry in catalog:
            shutil.copyfile(work / (entry["id"] + ".mp4"), OUTPUT / (entry["id"] + ".mp4"))
        data = ",\n".join("  " + json.dumps(row, ensure_ascii=False) for row in catalog)
        (OUTPUT / "catalog.js").write_text("window.TeacherVideos = [\n" + data + "\n];\n", encoding="utf-8")


if __name__ == "__main__":
    main()
