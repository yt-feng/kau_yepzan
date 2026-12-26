#!/usr/bin/env python3
"""Choose at most one Mandarin study link using finalized page-level Web data.

Run from a trusted workflow with GSC_ACCESS_TOKEN. Only --apply changes the
selection. Rebuild with node scripts/build-guides.cjs in a separate step.
No measurements, queries, credentials or external text belong in the site.
"""
import argparse
from datetime import date, datetime, timedelta
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request
import xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / 'scripts/search-links.json'
ORIGIN = 'https://tiktalk.ac'
ENDPOINT = 'https://searchconsole.googleapis.com/webmasters/v3/sites/' + quote(ORIGIN+'/', safe='') + '/searchAnalytics/query'
ROUTES = r'/(ar|en)/(dictionary/([a-z-]+/)?|translate/|watch/[ce][0-9]{2}/)'
DAY = timedelta(days=1)
LIMIT = 25000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def targets():
    # Only existing canonical routes. The renderer independently looks up each
    # choice in its lesson catalog and generates the anchor in that language.
    allowed = set()
    for node in ET.parse(ROOT / 'sitemap.xml').findall('{*}url/{*}loc'):
        if not node.text or not node.text.startswith(ORIGIN + '/'):
            continue
        path = node.text[len(ORIGIN):]
        if re.fullmatch(ROUTES, path) and not path.startswith(('/ar/watch/e', '/en/watch/c')):
            allowed.add(path)
    if not allowed:
        raise ValueError
    return allowed


def request_rows(token, start, end, by_page):
    payload = dict(type='web', startDate=start.isoformat(), endDate=end.isoformat(),
                   dimensions=['date', 'page'] if by_page else ['date'],
                   dataState='final', rowLimit=LIMIT)
    if by_page:
        payload['dimensionFilterGroups'] = [dict(filters=[dict(
            dimension='page', operator='includingRegex',
            expression=r'^https://tiktalk\.ac' + ROUTES + '$')])]
    request = Request(ENDPOINT, data=json.dumps(payload).encode(), headers={
        'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    opener = build_opener(NoRedirect())
    for attempt in range(3):
        try:
            with opener.open(request, timeout=25) as response:
                data = json.load(response)
            if not isinstance(data, dict) or 'error' in data:
                raise ValueError
            rows = data.get('rows', [])
            # Both requests are bounded by the catalog size and date span.
            # Discard anything that could be a truncated response.
            if not isinstance(rows, list) or len(rows) >= LIMIT:
                raise ValueError
            return rows
        except HTTPError as error:
            if error.code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (OSError, HTTPException):
            if attempt == 2:
                raise
        time.sleep(2 ** (attempt + 1))


def observed(rows, last, allowed):
    pages = {}
    for row in rows:
        day, address = row['keys']
        offset = (last - date.fromisoformat(day)).days
        if not 0 <= offset < 56:
            raise ValueError
        path = address.removeprefix(ORIGIN)
        if address != ORIGIN + path or path not in allowed:
            continue
        clicks, impressions = row['clicks'], row['impressions']
        if any(type(n) not in (float, int) or int(n) != n for n in (clicks, impressions)):
            raise ValueError
        if not 0 <= clicks <= impressions:
            raise ValueError
        weeks = pages.setdefault(path, [{}, {}])
        period = weeks[offset // 28]
        if offset in period:
            raise ValueError
        period[offset] = (clicks, impressions)
    return pages


def count(period):
    # Require at least two weeks' worth of active dates in each 28-day
    # window, with real exposure in every week. Missing data never counts
    # as evidence of a drop.
    active = [d for d, (_, impressions) in period.items() if impressions]
    if len(active) < 14 or len({d // 7 for d in active}) < 4:
        return None
    impressions = sum(period[d][1] for d in active)
    if impressions < 100:
        return None
    return sum(period[d][0] for d in active), impressions


def select(state, today, allowed, query):
    target = state['target']
    updated = date.fromisoformat(state['updated']) if state['updated'] else None
    if set(state) != {'target', 'updated'} or (target is not None and (target not in allowed or not updated)):
        raise ValueError
    if updated and updated > today:
        raise ValueError
    dates = query(today - 63 * DAY, today - DAY, False)
    days = {date.fromisoformat(row['keys'][0]) for row in dates}
    if not days:
        return state
    last = max(days)
    if not 0 < (today - last).days <= 7 or any(last - i * DAY not in days for i in range(56)):
        return state
    # Freeze after any change, including a rollback, until both comparison
    # periods start strictly after it. Never swap languages in one release.
    first = last - 55 * DAY
    if updated and first <= updated:
        return state
    data = observed(query(first, last, True), last, allowed)
    candidates = []
    for path, periods in data.items():
        recent, prior = map(count, periods)
        if recent is None or prior is None:
            continue
        if target is not None:
            # Two full periods of near-zero clicks despite sustained exposure
            # retire the slot, never implying the link caused the decline.
            if path == target and max(prior[0], recent[0]) <= 1:
                return dict(target=None, updated=today.isoformat())
        elif min(prior[0], recent[0]) >= 5 and all(a >= b * 0.6 for a, b in zip(recent, prior)):
            # Rank on the weaker period, so a short spike cannot win.
            candidates.append((min(prior[0], recent[0]), min(prior[1], recent[1]), path))
    if candidates:
        return dict(target=max(candidates)[2], updated=today.isoformat())
    return state


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    token = os.environ.get('GSC_ACCESS_TOKEN')
    if not token or not token.isascii() or not token.isprintable() or ' ' in token:
        parser.error('A short-lived GSC_ACCESS_TOKEN is required.')
    try:
        today = datetime.now(ZoneInfo('America/Los_Angeles')).date()
        state = json.loads(STATE.read_text(encoding='utf-8'))
        plan = select(state, today, targets(), lambda *params: request_rows(token, *params))
        if plan == state:
            print('No change to the exercise link.')
        elif args.apply:
            STATE.write_text(json.dumps(plan, indent=2) + '\n', encoding='utf-8')
            print('Exercise selection updated. Rebuild the guides.')
        else:
            print('An exercise selection change is available.')
    except HTTPError as error:
        sys.exit('Search Console request failed (HTTP %d).' % error.code)
    except (OSError, HTTPException, ValueError, TypeError, AttributeError, KeyError,
            IndexError, OverflowError, ET.ParseError):
        sys.exit('Could not verify the exercise selection. No publication requested.')


if __name__ == '__main__':
    main()
