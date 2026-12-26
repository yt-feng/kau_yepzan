"""Read back the deployed player and selected files on a hosted runner."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
import json
import re
import time

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://tiktalk.ac/'

def verify(path):
    data = (ROOT/path).read_bytes()
    for attempt in range(3):
        try:
            with urlopen(SITE+path+'?v=verify-'+str(attempt),timeout=22) as res:
                if res.status != 200 or res.read() != data:
                    raise ValueError(path+' content differs')
                if path.endswith('.mp4') and res.headers.get_content_type()!='video/mp4':
                    raise ValueError(path+' content type')
                return len(data)
        except Exception:
            if attempt==2: raise
            time.sleep(4*(attempt+1))

def main():
    for name in ['quran.html','quran-reels.js','quran-sights.js','quran.js','quran-picks.js','quran.css']:
        print(name,verify(name),'bytes match origin')
    ids = json.loads((ROOT/'scripts/locations/durations.json').read_text())
    assert all(re.fullmatch(r'(?:px|wm)[0-9]+',key) for key in ids)
    files = ['assets/quran/'+key+ext for key in ids for ext in ['.mp4','.jpg']]
    with ThreadPoolExecutor(max_workers=4) as pool:
        total = sum(pool.map(verify, files))
    print(len(ids),'films and posters,',total,'bytes match origin')

if __name__=='__main__': main()
