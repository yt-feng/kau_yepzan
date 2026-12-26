"""On a hosted runner, verify verse decodes and record individual durations."""
import hashlib, json, re, zipfile, io, sys
from pathlib import Path
import av

def durations(path):
    z=zipfile.ZipFile(path)
    files={Path(k).name:k for k in z.namelist() if k.endswith('.mp3')}
    out={}
    for line in Path('assets/quran/Tanzil.txt').read_text().splitlines():
        if not re.match('[0-9]',line): continue
        s,n,t=line.split('|',2)
        if not (2<=int(s)<=77 or s==n=='1'): continue
        key=f'{int(s):03d}{int(n):03d}.mp3'
        data=z.read(files[key])
        with av.open(io.BytesIO(data),format='mp3') as container:
            count=0
            for frame in container.decode(audio=0):
                count+=frame.samples
                hz=frame.sample_rate
        assert 0.4 < count/hz < 600,key
        out.setdefault(s,[]).append([round(count*1000/hz),len(data),hashlib.sha256(data).hexdigest()])
        if n=='1': print(s,round(count/hz,3),len(data),flush=True)
    assert sum(map(len,out.values()))==5666
    Path('verses.lock.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
if __name__=='__main__': durations(sys.argv[1])
