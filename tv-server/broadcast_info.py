"""Public programme guide and observed broadcast status.
Do not pass planned scheduler decisions as confirmed observations.
No viewer counting is inferred from RTSP readers or HLS requests.
"""
import json
from contextlib import closing
from scheduler import integer


class BroadcastInfo:
    def __init__(self, store, scheduler, viewers=None):
        self.store = store
        self.scheduler = scheduler
        self.viewers = viewers
        with closing(store.connect()) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS tv_observations (
                seq INTEGER PRIMARY KEY, at_ms INTEGER NOT NULL UNIQUE,
                source TEXT NOT NULL, asset_id TEXT, title TEXT,
                active_sessions INTEGER, total_sessions INTEGER)""")

    def observe(self, at_ms, source, asset_id=None, active_sessions=None, total_sessions=None):
        # Internal telemetry collector only. source must be independently verified.
        if not integer(at_ms) or source not in ('scheduled', 'fallback', 'live', 'offline', 'unknown'):
            raise ValueError('invalid_observation')
        for count in (active_sessions, total_sessions):
            if count is not None and (type(count) is not int or count < 0):
                raise ValueError('invalid_count')
        if active_sessions is not None and total_sessions is not None and active_sessions > total_sessions:
            raise ValueError('invalid_count')
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            last = db.execute('SELECT * FROM tv_observations ORDER BY at_ms DESC LIMIT 1').fetchone()
            if last and at_ms <= last['at_ms']:
                raise ValueError('stale_observation')
            title = None
            if source in ('scheduled', 'fallback'):
                row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset_id,)).fetchone()
                if not self.scheduler.available(row):
                    raise ValueError('unavailable_content')
                title = json.loads(row['metadata'])['title']
            elif asset_id is not None:
                raise ValueError('unexpected_asset')
            db.execute('INSERT INTO tv_observations(at_ms,source,asset_id,title,active_sessions,total_sessions) VALUES (?,?,?,?,?,?)',
                       (at_ms, source, asset_id, title, active_sessions, total_sessions))

    def public_snapshot(self, now_ms, horizon_ms=86400000):
        if not integer(now_ms) or type(horizon_ms) is not int or not 0 < horizon_ms <= 604800000:
            raise ValueError('invalid_range')
        guide = []
        with closing(self.store.connect()) as db:
            rows = db.execute("""SELECT s.id AS slot_id,s.start_ms,s.end_ms,s.revision AS slot_revision,e.*
                FROM tv_slots s JOIN tv_editorial e ON e.asset_id=s.asset_id
                WHERE s.end_ms>? AND s.start_ms<? ORDER BY s.start_ms LIMIT 500""",
                (now_ms, now_ms+horizon_ms))
            for row in rows:
                if self.scheduler.available(row) and row['slot_revision'] == row['revision']:
                    meta = json.loads(row['metadata'])
                    guide.append({'title': meta['title'], 'language': meta['language'],
                                  'start_ms': row['start_ms'], 'end_ms': row['end_ms']})
            obs = db.execute('SELECT * FROM tv_observations ORDER BY at_ms DESC LIMIT 1').fetchone()
        fresh = obs is not None and 0 <= now_ms-obs['at_ms'] <= 15000
        source = obs['source'] if fresh else 'unknown'
        active, total = self.viewers.counts(now_ms) if self.viewers else (None, None)
        return {'generated_ms': now_ms, 'source': source,
                'observed_title': obs['title'] if fresh and source in ('scheduled','fallback') else None,
                'planned_now': next((p for p in guide if p['start_ms'] <= now_ms < p['end_ms']), None),
                'planned_next': next((p for p in guide if p['start_ms'] > now_ms), None),
                'guide': guide,
                'active_sessions': active,
                'total_sessions': total}
