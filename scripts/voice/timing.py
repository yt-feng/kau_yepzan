"""Build reference timestamps on GitHub-hosted CPU runners.

Requires Python 3.11, Node, ffmpeg, torch CPU and qwen-asr==0.0.6.
https://github.com/QwenLM/Qwen3-ASR/tree/main/qwen_asr/inference
https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B (Apache-2.0)
The model sees the course recordings, never learner audio. It is a forced
aligner, not a verifier of what was said. Its timestamps have no calibrated
confidence score. Unstable examples use the original unsplit recording.
"""

import json
import os
from pathlib import Path
import re
import subprocess
import unicodedata

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
RATE = 16000
PAD = 3200

# Syllable boundaries for joined course pinyin. Keep the course's capitalization,
# neutral tones and contextual pronunciations (e.g. bù, bú, bu). Only attach a
# reading when it still agrees with the catalogue's entire pinyin string.
READINGS = """
我不知道 Wǒ bù zhī dào
多少钱 Duō shao qián
够了 Gòu le
早上好 Zǎo shang hǎo
辛苦了 Xīn kǔ le
下次见 Xià cì jiàn
你好吗 Nǐ hǎo ma
给你 Gěi nǐ
早饭 Zǎo fàn
机器人 Jī qì rén
电影院 Diàn yǐng yuàn
美容美发店 Měi róng měi fà diàn
对不起 Duì bu qǐ
真的吗 Zhēn de ma
我爱中国 Wǒ ài Zhōng guó
你多大了 Nǐ duō dà le
没问题 Méi wèn tí
姐姐 Jiě jie
我叫 Wǒ jiào
辣吗 Là ma
等一下 Děng yí xià
谢谢你 Xiè xie nǐ
不客气 Bú kè qi
请在这里停车 Qǐng zài zhè lǐ tíng chē
太牛了 Tài niú le
我不吃肉 Wǒ bù chī ròu
每天 Měi tiān
可以刷卡吗 Kě yǐ shuā kǎ ma
我好开心 Wǒ hǎo kāi xīn
没关系 Méi guān xi
护照 Hù zhào
你真好看 Nǐ zhēn hǎo kàn
晚安 Wǎn ān
请报价 Qǐng bào jià
明天见 Míng tiān jiàn
"""
PINYIN = {text: parts for text, *parts in (line.split() for line in READINGS.strip().splitlines())}


def catalogue():
    tracks = json.loads((ASSETS / "listening/recordings.json").read_text())["tracks"]
    for key, track in tracks.items():
        yield key, "English", track["text"], "", ASSETS / f"listening/{key}.mp3"
    lessons = subprocess.check_output(["node", "-e", """
      global.window = globalThis;
      require('./chinese-data.js');
      require('./english-mandarin.js');
      const course = require('./chinese-core.js');
      console.log(JSON.stringify(['ar', 'en'].flatMap(t =>
        course.items(t).map(({id, zh, pinyin}) => [id, zh, pinyin]))));
    """], cwd=ROOT, text=True)
    for key, text, latin in json.loads(lessons):
        yield key, "Chinese", text, latin, ASSETS / f"chinese/{key}.mp3"


def compact(text):
    return "".join(c for c in unicodedata.normalize("NFC", text) if c.isalnum())


def tokenize(language, text, latin):
    pattern = r"[\u3400-\u9fff]" if language == "Chinese" else r"[a-zA-Z0-9]+(?:['’][a-zA-Z]+)*"
    words = re.findall(pattern, text)
    if compact("".join(words)) != compact(text):
        return [], []
    parts = PINYIN.get("".join(words), []) if language == "Chinese" else []
    if len(parts) != len(words) or "".join(parts) != compact(latin):
        parts = [""] * len(words)
    return words, parts


def decode(path, np):
    data = subprocess.check_output([
        "ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(path), "-ac", "1",
        "-ar", str(RATE), "-f", "f32le", "pipe:1"
    ])
    pcm = np.frombuffer(data, dtype="<f4").copy()
    if not len(pcm) or not np.isfinite(pcm).all() or np.max(np.abs(pcm)) < .001:
        raise ValueError(f"Empty or invalid reference: {path}")
    return pcm


def boundaries(aligner, language, words, pcm, np):
    # Preserve the written form, even if there are several spoken tokens.
    groups = [["five", "hundred"] if w == "500" else [w.replace("’", "'")] for w in words]
    tokens = [t for group in groups for t in group]
    prompt = " ".join(tokens)
    # Internal boundaries should follow the same phonetic events after a known
    # time shift. Two views in one batch keep CPU cost small for these clips.
    views = [(pcm, RATE), (np.pad(pcm, (PAD, PAD)), RATE)]
    outputs = aligner.align(audio=views, text=[prompt, prompt], language=[language] * 2)
    if len(outputs) != 2:
        return None
    spans = []
    for result, offset in zip(outputs, (0, PAD / RATE)):
        if [item.text for item in result] != tokens:
            return None
        ranges = np.array([(item.start_time, item.end_time) for item in result]) - offset
        if not np.isfinite(ranges).all() or np.any(ranges[:, 1] <= ranges[:, 0]):
            return None
        if np.any(ranges[:-1, 1] > ranges[1:, 0] + .001):
            return None
        position = 0
        merged = []
        for group in groups:
            merged.append([ranges[position, 0], ranges[position + len(group) - 1, 1]])
            position += len(group)
        spans.append(np.array(merged))
    original, shifted = spans
    jitter = np.abs(original.flatten()[1:-1] - shifted.flatten()[1:-1])
    if jitter.max() > .125 or jitter.mean() > .075:
        return None
    duration = len(pcm) / RATE
    if original[0, 0] < 0 or original[-1, 1] > duration + .05:
        return None
    original[-1, 1] = min(original[-1, 1], duration)
    # Reject tiny, silent or obviously partial alignments. Never synthesize
    # equal-duration spans when the acoustic evidence is weak.
    power = np.square(pcm)
    covered = 0.
    for start, end in original:
        if end - start < (.065 if language == "Chinese" else .045):
            return None
        region = power[round(start * RATE):round(end * RATE)]
        if not region.size or region.mean() < .005 * power.mean():
            return None
        covered += float(region.sum())
    if covered < .84 * float(power.sum()):
        return None
    return original.tolist()


def main():
    if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") == "self-hosted":
        raise SystemExit("Run on a GitHub-hosted runner.")
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    import numpy as np
    import torch
    from qwen_asr import Qwen3ForcedAligner

    torch.set_num_threads(min(4, os.cpu_count() or 2))
    aligner = Qwen3ForcedAligner.from_pretrained(
        "Qwen/Qwen3-ForcedAligner-0.6B", dtype=torch.float32,
        device_map="cpu", attn_implementation="eager",
    )
    data = {}
    for key, language, text, latin, path in catalogue():
        pcm = decode(path, np)
        words, readings = tokenize(language, text, latin)
        spans = boundaries(aligner, language, words, pcm, np) if len(words) > 1 else None
        if spans is None:
            print(f"{key} whole recording", flush=True)
            data[key] = [dict(word=text, start=0, end=round(len(pcm) / RATE, 3), latin=latin)]
        else:
            data[key] = [
                dict(word=w, start=round(s, 3), end=round(e, 3), latin=p)
                for w, p, (s, e) in zip(words, readings, spans, strict=True)
            ]

    for prefix in ("A", "C", "E"):
        group = [rows for key, rows in data.items() if key.startswith(prefix)]
        aligned = sum(len(rows) > 1 for rows in group)
        print(f"{prefix}: {aligned}/{len(group)} recordings with token timestamps", flush=True)
        if not aligned:
            raise RuntimeError(f"No token alignments generated for {prefix}")
    output = ASSETS / "voice/timing.js"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("window.VoiceTiming=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    main()
