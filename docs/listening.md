# English listening examples

Each clip has a spoken version of its editorial example sentence. The script uses
`window.LESSON_NOTES[id][3]` as the only source for the words. These are separate
practice recordings, so the wording and timing can differ from the original video.

Use `assets/listening/<id>.mp3`, for example `assets/listening/A010.mp3`. A learner
downloads the MP3 from the site. Listening needs no microphone or speech service.
The site can play an example even when the host of the original video is unavailable.

## Recording credits

The examples use the US English voice Microsoft Aria Neural, synthesized at 93%
speed via [edge-tts](https://github.com/rany2/edge-tts) 7.4.2. The build script trims long
pauses. FFmpeg levels the audio and encodes 24 kHz mono MP3 at 96 kbps. The index in
`assets/listening/recordings.json` stores the sentence, decoded duration and SHA-256
digest of each file. New synthesis may sound slightly different if the provider
updates the voice.

## Rebuild and check

Run from the repository root with Node, Python 3.10+ and FFmpeg with libmp3lame.
The build sends the public example sentences to the speech service. Never place
private text or learner recordings in that source.

```sh
python3 -m venv /tmp/tiktalk-listening
/tmp/tiktalk-listening/bin/python -m pip install edge-tts==7.4.2
/tmp/tiktalk-listening/bin/python scripts/build_listening.py
python3 scripts/build_listening.py --check
```

The build skips unchanged files. To replace a take explicitly, add
`--force A010` to the build command. A new recording is decoded and checked
before replacing the previous file. Listen to updated examples before publishing,
especially contrast pairs such as *fill* and *feel*. Remove retired lesson IDs
from both the directory and the index. The offline check rejects missing,
outdated or extra recordings and verifies decoding, levels and durations.
