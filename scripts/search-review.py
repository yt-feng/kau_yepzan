#!/usr/bin/env python3
"""Review private tiktalk.ac Search Console page exports offline (Python 3.9+).

Use final Web data with identical filters. --window and --previous-window
declare the complete, inclusive Pacific dates of each export. --ai is a
separate generative search page export for the current dates only.
"""
import argparse
from contextlib import contextmanager
from io import TextIOWrapper
from zipfile import ZipFile, BadZipFile, is_zipfile
import csv
from dataclasses import dataclass
from datetime import date, datetime
from math import isfinite, sqrt
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
from urllib.parse import quote, urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://tiktalk.ac'
HEADERS = {
    'page': 'top pages|pages|url|热门网页|热门页面|网页|页面|熱門網頁|網頁|أهم الصفحات|الصفحة',
    'date': 'dates|日期|التاريخ',
    'clicks': 'total clicks|点击次数|点击量|总点击次数|總點擊次數|點擊次數|النقرات|عدد النقرات',
    'impressions': 'total impressions|展示次数|展示量|总展示次数|曝光次数|曝光次數|مرات الظهور',
    'position': 'average position|avg. position|排名|平均排名|排名位置|平均排名位置|الموضع|متوسط الموضع',
    'ctr': 'average ctr|点击率|平均点击率|點閱率|نسبة النقر إلى الظهور',
}
ALIASES = {h: k for k, names in HEADERS.items() for h in names.split('|')}
CHECKS = {
    'dictionary': '对照该页查询，核对词义、拼音与例句是否直接回答问题，再试一次查词。',
    'translate': '核对查询中的语言方向、首屏示例和实际译文，再试一次翻译。',
    'watch': '在视频索引报告核对播放器、缩略图与抓取结果，再试一次播放及跟读。',
    'mandarin': '将真实问法与场景对话对照，检查对应词条和视频入口，再试一次练习。',
    'other': '核对规范网址和页面语言，检查首屏内容与实际查询是否一致。',
}
GROUPS = [f'/{lang}/{section}/' for section in CHECKS if section != 'other'
          for lang in ('ar', 'en')] + ['其他']


@dataclass
class Metrics:
    clicks: int = 0
    impressions: int = 0
    ranked: int = 0
    weighted: float = 0.0

    def add(self, m):
        self.clicks += m.clicks
        self.impressions += m.impressions
        self.ranked += m.ranked
        self.weighted += m.weighted

    def interval(self):
        # Wilson interval for a descriptive CTR screen, never a causal claim.
        n = self.impressions
        if not n or self.clicks > n:
            return None
        p, z = self.clicks / n, 1.96
        center = p + z*z / (2*n)
        half = z * sqrt((p*(1-p) + z*z / (4*n)) / n)
        scale = 1 + z*z / n
        return max(0, (center-half)/scale), min(1, (center+half)/scale)


def iso_day(value):
    day = date.fromisoformat(value)
    if day.isoformat() != value:
        raise ValueError
    return day


def period(values):
    try:
        start, end = map(iso_day, values)
        if start <= end < datetime.now(ZoneInfo('America/Los_Angeles')).date():
            return start, end
    except ValueError:
        pass
    raise ValueError('请按 YYYY-MM-DD 填写已结束的完整窗口，日期按太平洋时间计算。')


def count(value):
    value = re.sub(r'\.0+$', '', value)
    if not re.fullmatch(r'\d+|\d{1,3}(?:[,٬]\d{3})+', value):
        raise ValueError
    return int(value.replace(',', '').replace('٬', ''))


def clean_path(value):
    parts = urlsplit(value)
    if not (value.startswith('/') and not value.startswith('//') or
            parts.scheme == 'https' and parts.netloc.casefold() == 'tiktalk.ac'):
        raise ValueError
    if '\\' in parts.path or '..' in parts.path.split('/'):
        raise ValueError
    return quote(parts.path or '/', safe='/%-._~')


@contextmanager
def page_export(source):
    """Read only the Pages CSV from a Search Console download without extracting it."""
    if not is_zipfile(source):
        with source.open(encoding='utf-8-sig', newline='') as f:
            yield f
        return
    with ZipFile(source) as archive:
        options = [m for m in archive.infolist() if Path(m.filename).name.casefold() in {
            'pages.csv', '网页.csv', '页面.csv', '網頁.csv', 'الصفحات.csv'}]
        if len(options) != 1 or options[0].file_size > 16 * 1024 * 1024 or options[0].flag_bits & 1:
            raise ValueError('请提供包含唯一 Pages.csv 的原始导出，或单独的网页表 CSV。')
        with archive.open(options[0]) as stream, TextIOWrapper(stream, encoding='utf-8-sig', newline='') as f:
            yield f


def read_pages(source, window, label, ai=False):
    pages, seen, days = {}, set(), set()
    with page_export(source) as f:
        header = f.readline()
        if not header.strip():
            raise ValueError(f'{label}缺少表头，无法验证数据。')
        dialect = csv.Sniffer().sniff(header, delimiters=',;\t')
        f.seek(0)
        reader = csv.reader(f, dialect, strict=True)
        keys = [h.strip().casefold() for h in next(reader)]
        keys = [ALIASES.get(h, h) for h in keys]
        if (set(keys) - HEADERS.keys() or len(set(keys)) != len(keys) or
                not {'page', 'clicks', 'impressions'} <= set(keys) or ai and 'position' in keys):
            raise ValueError(f'{label}请使用按页表。必填 Page、Clicks、Impressions，可选 CTR、Date、非生成式排名 Position。')
        for fields in reader:
            if not fields:
                continue
            try:
                if len(fields) != len(keys):
                    raise ValueError
                row = dict(zip(keys, (s.strip() for s in fields)))
                day = iso_day(row['date']) if 'date' in keys else None
                if day and not window[0] <= day <= window[1]:
                    raise ValueError
                key = (day, row['page'])
                if key in seen:
                    raise ValueError
                seen.add(key)
                days.add(day)
                path = clean_path(row['page'])
                c, i = count(row['clicks']), count(row['impressions'])
                if c and not i:
                    raise ValueError
                m = Metrics(c, i)
                position = row.get('position', '')
                if position not in ('', '-', '—', '~'):
                    pos = float(position.replace(',', '.').replace('٫', '.'))
                    if not isfinite(pos) or pos < 0:
                        raise ValueError
                    if pos:
                        m.ranked, m.weighted = i, i * pos
                pages.setdefault(path, Metrics()).add(m)
            except (ValueError, OverflowError):
                raise ValueError(f'{label}第 {reader.line_num} 行无效，请核对本站网址、重复行、日期和指标。') from None
        if pages and 'date' in keys and len(days) != (window[1] - window[0]).days + 1:
            raise ValueError(f'{label}缺少日期，请使用完整窗口。')
    return pages


def grouped(pages):
    groups = {g: [] for g in GROUPS}
    for path in pages:
        key = next((g for g in GROUPS[:-1] if (path + '/').startswith(g)), '其他')
        groups[key].append(path)
    return groups


def summary_table(pages, previous=None, ai=False):
    if not pages:
        return ['无可用页面行，不能推断为零。']
    columns = ['路径', '页数', '点击', '展示', 'CTR']
    if not ai:
        columns.append('平均排名')
    if previous:
        columns.extend(['共同页数', '共同页点击变化', '共同页展示变化'])
    rows = ['| ' + ' | '.join(columns) + ' |', '|---|' + '---:|' * (len(columns)-1)]
    for name, paths in grouped(pages).items():
        if not paths:
            rows.append(f'| {name} |' + ' — |' * (len(columns)-1))
            continue
        m = Metrics()
        for p in paths:
            m.add(pages[p])
        row = [name, str(len(paths)), str(m.clicks), str(m.impressions),
               f'{m.clicks/m.impressions:.2%}' if m.impressions else '—']
        if not ai:
            row.append(f'{m.weighted/m.ranked:.2f}' if m.ranked == m.impressions > 0 else '—')
        if previous:
            both = [p for p in paths if p in previous and pages[p].impressions and previous[p].impressions]
            clicks = sum(pages[p].clicks - previous[p].clicks for p in both)
            impressions = sum(pages[p].impressions - previous[p].impressions for p in both)
            row.extend([str(len(both)), f'{clicks:+d}', f'{impressions:+d}'] if both else ['—']*3)
        rows.append('| ' + ' | '.join(row) + ' |')
    return rows


def focus(pages, old):
    lines = []
    for name, paths in grouped(pages).items():
        choices = []
        for path in paths:
            now = pages[path]
            if not now.impressions:
                continue
            then = old.get(path)
            before, after = then and then.interval(), now.interval()
            decline = bool(before and after and after[1] < before[0])
            choices.append((decline, now.clicks == 0, now.impressions, path))
        if not choices:
            continue
        decline, _, _, path = max(choices)
        now, then = pages[path], old.get(path)
        detail = f'本期点击/展示 {now.clicks}/{now.impressions}'
        if then and then.impressions:
            detail += f'，上期 {then.clicks}/{then.impressions}'
        if now.interval():
            lo, hi = now.interval()
            detail += f'，本期 CTR 区间 {lo:.2%}–{hi:.2%}'
        if then and then.interval():
            lo, hi = then.interval()
            detail += f'，上期区间 {lo:.2%}–{hi:.2%}'
        label = '优先核查' if decline else '继续观察'
        section = name.split('/')[2] if name != '其他' else 'other'
        lines.append(f'- **{label}** <{SITE}{path}>。{detail}。{CHECKS[section]}')
    return lines or ['暂无有展示的页面可筛选。先核对导出、站点地图和 URL 检查结果。']


def report(now, old, ai, current, previous):
    lines = ['# tiktalk.ac 搜索复盘（私有）', '',
             '仅统计导出行，无法代表整个资源。按路径合并参数和片段不同的网址。缺行或指标不可用记为 —。',
             '日期含首尾，按太平洋时间计算。无日期列时窗口依赖采集者声明，须确认数据已完整且各期筛选相同。',
             '', f'## 本期 Web · {current[0]} 至 {current[1]}', '', *summary_table(now, old)]
    if previous:
        lines += ['', f'## 上期 Web · {previous[0]} 至 {previous[1]}', '', *summary_table(old)]
        if now and old:
            lines += ['', f'仅本期出现 {len(now.keys()-old.keys())} 页，仅上期出现 {len(old.keys()-now.keys())} 页。'
                      '变化只计两期均有展示的共同页，缺行不能推断为新增或流失。']
    lines += ['', '## 本期复核候选', '',
              '每组先取同页 CTR 当前区间低于上期且两区间不重叠的页面，其次取零点击页，同级按展示量排序，最多一页。',
              '区间按 Wilson 95% 估算，仅作筛选。重复展示、设备和排名变化均会影响结果。小样本先观察，不能据此归因。',
              '', *focus(now, old), '',
              '先按国家、设备、排名和搜索形态检查同页查询，再决定是否只改一处。下个等长完整窗口复查该页及未改页面的点击和实际使用。']
    lines += ['', '## 本期生成式搜索', '', '单独列出 Web 中的生成式子集，不与 Web 相加。']
    if ai is None:
        lines += ['', '未提供生成式导出，表现未知。']
    else:
        lines += ['', *summary_table(ai, ai=True)]
        for p in sorted(ai, key=lambda p: (-ai[p].impressions, p))[:5]:
            if ai[p].impressions:
                lines.append(f'\n- <{SITE}{p}>，点击/展示 {ai[p].clicks}/{ai[p].impressions}。')
    return '\n'.join(lines) + '\n'


def save(path, body, inputs):
    target = path.parent.resolve() / path.name
    if (target.suffix.lower() != '.md' or target.is_symlink() or
            ROOT in target.parents and ROOT / '.artifacts' not in target.parents or
            target in [p.resolve() for p in inputs if p]):
        raise ValueError('请将 .md 报告写入仓库外或 .artifacts 目录，勿覆盖输入文件。')
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=target.parent, mode='w', encoding='utf-8', delete=False) as f:
        temp = Path(f.name)
        try:
            f.write(body)
            f.close()
            temp.replace(target)
        finally:
            temp.unlink(missing_ok=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--current', type=Path, required=True)
    p.add_argument('--window', nargs=2, required=True, metavar=('START', 'END'))
    p.add_argument('--previous', type=Path)
    p.add_argument('--previous-window', nargs=2, metavar=('START', 'END'))
    p.add_argument('--ai', type=Path)
    p.add_argument('--output', type=Path, help='Private .md file. Defaults to stdout.')
    args = p.parse_args()
    try:
        current = period(args.window)
        previous = period(args.previous_window) if args.previous_window else None
        if bool(args.previous) != bool(previous) or previous and (
                previous[1] >= current[0] or previous[1]-previous[0] != current[1]-current[0]):
            p.error('比较需同时指定 --previous 与 --previous-window，上一期须在本期前结束且等长。')
        now = read_pages(args.current, current, '本期')
        old = read_pages(args.previous, previous, '上期') if previous else {}
        ai = read_pages(args.ai, current, '生成式', ai=True) if args.ai else None
        body = report(now, old, ai, current, previous)
        if args.output:
            save(args.output, body, [args.current, args.previous, args.ai])
        else:
            print(body, end='')
    except (OSError, UnicodeError, csv.Error, BadZipFile, NotImplementedError):
        p.error('读写失败，请核对文件权限、UTF-8 编码、CSV 分隔符和 ZIP 格式。')
    except ValueError as exc:
        p.error(str(exc))


if __name__ == '__main__':
    main()
