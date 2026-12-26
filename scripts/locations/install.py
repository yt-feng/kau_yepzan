"""Install only the editorial selection from a GH Actions artifact directory. No transcoding."""
from pathlib import Path
import json, shutil, sys

HERE = Path(__file__).resolve().parent
MEDIA = HERE.parents[1] / 'assets/quran'

def install(folder):
    groups = json.loads((HERE/'selected.json').read_text())
    records = {}
    for report in sorted(folder.rglob('report-*.json')):
        for item in json.loads(report.read_text()):
            key = item['id']
            assert key not in records, key
            records[key] = (item, report.parent)
    lengths = {}
    for shots in groups.values():
        for ids in shots.values():
            for key in ids:
                item, parent = records[key]
                assert key not in lengths and item['seconds'] > 3, key
                assert (parent/(key+'.mp4')).stat().st_size == item['size']
                for ext in ('.mp4', '.jpg'):
                    shutil.copyfile(parent/(key+ext), MEDIA/(key+ext))
                lengths[key] = item['seconds']
    (HERE/'durations.json').write_text(json.dumps(lengths, indent=1)+'\n')
    print(len(lengths), 'original footage selections installed')

if __name__ == '__main__':
    install(Path(sys.argv[1]))
