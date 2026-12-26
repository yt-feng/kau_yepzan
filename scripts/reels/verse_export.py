"""Fetch only requested Alafasy ayahs. Keep one PCM clock for all cue boundaries."""
from __future__ import annotations

import hashlib
import math
from pathlib import Path
import subprocess
import time
from urllib.request import Request, urlopen
import wave

MIRRORS = ("https://everyayah.com/data/Alafasy_128kbps/",
           "https://verses.quran.com/Alafasy/mp3/")
RECITER = "Mishary Rashid Alafasy"
RIGHTS = (
    "Recitation by Mishary Rashid Alafasy. Audio rights remain with the reciter. "
    "Educational use. Individual ayah recordings from EveryAyah and Quran.com "
    "joined at verse boundaries. https://everyayah.com/data/Alafasy_128kbps/ "
    "https://verses.quran.com/Alafasy/mp3/ "
    "Quran text from the Tanzil Project, https://tanzil.net/docs/Text_License. "
    "Caption timing adapted from cpfair/quran-align, CC BY 4.0, "
    "https://github.com/cpfair/quran-align/releases/tag/release-2016-11-24 "
    "https://creativecommons.org/licenses/by/4.0/ . "
    "The timing licence applies to the alignments only."
)


def pages(cue):
    """Require an exact, complete page sequence, preserving every Arabic word."""
    start, end = cue['start'], cue['end']
    seq = cue.get('pages') or [[start, cue['ar']]]
    if (abs(seq[0][0] - start) > .001
            or ' '.join(text for _, text in seq).split() != cue['ar'].split()):
        raise ValueError(f"Incomplete Arabic text or timeline at verse {cue['n']}")
    for i, (at, text) in enumerate(seq):
        until = seq[i+1][0] if i+1 < len(seq) else end
        if not (text.strip() and math.isfinite(at) and start-.001 <= at < until <= end):
            raise ValueError(f"Invalid caption page at verse {cue['n']}")
        yield (start if not i else at), until, text


def fetch_verse(tmp: Path, sid: str, n: int, lock: dict):
    if not (2 <= int(sid) <= 77 and 1 <= n <= len(lock[sid])):
        raise ValueError(f"Missing verse in lock file: {sid}:{n}")
    ms, size, digest = lock[sid][n-1]
    name = f"{int(sid):03d}{n:03d}.mp3"
    path = tmp / name
    errors = []
    for attempt in range(3):
        if attempt:
            time.sleep(2 ** attempt)
        for base in MIRRORS:
            url = base + name
            try:
                with urlopen(Request(url, headers={'User-Agent': 'tiktalk.ac-verse-export/1'}), timeout=30) as r:
                    data = r.read(size + 1)
                if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
                    raise ValueError('audio does not match locked size and SHA-256')
                path.write_bytes(data)
                return path, dict(verse=n, url=url, durationMs=ms, bytes=size, sha256=digest)
            except (OSError, ValueError) as exc:
                errors.append(f'{url}: {exc}')
    raise ValueError("No verified source for " + name + ": " + "; ".join(errors))


def assemble(tmp: Path, sid: str, cues: list, key: str, lock: dict, hz: int):
    """Decode each verified MP3 separately so encoder delay is removed per ayah."""
    path = tmp / f"{key}.wav"
    files = []
    with wave.open(str(path), 'wb') as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(hz)
        for cue in cues:
            mp3, source = fetch_verse(tmp, sid, cue['n'], lock)
            samples = round(cue['end']*hz) - round(cue['start']*hz)
            if abs(samples - source['durationMs']*hz/1000) > hz*.001:
                raise ValueError(f"{mp3.name}: timeline differs from locked duration")
            cmd = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-xerror', '-threads', '1',
                   '-i', str(mp3), '-map', '0:a:0', '-ac', '2', '-ar', str(hz),
                   '-f', 's16le', 'pipe:1']
            p = subprocess.run(cmd, capture_output=True)
            if p.returncode:
                raise RuntimeError(f"{mp3.name}: {p.stderr[-500:]!r}")
            # A locked duration is rounded to the nearest millisecond. Correct
            # only submillisecond drift; never mask a missing or truncated clip.
            if abs(len(p.stdout)/4 - samples) > hz*.001:
                raise ValueError(f"{mp3.name}: decoded {len(p.stdout)/4} samples, expected {samples}")
            out.writeframesraw(p.stdout[:samples*4].ljust(samples*4,b'\0'))
            files.append(source)
    return path, files
