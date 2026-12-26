"""Make local copies from the pinned Commons Murattal recordings."""
from pathlib import Path
import argparse, concurrent.futures, hashlib, json, subprocess, tempfile

HERE=Path(__file__).resolve().parent
MEDIA=HERE.parents[1]/'assets/quran'

def encode(entry,cache):
    name=f"{int(entry['id']):03d}.mp3"
    raw=cache/name
    if not raw.exists():
        subprocess.run(['curl','-fsSL','--retry','3','-o',str(raw)+'.part',entry['url']],check=True)
        Path(str(raw)+'.part').replace(raw)
    if entry['license']!='CC0' or hashlib.sha1(raw.read_bytes()).hexdigest()!=entry['sha1']:
        raise ValueError(f"Unverified audio {raw}")
    final=MEDIA/('AA-'+name)
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',str(raw),'-map','0:a:0','-map_metadata','-1',
        '-ac','1','-ar','32000','-b:a','80k','-metadata','artist=Aaqib Azeez','-metadata','copyright=CC0',str(final)],check=True)
    print(final.name,final.stat().st_size,flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=Path(tempfile.gettempdir())/'tiktalk-murattal')
    args=parser.parse_args()
    args.cache.mkdir(exist_ok=True,parents=True)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda entry:encode(entry,args.cache),json.loads((HERE/'audio.json').read_text()).values()))
