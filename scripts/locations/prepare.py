"""Run only on hosted runners. Turn cleared location footage into silent vertical backgrounds."""
import json, math, os, re, subprocess, sys, tempfile
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image,ImageDraw,ImageFont
DATA=Path(__file__).with_name('sources.json')
OUT=Path('sights')
W,H=540,960

def run(*args):
    p=subprocess.run(list(map(str,args)),capture_output=True,text=True,timeout=200)
    if p.returncode:raise ValueError(p.stderr[-350:])
    return p.stdout

def probe(path):
    return json.loads(run('ffprobe','-v','error','-show_streams','-show_format','-of','json',path))

def ff(*args):
    run('ffmpeg','-hide_banner','-loglevel','error','-y','-nostdin','-filter_threads',1,*args)

def render(row,tmp):
    url=row['url']
    assert urlparse(url).hostname in ['videos.pexels.com','upload.wikimedia.org'] and url.startswith('https://')
    name=row['id']
    assert re.fullmatch('(?:px|wm)[0-9]+',name)
    raw=tmp/'input'
    run('curl','-fsSL','--proto','=https','--retry',2,'--retry-delay',2,'--max-time',60,'--max-filesize',550000000,url,'-o',raw)
    data=probe(raw)
    src=next(s for s in data['streams'] if s['codec_type']=='video')
    seconds=float(data['format']['duration'])
    if not math.isfinite(seconds) or seconds<4:raise ValueError('too brief')
    length=min(row.get('seconds',14),seconds-.25)
    begin=row.get('start',min(3,(seconds-length)*.4))
    center=row.get('crop',.5)
    dest=OUT/(name+'.mp4')
    filters=f'fps=24,scale={W}:{H}:force_original_aspect_ratio=increase:force_divisible_by=2,crop={W}:{H}:(iw-ow)*{center}:(ih-oh)/2,setsar=1,eq=brightness=-0.035:saturation=0.91:contrast=1.025,format=yuv420p'
    ff('-ss',begin,'-threads',2,'-i',raw,'-t',length,'-vf',filters,'-map','0:v:0','-an','-map_metadata','-1',
       '-c:v','libx264','-preset','fast','-crf',24,'-maxrate','960k','-bufsize','1600k','-g',48,
       '-threads',2,'-movflags','+faststart','-metadata','artist='+row['author'],'-metadata','comment='+row['license']+' '+row['page'],dest)
    check=probe(dest)
    assert len(check['streams'])==1
    v=check['streams'][0]
    duration=float(v['duration'])
    assert v['codec_name']=='h264' and v['width']==W and v['height']==H and abs(duration-length)<.25
    ff('-xerror','-threads',2,'-i',dest,'-f','null','-')
    ff('-i',dest,'-frames:v',1,'-q:v',3,OUT/(name+'.jpg'))
    for j,t in enumerate((.04,.50,.94)):
        ff('-ss',duration*t,'-i',dest,'-vf','scale=105:186','-frames:v',1,tmp/f'{j}.png')
    return {'id':name,'seconds':round(duration,3),'size':dest.stat().st_size,'start':round(begin,3),'input':[src['width'],src['height'],seconds]}

def main(i):
    OUT.mkdir(exist_ok=True)
    rows=json.loads(DATA.read_text())[i::10]
    sheet=Image.new('RGB',(3*328,math.ceil(len(rows)/3)*218),'#101a22')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',15)
    result=[]
    for j,row in enumerate(rows):
        print(row['id'],row['place'],flush=True)
        x,y=j%3*328,j//3*218
        draw.text((x+2,y+1),row['id']+'   '+row['place'],fill='#fafafa',font=font)
        with tempfile.TemporaryDirectory() as d:
            try:
                entry=render(row,Path(d))
                for k in range(3):
                    sheet.paste(Image.open(Path(d)/f'{k}.png'),(x+k*106,y+23))
                result.append(entry)
            except Exception as err:
                print('Excluded',row['id'],str(err)[:280],flush=True)
                for ext in ['mp4','jpg']:(OUT/(row['id']+'.'+ext)).unlink(missing_ok=True)
    (OUT/f'report-{i}.json').write_text(json.dumps(result,indent=1))
    sheet.save(OUT/f'proof-{i}.jpg',quality=93)
    print(len(result),'verified scenes',flush=True)
if __name__=='__main__':main(int(sys.argv[1]))
