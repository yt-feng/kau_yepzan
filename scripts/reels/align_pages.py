"""Derive caption breakpoints from cpfair/quran-align (CC BY 4.0).
Run with the public 2016-11-24 ZIP to rebuild the small checked-in index.
https://github.com/cpfair/quran-align/releases/tag/release-2016-11-24
"""
import hashlib,json,sys,zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def main(path):
    assert hashlib.sha256(Path(path).read_bytes()).hexdigest()=='5eeb045d8a7895208c94d2d7ec243567f8f550728835411527c4ffa1e789c9b7'
    data=json.loads(zipfile.ZipFile(path).read('Alafasy_128kbps.json'))
    segments={str(row['surah'])+':'+str(row['ayah']):row['segments'] for row in data}
    out={}
    for key,seq in segments.items():
        if not 2<=int(key.split(':')[0])<=77:continue
        ends=[]
        for a,b,start,end in seq:
            if b!=a+1 or a!=len(ends) or (ends and ends[-1]>=start):break
            ends.append(start)
        else:
            out[key]=ends
    (HERE/'breakpoints.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
    print(len(out),'monotonic word alignments')
if __name__=='__main__': main(sys.argv[1])
