"""Assign a stable first shot for each shared clip, poster and exported film."""
import collections
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]/'locations'

def read(name):
    return json.loads((HERE/name).read_text(encoding='utf8'))

def locations():
    source = {x['id']:x for x in read('sources.json')}
    lengths = read('durations.json')
    result = {}
    for place, groups in read('selected.json').items():
        for group, keys in groups.items():
            for key in keys:
                assert key not in result
                row = source[key]
                shot = {k:row[k] for k in ('author','page','license','licenseUrl')}
                if key.startswith('wm'):
                    shot['title'] = row['page'].split('File:')[1].replace('_',' ').rsplit('.',1)[0]
                result[key] = dict(shot, place=place, group=group, seconds=lengths[key])
    assert len({x['page'] for x in result.values()})==len(result)==len(lengths)
    return result

# Match named passages and pilgrim supplications to their subject. "hajj" groups
# pilgrimage imagery including Umrah, not a claim about a particular Hajj date.
PINS = {
    '97-1-5':'wm66096644', '1-1-4':'px38255864', '1-5-7':'px13348531', '2-125-125':'px36592373',
    '2-127-127':'px35189233', '2-144-144':'px35170561', '2-158-158':'px35155729',
    '2-196-196':'px35282058', '2-198-198':'px35424177', '3-96-96':'px29107904',
    '3-97-97':'px35110846', '22-26-27':'wm69578526', '22-28-28':'px5798349',
    '22-29-30':'px35073303', '22-37-37':'px35216043', '48-27-27':'px20710425',
    '106-1-4':'px41070642', 'OD-233':'px34444591', 'OD-235':'px34683762',
    'OD-021':'px19538569','OD-022':'px35266344','OD-105':'px5798362',
    'OD-001':'px18752465','OD-017':'px36503838','OD-097':'px35155718',
    '112-1-4':'px3688117','113-1-5':'px35940331','114-1-6':'px18776008'
}
# Preserve a set of thematic illustrations and existing lesson covers.
ART = set('94-5-6 93-1-3 OD-121 OD-193 OD-168 OD-171 OD-172 24-35-35 24-43-43 30-17-18 2-255-255 55-19-23 31-14-14 13-28-29'.split())

def assign(reels, catalog, media):
    sights = locations()
    for key in sights:
        for ext in ('.jpg','.mp4'):
            assert (media/(key+ext)).stat().st_size > 0, key
    keys = {r['key'] for r in reels}
    assert PINS.keys() <= keys and ART <= keys and set(PINS.values()) <= sights.keys()
    cues = {(x['id'],c['n']):c for x in catalog for c in x['cues']}
    for reel, shot in PINS.items():
        sights[shot]['reel'] = reel
    usage = collections.Counter()
    recent = []
    art = {r['scene'] for r in reels}
    for r in reels:
        key, old = r['key'], r['scene']
        seed = int(hashlib.sha256(key.encode()).hexdigest()[:12],16)
        if key in PINS:
            scene = PINS[key]
        elif key in ART or (seed%100 < 18 and old not in recent[-8:]):
            scene = old
        else:
            seconds = cues[r['id'],r['last']]['end'] - cues[r['id'],r['first']]['start']
            previous = sights.get(recent[-1],{}).get('group') if recent else None
            # Balance exposure across the entire collection. Prefer longer takes on
            # long passages and match night or twilight when the old art specified it.
            pool = [k for k,v in sights.items() if k not in recent[-24:] and v['group']!=previous]
            if old in ('night','dusk','dawn'):
                groups = {'night':('haram-night','nabawi-night'),'dusk':('haram-twilight','skyline'),
                          'dawn':('canopies','green-dome','skyline')}[old]
                matching = [k for k in pool if sights[k]['group'] in groups]
                if matching: pool = matching
            def cost(k):
                return usage[k] + (seconds>15 and sights[k]['seconds']<7)*9
            lowest = min(map(cost,pool))
            options = [k for k in pool if cost(k)<=lowest+2]
            scene = options[seed%len(options)]
        r['scene'] = scene
        recent.append(scene)
        usage[scene] += 1
    assert set(usage)==art|set(sights), art-set(usage)
    return sights
