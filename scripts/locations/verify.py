"""Check published player files, videos and posters over HTTPS without decoding media."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import re
import subprocess
import time

ROOT = Path(__file__).resolve().parents[2]
SITE = 'https://tiktalk.ac/'

def verify(path):
    data = (ROOT/path).read_bytes()
    # Cloudflare rewrites the contact email and appends a script in the footer.
    # Compare the whole document head and main player, including script versions.
    if path=='quran.html':
        data=data[:data.index(b'</main>')+7]
    for attempt in range(3):
        url = SITE+path
        if attempt: url += '?v=verify-'+str(attempt)
        req = subprocess.run(['curl','-fsS','--proto','=https','--max-time','30',
          '--user-agent','TikTalk-Release-Verification/1.0 (+https://tiktalk.ac)',
          '--write-out','%{stderr}%{http_code} %{content_type}',url],capture_output=True)
        info = req.stderr.decode().strip()
        if req.returncode==0 and info.startswith('200 '):
            same = req.stdout.startswith(data) if path=='quran.html' else req.stdout==data
            if same and (not path.endswith('.mp4') or 'video/mp4' in info):
                return len(data)
            info += ' content differs'
        if '403' in info or attempt==2:
            raise ValueError(f'{path}: {info}')
        time.sleep(3*(attempt+1))

def main():
    for name in ['quran.html','quran-reels.js','quran-sights.js','quran.js','quran-picks.js','quran.css']:
        print(name,verify(name),'bytes match origin',flush=True)
    ids = json.loads((ROOT/'scripts/locations/durations.json').read_text())
    assert all(re.fullmatch(r'(?:px|wm)[0-9]+',key) for key in ids)
    files = ['assets/quran/'+key+ext for key in ids for ext in ['.mp4','.jpg']]
    with ThreadPoolExecutor(max_workers=4) as pool:
        total = sum(pool.map(verify, files))
    print(len(ids),'films and posters,',total,'bytes match origin')

if __name__=='__main__': main()
