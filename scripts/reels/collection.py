"""Extend the original feed with the complete verse-by-verse Alafasy library."""
import collections, json, math, re
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
def read(name):return json.loads((HERE/name).read_text())
scenes='mina courtyard lantern harbor palms terraces peaks forest aurora garden village coast'.split()
art={
 'family':'village lantern courtyard','calm':'coast forest garden','prayer':'courtyard madinah lantern',
 'worship':'courtyard makkah madinah','pilgrimage':'mina makkah','weather':'rain peaks coast',
 'trust':'harbor peaks dawn','travel':'harbor dunes mina coast','gratitude':'terraces garden palms',
 'creation':'aurora peaks forest coast','learning':'lantern courtyard dawn','provision':'terraces palms harbor',
 'meals':'palms terraces','morning':'dawn terraces','sleep':'lantern night village',
 'night':'night aurora village','evening':'village dusk','mercy':'rain garden coast',
 'protection':'lantern peaks courtyard','guidance':'coast aurora dawn','faith':'courtyard mina peaks',
 'stories':'dunes palms harbor','patience':'peaks forest terraces','revelation':'aurora lantern night',
 'forgiveness':'rain dawn garden','remembrance':'madinah courtyard dawn','paradise':'garden palms forest',
 'hardship':'peaks dunes coast','kindness':'garden village palms','blessing':'terraces garden village',
 'praise':'dawn courtyard madinah','deeds':'terraces village harbor'
}
terms=[row.split('|') for row in (HERE/'lexicon.tsv').read_text().splitlines() if row and row[0]!='#']
def topic(text,k,n):
    tokens=set(re.sub('[\u064b-\u0652\u0670]','',text).split())
    for forms,tag,en,zh,ar in terms:
        if tokens.intersection(forms.split()):return tag,[en,zh,ar]
    return 'recitation',['Read along','逐句跟读','تابع التلاوة']

def paginate(c,seq):
    # Keep a verse intact as a single cue. Display pages are a second, reversible index.
    if len(c['ar'])<=88:return
    words=c['ar'].split(' ')
    breaks=[0]
    for i in range(1,len(words)):
        if len(' '.join(words[breaks[-1]:i+1]))>78:breaks.append(i)
    if len(breaks)>1 and len(words)-breaks[-1]<=2 and breaks[-1]-breaks[-2]>=5:breaks[-1]-=2
    ms=round((c['end']-c['start'])*1000)
    exact=seq and len(words)==len(seq) and seq[-1]<ms and all(seq[i]<ms-300 for i in breaks[1:])
    if not exact:c['estimated']=True
    at=lambda i:0 if not i else seq[i] if exact else round(ms*i/len(words))
    c['pages']=[[round(c['start']+at(i)/1000,3),' '.join(words[i:j])] for i,j in zip(breaks,breaks[1:]+[len(words)])]
    assert ' '.join(text for _,text in c['pages'])==c['ar']
    assert all(c['start']<=a<b<=c['end'] for (a,_),(b,_) in zip(c['pages'],c['pages'][1:]+[[c['end'],None]]))

def grouped(s,cues,features,topics):
    named={row['first']:row for row in features}
    taken=set()
    for v in features:
        for n in range(v['first'],v['last']+1):
            assert n not in taken and n in cues,(s,n)
            taken.add(n)
    first=1
    last_scene=None
    while first<=len(cues):
        f=named.get(first)
        if f:
            last=f['last']
            tags=f['tags']
            for n in range(first,last+1):
                cues[n]['hint']=f['hint']
                cues[n]['theme']=True
        else:
            # Group contiguous short verses up to a natural verse boundary.
            last=first
            while last<len(cues) and last-first<5 and last+1 not in named:
                current=cues[last]['end']-cues[first]['start']
                after=cues[last+1]['end']-cues[first]['start']
                if current>=23 or after>42 and current>=7:break
                last+=1
            tags=list(dict.fromkeys(topics[n] for n in range(first,last+1) if topics[n]!='recitation'))[:3] or ['recitation']
        key=f'{s}-{first}-{last}'
        choices=art[tags[0]].split() if tags[0] in art else scenes
        opts=[x for x in choices if x!=last_scene] or choices
        scene=opts[(int(s)*13+first*17+last*7)%len(opts)]
        scene={'24-35-35':'lantern','24-43-43':'rain','30-17-18':'dusk','2-255-255':'aurora',
               '18-28-28':'courtyard','55-19-20':'coast','31-14-14':'village','13-28-28':'garden'}.get(key,scene)
        last_scene=scene
        r=dict(key=key,id=s,first=first,last=last,scene=scene)
        if f:r['featured']=True
        yield r,tags
        first=last+1

def expand(verses,extra,reels):
    files=read('verses.lock.json')
    points=read('breakpoints.json')
    titles=read('titles114.json')
    features=collections.defaultdict(list)
    for f in read('highlights114.json'):features[str(f['id'])].append(f)
    tags={}
    assert set(features)==set(titles)==set(map(str,range(2,78)))
    for s,title in titles.items():
        cues=[]; cursor=0; topics={}
        assert len(verses[s])==len(files[s])
        for n,text in enumerate(verses[s],1):
            if n==1 and s!='9':
                opening,text=text.split(' ',4)[:4],text.split(' ',4)[4]
                cursor=files['1'][0][0]
                assert ' '.join(opening)==verses['1'][0]
                cues.append(dict(n=0,start=0,end=cursor/1000,ar=' '.join(opening),hint=['In Allah’s name','奉真主之名','البسملة']))
            ms=files[s][n-1][0]
            topics[n],hint=topic(text,s,n)
            c=dict(n=n,start=cursor/1000,end=(cursor+ms)/1000,ar=text,hint=hint)
            paginate(c,points.get(f'{s}:{n}'))
            cues.append(c); cursor+=ms
        extra.append(dict(id=s,kind='surah',title=title,verseFiles=True,source='Mishary Rashid Alafasy · EveryAyah',
           audio=f'https://everyayah.com/data/Alafasy_128kbps/{int(s):03d}001.mp3',cues=cues))
        for reel,keys in grouped(s,{c['n']:c for c in cues if c['n']},features[s],topics):
            reels.append(reel); tags[reel['key']]=keys
    assert len(tags)==len(set(tags)) and all(set(r['tags']) for a in features.values() for r in a)
    # Both the standalone profile data and the portable backup validator need these stable keys.
    def update(path,start,end,block):
        target=ROOT/path
        before,after=target.read_text().split(start)
        _,after=after.split(end,1)
        target.write_text(before+start+'\n'+block+'\n  '+end+after)
    update('quran-topics.js','// BEGIN EXTENDED TAGS','// END EXTENDED TAGS',
        '  Object.assign(tags,'+json.dumps(tags,separators=(',',':'))+');')
    update('journey-transfer.js','// BEGIN EXTENDED KEYS','// END EXTENDED KEYS',
        '  const extended = new Set(\''+' '.join([*titles,*tags])+'\'.split(\' \'));')
