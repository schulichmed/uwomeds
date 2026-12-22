"""Turn a public Google Calendar (.ics) into SQL that adds its events to the site calendar.

Run by .github/workflows/calendar-import.yml, first for the old site's "Hippo General Events"
calendar (Noor, 2026-12-22). Recurring events are expanded. The (L) / (W) / (B) title prefix
the old calendar used sets the campus and is dropped from the title. Descriptions come across as
plain text (Noor, 2026-12-22). Safe to re-run: an event with the
same title and start time is skipped.
Usage: python calendar-import-sql.py <calendar.ics> <since YYYY-MM-DD> <until YYYY-MM-DD> > import.sql
"""
import re
import sys
from datetime import date, datetime, time, timedelta, timezone

import icalendar
import recurring_ical_events
from zoneinfo import ZoneInfo

TORONTO = ZoneInfo('America/Toronto')
PREFIX = re.compile(r'^\s*\((L|W|B)\)\s*', re.I)


def q(s: str, n: int) -> str:
    return "'" + s.strip()[:n].replace("'", "''") + "'"


def as_dt(v):
    v = v.dt if hasattr(v, 'dt') else v
    if isinstance(v, datetime):
        return v if v.tzinfo else v.replace(tzinfo=TORONTO)
    return datetime.combine(v, time(0), TORONTO)


def main() -> None:
    sys.stdout.reconfigure(encoding='utf-8')
    path, since, until = sys.argv[1:4]
    cal = icalendar.Calendar.from_ical(open(path, 'rb').read())
    events = recurring_ical_events.of(cal).between(date.fromisoformat(since), date.fromisoformat(until))
    out = ['begin;']
    n = 0
    for ev in events:
        if str(ev.get('STATUS', '')).upper() == 'CANCELLED':
            continue
        raw = str(ev.get('SUMMARY', '')).strip()
        m = PREFIX.match(raw)
        code = m.group(1).upper() if m else 'B'
        title = PREFIX.sub('', raw).strip()
        if not title:
            continue
        campuses = {'L': "'{london}'", 'W': "'{windsor}'"}.get(code, "'{london,windsor}'")
        start = as_dt(ev['DTSTART'])
        end = as_dt(ev['DTEND']) if ev.get('DTEND') else start + timedelta(hours=1)
        if end <= start:
            end = start + timedelta(hours=1)
        category = "'{council}'" if re.search(r'\b(hippo|council)\b', title, re.I) else "'{club}'"
        loc = str(ev.get('LOCATION', '')).replace('\\,', ',')
        desc = str(ev.get('DESCRIPTION', ''))
        desc = re.sub(r'<br\s*/?>|</p>', '\n', desc, flags=re.I)
        desc = re.sub(r'<[^>]+>', '', desc).replace('&nbsp;', ' ').replace('&amp;', '&')
        desc = re.sub(r'\n{3,}', '\n\n', desc).strip()
        s = start.astimezone(timezone.utc).isoformat()
        e = end.astimezone(timezone.utc).isoformat()
        out.append(
            'insert into public.events (title, description, starts_at, ends_at, location, campuses, categories) '
            f"select {q(title, 200)}, {q(desc, 5000)}, '{s}', '{e}', {q(loc, 500)}, {campuses}::public.campus[], {category}::text[] "
            f"where not exists (select 1 from public.events x where lower(x.title) = lower({q(title, 200)}) and x.starts_at = '{s}');"
        )
        n += 1
    out.append(f"select count(*) as events_now from public.events;")
    out.append('commit;')
    print('\n'.join(out))
    print(f'events to import: {n}', file=sys.stderr)


main()
