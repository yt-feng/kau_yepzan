#!/usr/bin/env python3
"""Rebuild the English sentence audio or validate committed tracks offline.

Requirements: Node, FFmpeg with libmp3lame, Python 3.10+.
For synthesis only: python3 -m pip install edge-tts==7.4.2
    python3 scripts/build_listening.py                  # new or changed lines
    python3 scripts/build_listening.py --force A010     # selected line
    python3 scripts/build_listening.py --check          # offline verification

Only the public example sentences from lesson-notes.js go to the speech service.
The website serves the resulting audio directly from assets/listening/.
"""
import argparse
import asyncio
import hashlib
import json
import re
import subprocess
from array import array
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'listening'
INDEX = OUT / 'recordings.json'
VOICE = 'en-US-AriaNeural'
RATE = '-7%'
HZ = 24000
PCM = ['-ar', str(HZ), '-ac', '1', '-f', 's16le']


def catalog():
    code = """global.window = {};
    require('./lesson-notes.js');
    console.log(JSON.stringify(Object.fromEntries(
      Object.entries(window.LESSON_NOTES).map(([id, row]) => [id, row[3]])
    )));"""
    rows = json.loads(subprocess.check_output(['node', '-e', code], cwd=ROOT))
    if not rows or not all(re.fullmatch(r'A\d{3}', k) and v.strip() for k, v in rows.items()):
        raise ValueError('Invalid lesson id or empty example')
    return rows


def decode(path):
    return subprocess.check_output(['ffmpeg', '-v', 'error', '-xerror', '-i', path, *PCM, '-'])


def shorten_pauses(pcm):
    """Keep soft consonants, with 100 ms lead-in, 200 ms tail and 450 ms between lines."""
    frame = HZ // 100  # 10 ms of mono PCM
    samples = array('h', pcm)
    active = [i for i in range(0, len(samples), frame)
              if max(map(abs, samples[i:i + frame])) > 90]
    if not active:
        raise ValueError('Silent synthesis')
    first = max(0, active[0] - 10 * frame)
    out = bytearray()
    for a, b in zip(active, active[1:]):
        if b - a > 46 * frame:
            out.extend(pcm[2*first:2*(a + 24 * frame)])
            first = b - 22 * frame
    out.extend(pcm[2*first:2*(active[-1] + 21 * frame)])
    return bytes(out)


def describe(path, text):
    pcm = decode(path)
    ms = round(len(pcm) * 500 / HZ)
    peak = max(map(abs, array('h', pcm)), default=0)
    if not 500 < ms < 10000 or not 600 < peak < 32767:
        raise ValueError(f'{path}: check duration ({ms} ms) or peak ({peak})')
    return {'text': text, 'durationMs': ms, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


async def render(key, text):
    import edge_tts
    with TemporaryDirectory() as temp:
        raw, track = Path(temp) / 'take.mp3', Path(temp) / f'{key}.mp3'
        for attempt in range(3):
            try:
                tts = edge_tts.Communicate(text, voice=VOICE, rate=RATE)
                await asyncio.wait_for(tts.save(str(raw)), timeout=35)
                pcm = shorten_pauses(decode(raw))
                break
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(2 ** (attempt + 1))
        subprocess.run(['ffmpeg', '-v', 'error', *PCM, '-i', '-',
                        '-af', 'loudnorm=I=-18:TP=-2:LRA=7', '-ar', str(HZ), '-ac', '1',
                        '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', track],
                       input=pcm, check=True)
        info = describe(track, text)
        # Validate before swapping a known good recording.
        part = OUT / f'.{key}.tmp'
        part.write_bytes(track.read_bytes())
        part.replace(OUT / track.name)
        return info


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    flags = parser.add_mutually_exclusive_group()
    flags.add_argument('--check', action='store_true', help='decode and verify files without synthesis')
    flags.add_argument('--force', action='store_true', help='replace even unchanged files')
    parser.add_argument('ids', nargs='*', help='optional lesson ids')
    args = parser.parse_args()
    lessons = catalog()
    keys = sorted(set(args.ids or lessons))
    if set(keys) - lessons.keys():
        parser.error('Unknown lesson ID')
    meta = {'voice': VOICE, 'rate': RATE, 'client': 'https://github.com/rany2/edge-tts'}
    previous = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    tracks = previous.get('tracks', {})
    if any(previous.get(k) != v for k, v in meta.items()):
        if previous and (args.check or args.ids):
            raise ValueError('Voice settings changed, rebuild the full set')
        tracks = {}
    if args.check and not args.ids:
        if {f.stem for f in OUT.glob('*.mp3')} != lessons.keys() or tracks.keys() != lessons.keys():
            raise ValueError('Lesson, recording and index IDs differ')
    if not args.check:
        OUT.mkdir(parents=True, exist_ok=True)
    for key in keys:
        path, text = OUT / f'{key}.mp3', lessons[key]
        saved = tracks.get(key, {})
        matched = (saved.get('text') == text and path.is_file() and
                   saved['sha256'] == hashlib.sha256(path.read_bytes()).hexdigest())
        if args.check:
            if not matched or abs(describe(path, text)['durationMs'] - saved['durationMs']) > 2:
                raise ValueError(f'{key} differs from the catalog or recording index')
        elif args.force or not matched:
            tracks[key] = await render(key, text)
            data = {**meta, 'tracks': dict(sorted(tracks.items()))}
            part = INDEX.with_suffix('.tmp')
            part.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
            part.replace(INDEX)
        print(f"{key}  {tracks[key]['durationMs']:4} ms  {text}", flush=True)


if __name__ == '__main__':
    asyncio.run(main())
