#!/usr/bin/env python3
"""Build self-contained 720×1280 captioned short films from the site catalogue.

Linux uses Pillow with libraqm, Noto CJK and DejaVu Sans. On macOS, install the Apple command line tools, Node, FFmpeg (libx264) and Python 3.
The website's reader, feed and exported films all share the same original audio
and cue times. Chapters 2–77 fetch only their selected, hash-pinned verse files.
Run on GitHub-hosted runners, e.g.
  python3 scripts/reels/render_reels.py --lang en --keys 94-5-6 --output /tmp/clips
  python3 scripts/reels/render_reels.py --lang zh --all --output /tmp/clips --jobs 3
"""
from __future__ import annotations
import argparse
import concurrent.futures
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlencode

import verse_export

HERE = Path(__file__).resolve().parent
FPS = 24
AUDIO_HZ = 48000
LANG = {"en": 0, "zh": 1, "ar": 2}
SOURCE = """
require('./quran-catalog.js');
require('./quran-reels.js');
if (!Array.isArray(globalThis.QuranCatalog) || !Array.isArray(globalThis.QuranReels))
  throw Error('Missing QuranCatalog/QuranReels arrays');
process.stdout.write(JSON.stringify([globalThis.QuranCatalog, globalThis.QuranReels, globalThis.QuranSights || {}]));
"""
OPEN_CREDIT = ("Recitation by Muhammad Jumah for OpenDua. "
    "OpenDua dataset v0.0.5 (https://opendua.org), by Ihsan Labs at the Human Development Fund. "
    "Based on Hisn al-Muslim by Sa'id ibn Ali ibn Wahf al-Qahtani. "
    "OpenDua editorial text, dataset structure and the recitation by Muhammad Jumah are licensed CC BY 4.0. "
    "OpenDua makes no ownership claim over the underlying religious texts. "
    "https://creativecommons.org/licenses/by/4.0/ "
    "https://opendua.org/licence/audio https://opendua.org/licence/data")
TANZIL = ("Recitation by Aaqib Azeez, CC0. https://creativecommons.org/publicdomain/zero/1.0/ "
    "Quran text from https://tanzil.net (Tanzil Project). https://tanzil.net/docs/Text_License")
NOTICE = ("Selected audio paired with visual backgrounds, source text and study cues by tiktalk.ac. "
          "Study cues are abbreviated prompts. No endorsement is implied.")


def run(cmd: list, cwd: Path | None = None) -> str:
    p = subprocess.run(list(map(str, cmd)), cwd=cwd, capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(f"{cmd[0]} failed ({p.returncode})\n{p.stderr[-3200:]}")
    return p.stdout


def probe(path: Path) -> dict:
    return json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format",
                            "-of", "json", path]))


def validated(path: Path) -> Path:
    if not path.is_file():
        raise FileNotFoundError(path)
    return path


def clean(value: str) -> str:
    if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_.-]*", value):
        raise ValueError(f"Invalid file key {value!r}")
    return value


def stamp(x: float) -> str:
    return f"{x:.9f}"


def specific(data, lang: str) -> str:
    if isinstance(data, list):
        return data[LANG[lang]]
    return data if isinstance(data, str) else data[lang]


def indexed(records: list, field: str) -> dict:
    table = {}
    for record in records:
        key = str(record[field])
        if key in table:
            raise ValueError(f"Duplicate {field}: {key}")
        table[key] = record
    return table


def prep(args, root: Path, tmp: Path):
    cat, feed, sights = json.loads(run(["node", "-e", SOURCE], cwd=root))
    tracks = indexed(cat, "id")
    reels = indexed(feed, "key")
    keys = list(reels) if args.all else list(dict.fromkeys(k.strip() for k in args.keys.split(",")))
    if not keys or any(k not in reels for k in keys):
        raise ValueError(f"Unknown or empty reel selection: {[k for k in keys if k not in reels]}")
    font = validated(root / "assets/fonts/naskh-arabic.ttf")
    labels, parts = {}, []
    durations = {}
    lock = None
    tanzil_notice = "\n# PLEASE DO NOT REMOVE" + (root/"assets/quran/Tanzil.txt").read_text().split("# PLEASE DO NOT REMOVE",1)[1]
    for key in keys:
        clean(key)
        spec = reels[key]
        sid = str(spec["id"])
        x = tracks[sid]
        first, last = int(spec["first"]), int(spec["last"])
        selected = [c for c in x["cues"] if first <= c["n"] <= last]
        if not selected or [c["n"] for c in selected] != list(range(first, last + 1)):
            raise ValueError(f"{key}: missing or unordered cues")
        if any(not (0 <= c["start"] < c["end"] < math.inf and c["ar"].strip()) for c in selected):
            raise ValueError(f"{key}: empty cue or invalid timestamp")
        if any(abs(a["end"] - b["start"]) > .001 for a,b in zip(selected, selected[1:])):
            raise ValueError(f"{key}: gaps or overlaps in source times")
        begin, finish = selected[0]["start"], selected[-1]["end"]
        cliplen = finish - begin
        nframes = max(1, math.ceil(cliplen * FPS - 1e-7))
        video = validated(root / "assets/quran" / (clean(spec["scene"]) + ".mp4"))
        sources = []
        if x.get("verseFiles"):
            if lock is None:
                lock = json.loads((root/"scripts/reels/verses.lock.json").read_text())
            audio, sources = verse_export.assemble(tmp, sid, selected, key, lock, AUDIO_HZ)
        else:
            audio = validated(root / x["audio"])
            if audio not in durations:
                durations[audio] = float(probe(audio)["format"]["duration"])
            if finish > durations[audio] + .08:
                raise ValueError(f"{key}: audio ends before {finish}")
        chap = specific(x["title"], args.lang)
        is_sura = x["kind"] == "surah"
        commons = x.get("commons")
        if sources:
            credit = "Mishary Rashid Alafasy · Tanzil.net · cpfair/quran-align"
            artist = verse_export.RECITER
            source = " ".join(a["url"] for a in sources)
            rights = verse_export.RIGHTS + tanzil_notice
        elif commons:
            credit = "Aaqib Azeez · CC0 · Tanzil.net"
            artist = "Aaqib Azeez"
            source = str(commons) if isinstance(commons, str) else x.get("source", "")
            rights = TANZIL + tanzil_notice
        else:
            credit = "Muhammad Jumah · OpenDua · CC BY 4.0"
            artist = "Muhammad Jumah"
            source = "https://opendua.org/dua/" + x["slug"]
            rights = OPEN_CREDIT
        label = f"{chap} · {sid}:{first}" if is_sura and first else chap
        if is_sura and last != first:
            label += f"–{last}"
        site = "https://tiktalk.ac/quran.html?" + urlencode({"lang":args.lang,"reel":key})
        meta = {"title": label, "artist":artist, "album":"tiktalk.ac · Quran Arabic",
                "copyright":rights, "comment":f"{NOTICE} Source: {source} {site}",
                "source":source, "website":site, "subtitle_language":args.lang}
        shot = sights.get(spec['scene'])
        if shot:
            meta['copyright'] += (f" Film: {shot.get('title',spec['scene'])} by {shot['author']}. "
                f"{shot['page']} · {shot['license']} {shot['licenseUrl']}. "
                "Excerpted, muted, vertically cropped, color adjusted and captioned.")
        overlays = []
        for c in selected:
            n = c["n"]
            label = f"{chap} · {sid}:{n}" if is_sura and n else chap
            if not is_sura and x.get("source"): label += " · " + x["source"]
            pages = list(verse_export.pages(c))
            for i, (at, until, text) in enumerate(pages):
                image_key = (sid,n,i)
                if image_key not in labels:
                    png = tmp / f"subtitle-{len(labels):06}.png"
                    page = f" · {i+1}/{len(pages)}" if len(pages)>1 else ""
                    labels[image_key] = {
                        "file": str(png), "font": str(font), "ar": text, "label": label + page,
                        "hint": specific(c["hint"], args.lang), "credit": credit + " / tiktalk.ac"
                    }
                # Use absolute cue times for each boundary to avoid cumulative drift.
                first_frame = math.floor((at - begin)*FPS + .500000001)
                next_frame = nframes if until == finish else math.floor((until-begin)*FPS+.500000001)
                if next_frame <= first_frame or first_frame != (overlays[-1]["endFrame"] if overlays else 0):
                    raise ValueError(f"{key}: invalid frame range at cue {n} page {i+1}")
                overlays.append({"n": n, "file":labels[image_key]["file"], "start":at,
                                 "end":until, "firstFrame":first_frame, "endFrame":next_frame,
                                 "page":i+1, "pages":len(pages)})
        parts.append({"key":key,"id":sid,"video":video,"audio":audio,"start":begin,"end":finish,
                      "frames":nframes,"meta":meta,"cues":overlays,
                      "asset":sources[0]["url"] if sources else x["audio"], "verseFiles":sources})
    return list(labels.values()), parts


def render(args, work: Path, film: dict) -> dict:
    dst = args.output / f"{film['key']}.{args.lang}.mp4"
    partial = work / dst.name
    cmd = ["ffmpeg","-nostdin","-loglevel","error","-xerror","-y","-filter_complex_threads","1",
           "-stream_loop","-1","-threads","1","-i",film["video"],"-i",film["audio"]]
    # fps is normalized before applying the cue windows. It is independent of
    # the background's original frame rate (24 or 25 fps).
    filters = [f"[0:v]fps={FPS},trim=end_frame={film['frames']},setpts=PTS-STARTPTS,"
               "scale=720:1280:flags=lanczos,setsar=1,format=yuv420p[v0]"]
    for i, c in enumerate(film["cues"]):
        cmd += ["-threads", "1", "-i", validated(Path(c["file"]))]
        filters.append(f"[v{i}][{i+2}:v]overlay=0:0:format=yuv420:eof_action=repeat:"
                       f"enable='between(n,{c['firstFrame']},{c['endFrame']-1})'[v{i+1}]")
    # Decode from the beginning to retain MP3 gapless / AAC priming behavior.
    # Cut in samples after resampling and allow for tiny container padding only.
    start, end = (round(film[k]*AUDIO_HZ) for k in ("start","end"))
    if film["verseFiles"]:
        # This short waveform starts at the first selected ayah, not at the chapter origin.
        start, end = 0, end-start
    filters.append(f"[1:a]aresample={AUDIO_HZ},asetpts=N/SR/TB,atrim=start_sample={start}:"
                   f"end_sample={end},asetpts=N/SR/TB,apad=whole_len={end-start}[voice]")
    cmd += ["-filter_complex",";".join(filters),"-map",f"[v{len(film['cues'])}]","-map","[voice]",
            "-map_metadata","-1","-map_chapters","-1","-c:v","libx264","-profile:v","high",
            "-threads:v",str(args.threads),"-preset","veryfast","-crf","20","-pix_fmt","yuv420p",
            "-g",str(FPS*2),"-c:a","aac","-b:a","128k","-ar",str(AUDIO_HZ),
            "-movflags","+faststart+use_metadata_tags","-video_track_timescale","24000"]
    for k,v in film["meta"].items():
        cmd += ["-metadata",f"{k}={v}"]
    run(cmd+[partial])
    check = probe(partial)
    v = next(s for s in check["streams"] if s["codec_type"]=="video")
    a = next(s for s in check["streams"] if s["codec_type"]=="audio")
    if not (int(v["nb_frames"])==film["frames"] and v["width"]==720 and v["height"]==1280
            and v["pix_fmt"]=="yuv420p" and v["codec_name"]=="h264" and a["codec_name"]=="aac"
            and abs(float(a["duration"])-(end-start)/AUDIO_HZ) < .002
            and abs(float(v["duration"])-float(a["duration"])) < 1/FPS+.002
            and check["format"]["tags"].get("artist")==film["meta"]["artist"]):
        raise ValueError(f"{film['key']}: unexpected output timings or metadata "
                         f"({v['nb_frames']} frames, {a['duration']}s audio)")
    if args.verify:
        run(["ffmpeg","-loglevel","error","-xerror","-threads","2","-i",partial,
             "-map","0:v","-map","0:a","-f","null","-"])
    out = {k:film[k] for k in ("key","id","start","end","frames","meta","asset")}
    if film["verseFiles"]:
        out["verseFiles"] = film["verseFiles"]
    out["scene"] = film["video"].stem
    out["cues"] = [{k:v for k,v in c.items() if k!="file"} for c in film["cues"]]
    out.update(file=dst.name, bytes=partial.stat().st_size,
               sha256=hashlib.sha256(partial.read_bytes()).hexdigest())
    partial.replace(dst)
    print(f"  {dst.name}   {float(a['duration']):.3f}s   {out['bytes']:,} B", flush=True)
    return out


def main():
    p = argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--root",type=Path,default=HERE.parents[1],help="Site root (default: two levels above this directory)")
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--lang",choices=LANG,default="en")
    p.add_argument("--jobs",type=int,default=3,help="Concurrent FFmpeg encoders")
    p.add_argument("--threads",type=int,default=2,help="x264 threads per encoder")
    p.add_argument("--verify",action="store_true",help="Fully decode every output as an additional check")
    choice=p.add_mutually_exclusive_group(required=True)
    choice.add_argument("--all",action="store_true")
    choice.add_argument("--keys",help="Exact reel keys, separated by commas")
    args=p.parse_args()
    if args.jobs<1 or args.threads<1:p.error("--jobs and --threads must be positive")
    native = sys.platform=="darwin"
    for tool in (["ffmpeg","ffprobe","node"] + (["swiftc"] if native else [])):
        if not shutil.which(tool):raise RuntimeError(f"Missing dependency: {tool}")
    args.output=args.output.expanduser().resolve()
    args.output.mkdir(parents=True,exist_ok=True)
    root=args.root.expanduser().resolve()
    with tempfile.TemporaryDirectory(prefix=".render-",dir=args.output) as wd:
        tmp=Path(wd)
        layers, films=prep(args,root,tmp)
        print(f"{len(films)} reels, {len(layers)} unique caption layers, {args.lang}",flush=True)
        jobs=tmp/"jobs.json"
        jobs.write_text(json.dumps(layers,ensure_ascii=False),encoding="utf-8")
        if native:
            run(["swiftc","-O",validated(HERE/"Caption.swift"),"-o",tmp/"caption"])
            cmd=[tmp/"caption",jobs]
        else:
            cmd=[sys.executable,validated(HERE/"Caption.py"),jobs]
        print(run(cmd).strip(),flush=True)
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
            results=list(pool.map(lambda part:render(args,tmp,part),films))
        index=tmp/f"manifest.{args.lang}.json"
        index.write_text(json.dumps({"lang":args.lang,"fps":FPS,
            "timebase":"Source audio in seconds. Output frame ranges start at 0 and exclude endFrame.",
            "clips":results},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        index.replace(args.output/index.name)
        print(f"Verified {len(results)} clips in {args.output}")

if __name__=="__main__":
    try: main()
    except (ValueError, RuntimeError, OSError, KeyError) as e:
        print(f"Error: {e}",file=sys.stderr)
        sys.exit(1)
