#!/usr/bin/env python3
"""Rebuild TikTalk's browser dictionary using Python 3 and curl.

Download the UTF-8 CC-CEDICT .txt.gz from
https://www.mdbg.net/chinese/dictionary?page=cedict
then run: python3 scripts/build_dictionary.py /path/to/cedict_1_0_ts_utf-8_mdbg.txt.gz
Pass --hsk /path/to/complete.min.json to build with both inputs locally.
The source release and checksums are recorded in assets/dictionary/NOTICE.txt.
Bump the words.txt query version in dictionary-core.js when publishing new data.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess


OUT = Path(__file__).resolve().parents[1] / "assets" / "dictionary"
HSK_REV = "7ac65bf1a6387d35f1ade478906172a19311c7f9"
HSK_SHA = "52d8e64ba65a6db4a38ea34302c6de5df53cdb5145254b25edcbf93b80676434"
HSK_URL = f"https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/{HSK_REV}/complete.min.json"
ROW = re.compile(r"(\S+) (\S+) \[(.+?)\] /(.+)/")
# Small, original additions for common classroom questions and requests.
SUPPLEMENT = """少冰 少冰 [shao3 bing1] /less ice (when ordering a drink)/
半糖 半糖 [ban4 tang2] /half sugar; half the usual sweetness/
全糖 全糖 [quan2 tang2] /full sugar; regular sweetness/
少糖 少糖 [shao3 tang2] /less sugar/
幾分糖 几分糖 [ji3 fen1 tang2] /how sweet (when ordering a drink)/
不辣 不辣 [bu4 la4] /not spicy/
橫著 横着 [heng2 zhe5] /horizontally; in landscape orientation/
豎著 竖着 [shu4 zhe5] /vertically; in portrait orientation/
往左 往左 [wang3 zuo3] /to the left/
往右 往右 [wang3 you4] /to the right/
地鐵口 地铁口 [di4 tie3 kou3] /subway entrance or exit/
多少錢 多少钱 [duo1 shao5 qian2] /how much does it cost?/
你好嗎 你好吗 [ni3 hao3 ma5] /how are you?/
大家好 大家好 [da4 jia1 hao3] /hello everyone/
謝謝你 谢谢你 [xie4 xie5 ni3] /thank you/
我愛你 我爱你 [wo3 ai4 ni3] /I love you/
一碗 一碗 [yi4 wan3] /a bowl of; one bowl/
兩碗 两碗 [liang3 wan3] /two bowls of/
一杯 一杯 [yi4 bei1] /a cup of; one glass of/
就好 就好 [jiu4 hao3] /will be fine; is enough/
一斤 一斤 [yi4 jin1] /one jin (500 g in mainland China)/
兩斤 两斤 [liang3 jin1] /two jin (1 kg in mainland China)/
塊錢 块钱 [kuai4 qian2] /yuan (in everyday speech)/
三點 三点 [san1 dian3] /three o'clock/
四點 四点 [si4 dian3] /four o'clock/
六點 六点 [liu4 dian3] /six o'clock/
一張 一张 [yi4 zhang1] /one (of a flat object, e.g. a photograph)/"""

# Prefer the everyday reading for ambiguous headwords. Keep every other sense.
READING = {
    "几个": "ji3 ge5", "给": "gei3", "好": "hao3", "还": "hai2", "要": "yao4",
    "吗": "ma5", "吧": "ba5", "几": "ji3", "一点": "yi1 dian3", "看": "kan4",
    "多少": "duo1 shao5", "干": "gan4", "个": "ge4", "行": "xing2", "当": "dang1",
    "那": "na4", "少": "shao3", "长": "chang2", "着": "zhe5", "见": "jian4",
    "听": "ting1", "重": "zhong4", "东西": "dong1 xi5", "上": "shang4", "了": "le5",
    "地": "di4", "只": "zhi3", "得": "de5", "的": "de5", "哪": "na3", "和": "he2",
    "都": "dou1", "为": "wei4", "很": "hen3", "挑": "tiao1", "教": "jiao1",
    "汤": "tang1", "便宜": "pian2 yi5", "绿": "lu:4", "说": "shuo1",
    "乐": "le4", "中国": "Zhong1 guo2", "再见": "zai4 jian4", "听见": "ting1 jian4",
}
# A tie-break for unmarked pinyin and for words with several common synonyms.
EVERYDAY = """你好 谢谢 再见 是 我 你 他 她 它 的 了 有 去 好 会 不 在 谁 还 也 就 都 那 到
说 要 来 吗 这 走 今天 明天 多少 几 看 喝 吃 水 苹果 牛肉面 奶茶 地铁 地铁站 辣椒
朋友 一 二 三 四 五 六 七 八 九 十 老师 汉语 早上好 再 中国 北京 茶 你好吗 谢谢你 便宜 绿 汤""".split()
PREFERENCE = {word: index for index, word in enumerate(EVERYDAY)}


def checksum(data):
    return hashlib.sha256(data).hexdigest()


def get_levels(path):
    if path:
        data = path.read_bytes()
    else:
        data = subprocess.check_output([
            "curl", "--fail", "--silent", "--show-error", "--max-time", "40",
            "--retry", "2", HSK_URL
        ])
    if checksum(data) != HSK_SHA:
        raise ValueError("The HSK snapshot does not match the pinned revision")
    return {w["s"]: int(level[1:]) for w in json.loads(data) for level in w["l"]
            if level.startswith("n")}


def ranking(row):
    simple, traditional, reading, _, level, meanings = row
    # Sort rare usages and cross-references after ordinary entries.
    variant = bool(re.match(r"(?:(?:archaic|old|unofficial) )?(?:variant of|used in|see )", meanings))
    secondary = reading != READING.get(simple, reading) or (
        reading[0].isupper() and (len(simple) == 1 or meanings.startswith(("surname ", "Apple ("))))
    return (variant, secondary, PREFERENCE.get(simple, 999), level or 8, len(simple), simple)


def parse(text, levels):
    source = [line for line in text.splitlines() if line and not line.startswith("#")]
    if len(source) != int(re.search(r"#! entries=(\d+)", text)[1]):
        raise ValueError("Incomplete CC-CEDICT download")
    rows = []
    seen = set()
    for index, line in enumerate(source + SUPPLEMENT.splitlines()):
        t, s, py, definitions = ROW.fullmatch(line).groups()
        if index >= len(source) and s in seen:
            continue
        seen.add(s)
        key = re.sub("[^a-z]", "", py.lower().replace("u:", "v"))
        rows.append((s, t if s != t else "", py, key, levels.get(s, 0), definitions))
    return sorted(rows, key=ranking), len(source)


def build(path, hsk):
    raw = path.read_bytes()
    if raw.startswith(b"\x1f\x8b"):
        raw = gzip.decompress(raw)
    text = raw.decode("utf-8-sig")
    rows, count = parse(text, get_levels(hsk))
    # Column order is shared with dictionary-core.js. Packed columns avoid a
    # separate JS object and array per entry on memory-limited phones.
    for row in rows:
        if any("\t" in str(field) or "\n" in str(field) for field in row):
            raise ValueError("Unexpected control character")
    columns = [("" if i == 4 else "\t").join(map(str, col))
               for i, col in enumerate(zip(*rows))]
    assert len(columns[4]) == len(rows)
    OUT.mkdir(parents=True, exist_ok=True)
    database = ("\n".join(columns) + "\n").encode("utf-8")
    (OUT / "words.txt").write_bytes(database)
    stamp = re.search(r"#! date=(\S+)", text)[1]
    mit = (OUT / "HSK-LICENSE.txt").read_text(encoding="utf-8")
    notice = f"""TikTalk Chinese–English dictionary

The dictionary data in words.txt is adapted from CC-CEDICT, maintained by
the CC-CEDICT community and published by MDBG.
CEDICT - Copyright (C) 1997, 1998 Paul Andrew Denisowski

Project and contributors   https://cc-cedict.org/wiki/
Source download            https://www.mdbg.net/chinese/dictionary?page=cedict
Source release             {stamp}
Uncompressed SHA-256       {checksum(raw)}
Source entries             {count:,}
TikTalk additions          {len(rows) - count:,}
Total entries              {len(rows):,}

Changes by TikTalk include additional classroom phrases, ranking, HSK tags,
pinyin search keys, a compact column format and tone marks in the reader.
The adapted dictionary is shared under the same Creative Commons
Attribution-ShareAlike 4.0 International license.
https://creativecommons.org/licenses/by-sa/4.0/
No endorsement by the original authors is implied.

HSK tags are a lookup aid, assigned by simplified headword using the
2021 levels (n1 through n7) in Complete HSK Vocabulary by Yanis Zafirópulos.
Level 7 covers levels 7–9. A tag need not apply to every sense of a word.
https://github.com/drkameleon/complete-hsk-vocabulary
Revision {HSK_REV}
Snapshot {HSK_SHA}

{mit}"""
    (OUT / "NOTICE.txt").write_bytes(notice.encode("utf-8"))
    print(f"{len(rows):,} entries, {sum(bool(row[4]) for row in rows):,} tagged, "
          f"{len(database):,} bytes, {len(gzip.compress(database, 6)):,} bytes gzip")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cedict", type=Path, help="CC-CEDICT .u8 or .txt.gz")
    parser.add_argument("--hsk", type=Path, help="Local copy of the pinned HSK metadata")
    args = parser.parse_args()
    build(args.cedict, args.hsk)
