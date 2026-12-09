"""Persistent TV editorial workflow. Internal server methods only.
Actor and technical result must originate from trusted server services.
"""
import json
import sqlite3
import time
from contextlib import closing

KINDS = ('video', 'episode', 'music', 'art', 'entertainment', 'documentary')
LANGUAGES = ('en', 'tr', 'de', 'fr', 'es', 'pt', 'ru', 'zh', 'ar')
RULES = {
    ('draft', 'submit'): ('submitted', ('producer', 'editor', 'admin')),
    ('submitted', 'approve'): ('approved', ('editor', 'admin')),
    ('submitted', 'reject'): ('rejected', ('editor', 'admin')),
    ('approved', 'publish'): ('published', ('publisher', 'admin')),
    ('published', 'withdraw'): ('withdrawn', ('publisher', 'admin')),
    ('rejected', 'revise'): ('draft', ('producer', 'editor', 'admin')),
    ('approved', 'revise'): ('draft', ('producer', 'editor', 'admin')),
    ('withdrawn', 'revise'): ('draft', ('producer', 'editor', 'admin')),
}


def identity(actor, roles):
    if not isinstance(actor, dict) or not isinstance(actor.get('id'), str) or not actor['id'].strip() or actor.get('role') not in roles:
        raise PermissionError('forbidden')
    return actor['id']


def metadata(data):
    if not isinstance(data, dict):
        raise ValueError('invalid_metadata')
    out = {}
    for key, limit in [('title', 200), ('categoryId', 200), ('rights', 2000)]:
        value = data.get(key)
        if not isinstance(value, str) or not value.strip() or len(value) > limit:
            raise ValueError('invalid_' + key)
        out[key] = value.strip()
    if data.get('kind') not in KINDS or data.get('language') not in LANGUAGES:
        raise ValueError('invalid_kind_or_language')
    out.update(kind=data['kind'], language=data['language'])
    if out['kind'] == 'episode':
        series = data.get('seriesId')
        if not isinstance(series, str) or not series.strip() or len(series) > 200:
            raise ValueError('invalid_series')
        out['seriesId'] = series.strip()
        for key, maximum in [('season', 999), ('episode', 9999)]:
            value = data.get(key)
            if type(value) is not int or not 1 <= value <= maximum:
                raise ValueError('invalid_' + key)
            out[key] = value
    description = data.get('description', '')
    if not isinstance(description, str) or len(description) > 4000:
        raise ValueError('invalid_description')
    out['description'] = description
    return out


class EditorialStore:
    def __init__(self, store):
        self.store = store
        with closing(store.connect()) as db, db:
            db.execute('''CREATE TABLE IF NOT EXISTS tv_editorial (
                asset_id TEXT PRIMARY KEY REFERENCES assets(id), owner TEXT NOT NULL,
                metadata TEXT NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL,
                duration_ms INTEGER, approved_by TEXT, archive_allowed INTEGER NOT NULL DEFAULT 0)''')
            db.execute('''CREATE TABLE IF NOT EXISTS tv_editorial_events (
                seq INTEGER PRIMARY KEY, asset_id TEXT NOT NULL, actor TEXT NOT NULL,
                action TEXT NOT NULL, previous_state TEXT, next_state TEXT NOT NULL,
                revision INTEGER NOT NULL, at_ms INTEGER NOT NULL, reason TEXT NOT NULL)''')

    @staticmethod
    def event(db, asset_id, actor, action, before, after, revision, reason=''):
        db.execute('INSERT INTO tv_editorial_events(asset_id,actor,action,previous_state,next_state,revision,at_ms,reason) VALUES (?,?,?,?,?,?,?,?)',
                   (asset_id, actor, action, before, after, revision, time.time_ns() // 1000000, reason))

    def draft(self, actor, asset_id, data):
        uid = identity(actor, ('producer', 'editor', 'admin'))
        body = json.dumps(metadata(data), ensure_ascii=False)
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            asset = db.execute('SELECT owner FROM assets WHERE id=?', (asset_id,)).fetchone()
            if not asset or asset['owner'] != uid:
                raise PermissionError('forbidden')
            db.execute('INSERT INTO tv_editorial(asset_id,owner,metadata,state,revision) VALUES (?,?,?,?,?)',
                       (asset_id, uid, body, 'draft', 0))
            self.event(db, asset_id, uid, 'create', None, 'draft', 0)
        return 0

    def technical_ready(self, asset_id, result):
        # Internal worker call only; never expose this method to an HTTP client.
        duration = result.get('duration_ms')
        if result.get('asset_id') != asset_id or result.get('technical_ready') is not True or type(duration) is not int or not 0 < duration <= 21600000:
            raise ValueError('invalid_technical_result')
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset_id,)).fetchone()
            if not row or row['state'] != 'draft' or row['duration_ms'] is not None:
                raise ValueError('invalid_state')
            rev = row['revision'] + 1
            db.execute('UPDATE tv_editorial SET duration_ms=?, revision=? WHERE asset_id=?', (duration, rev, asset_id))
            self.event(db, asset_id, 'technical-worker', 'technical_ready', 'draft', 'draft', rev)
        return rev

    def transition(self, actor, asset_id, action, revision, *, rights=False, safety=False, archive=False, reason=''):
        uid = identity(actor, ('producer', 'editor', 'publisher', 'admin'))
        if type(revision) is not int or not isinstance(reason, str) or len(reason) > 2000:
            raise ValueError('invalid_request')
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset_id,)).fetchone()
            if not row or (actor['role'] == 'producer' and row['owner'] != uid):
                raise PermissionError('forbidden')
            rule = RULES.get((row['state'], action))
            if not rule or row['revision'] != revision:
                raise ValueError('invalid_transition_or_revision')
            state, roles = rule
            identity(actor, roles)
            if action in ('submit', 'approve', 'publish') and row['duration_ms'] is None:
                raise ValueError('technical_review_required')
            approved, archived = row['approved_by'], row['archive_allowed']
            if action == 'approve':
                if uid == row['owner'] or rights is not True or safety is not True:
                    raise PermissionError('independent_review_required')
                approved, archived = uid, int(archive is True)
            if action == 'publish' and (not approved or approved == row['owner']):
                raise PermissionError('review_required')
            if action in ('reject', 'withdraw') and not reason.strip():
                raise ValueError('reason_required')
            if state == 'draft':
                approved, archived = None, 0
            rev = revision + 1
            db.execute('UPDATE tv_editorial SET state=?,revision=?,approved_by=?,archive_allowed=? WHERE asset_id=?', (state, rev, approved, archived, asset_id))
            self.event(db, asset_id, uid, action, row['state'], state, rev, reason)
        return {'asset_id': asset_id, 'state': state, 'revision': rev}

    def edit_draft(self, actor, asset_id, revision, data):
        uid = identity(actor, ('producer', 'editor', 'admin'))
        body = json.dumps(metadata(data), ensure_ascii=False)
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset_id,)).fetchone()
            if not row or row['owner'] != uid:
                raise PermissionError('forbidden')
            if row['state'] != 'draft' or type(revision) is not int or row['revision'] != revision:
                raise ValueError('invalid_transition_or_revision')
            rev = revision + 1
            db.execute('UPDATE tv_editorial SET metadata=?,revision=? WHERE asset_id=?', (body, rev, asset_id))
            self.event(db, asset_id, uid, 'edit', 'draft', 'draft', rev)
        return rev
