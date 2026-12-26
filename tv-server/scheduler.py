"""Persistent UTC schedule and source decisions; not an encoder or as-run log."""
import json
import re
from contextlib import closing
from pathlib import Path


def integer(value):
    return type(value) is int and 0 <= value <= 253402300799999


class Scheduler:
    def __init__(self, store, derivative_root):
        self.store = store
        self.root = Path(derivative_root).resolve()
        with closing(store.connect()) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS tv_slots (id TEXT PRIMARY KEY, asset_id TEXT NOT NULL, revision INTEGER NOT NULL, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, actor TEXT NOT NULL)')

    def available(self, row):
        if not row or row['state'] != 'published' or not row['approved_by'] or row['approved_by'] == row['owner'] or not row['duration_ms']:
            return False
        asset = row['asset_id']
        if not re.fullmatch(r'[a-f0-9]{32}', asset):
            return False
        path = self.root / (asset + '.mp4')
        return not path.is_symlink() and path.is_file() and path.stat().st_size > 0

    def add(self, actor, slot_id, asset_id, start_ms):
        if not isinstance(actor, dict) or actor.get('role') not in ('publisher', 'admin') or not isinstance(actor.get('id'), str) or not actor['id'].strip():
            raise PermissionError('forbidden')
        if not isinstance(slot_id, str) or not 0 < len(slot_id) <= 100 or not integer(start_ms):
            raise ValueError('invalid_slot')
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset_id,)).fetchone()
            if not self.available(row):
                raise ValueError('unavailable_asset')
            end = start_ms + row['duration_ms']
            if not integer(end) or end <= start_ms:
                raise ValueError('invalid_duration')
            if db.execute('SELECT 1 FROM tv_slots WHERE start_ms<? AND end_ms>?', (end, start_ms)).fetchone():
                raise ValueError('overlap')
            db.execute('INSERT INTO tv_slots VALUES (?,?,?,?,?,?)', (slot_id, asset_id, row['revision'], start_ms, end, actor['id']))
        return {'id': slot_id, 'start_ms': start_ms, 'end_ms': end}

    def resolve(self, now_ms, fallback_id=None):
        if not integer(now_ms):
            raise ValueError('invalid_time')
        with closing(self.store.connect()) as db, db:
            row = db.execute('SELECT s.id AS slot_id,s.start_ms,s.end_ms,s.revision AS scheduled_revision,e.* FROM tv_slots s JOIN tv_editorial e ON e.asset_id=s.asset_id WHERE s.start_ms<=? AND s.end_ms>? ORDER BY s.start_ms LIMIT 1', (now_ms, now_ms)).fetchone()
            if self.available(row) and row['scheduled_revision'] == row['revision']:
                return {'source': 'scheduled', 'asset_id': row['asset_id'], 'slot_id': row['slot_id'], 'offset_ms': now_ms-row['start_ms'], 'until_ms': row['end_ms'], 'title': json.loads(row['metadata'])['title']}
            next_slot = db.execute('SELECT MIN(start_ms) FROM tv_slots WHERE start_ms>?', (now_ms,)).fetchone()[0]
            boundary = min(now_ms+10000, next_slot) if next_slot is not None else now_ms+10000
            fallback = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (fallback_id,)).fetchone() if fallback_id else None
            if self.available(fallback):
                return {'source': 'fallback', 'asset_id': fallback_id, 'offset_ms': now_ms % fallback['duration_ms'], 'until_ms': boundary}
            return {'source': 'offline', 'until_ms': boundary}
