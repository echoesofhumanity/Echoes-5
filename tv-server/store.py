"""Private quarantine storage. Call only after server-side authentication.
No public delivery, media verification or HTTP authentication is provided here.
"""
import hashlib
import os
import sqlite3
import uuid
from contextlib import closing
from pathlib import Path


class MediaStore:
    def __init__(self, root, max_file_bytes, quota_bytes):
        if not 0 < max_file_bytes <= quota_bytes:
            raise ValueError('invalid_limits')
        self.root = Path(root).resolve()
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if self.root.stat().st_mode & 0o077:
            raise ValueError('storage_not_private')
        self.max_file = max_file_bytes
        self.quota = quota_bytes
        self.db = self.root / 'catalog.sqlite3'
        with closing(self.connect()) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, owner TEXT NOT NULL, size INTEGER NOT NULL, sha256 TEXT NOT NULL, state TEXT NOT NULL CHECK(state=\'quarantined\'))')

    def connect(self):
        db = sqlite3.connect(self.db, timeout=15)
        db.row_factory = sqlite3.Row
        return db

    @staticmethod
    def authorize(actor, roles):
        if not isinstance(actor, dict) or not isinstance(actor.get('id'), str) or not actor['id'].strip() or actor.get('role') not in roles:
            raise PermissionError('forbidden')
        return actor['id']

    def ingest(self, actor, stream):
        owner = self.authorize(actor, ('producer', 'editor', 'admin'))
        asset_id = uuid.uuid4().hex
        path = self.root / (asset_id + '.asset')
        created = False
        with closing(self.connect()) as db:
            db.execute('BEGIN IMMEDIATE')
            try:
                # Include orphan files from interrupted transactions in quota.
                used = sum(p.stat().st_size for p in self.root.glob('*.asset'))
                limit = min(self.max_file, self.quota - used)
                size = 0
                digest = hashlib.sha256()
                with path.open('xb') as dest:
                    created = True
                    os.chmod(path, 0o600)
                    while True:
                        chunk = stream.read(65536)
                        if not isinstance(chunk, bytes):
                            raise ValueError('invalid_stream')
                        if not chunk:
                            break
                        size += len(chunk)
                        if size > limit:
                            raise ValueError('quota_or_file_limit')
                        digest.update(chunk)
                        dest.write(chunk)
                    if not size:
                        raise ValueError('empty_asset')
                    dest.flush()
                    os.fsync(dest.fileno())
                db.execute('INSERT INTO assets VALUES (?,?,?,?,?)', (asset_id, owner, size, digest.hexdigest(), 'quarantined'))
                db.commit()
            except BaseException:
                db.rollback()
                if created:
                    path.unlink(missing_ok=True)
                raise
        return {'id': asset_id, 'size': size, 'sha256': digest.hexdigest(), 'state': 'quarantined'}

    def list_assets(self, actor):
        owner = self.authorize(actor, ('producer', 'editor', 'admin'))
        with closing(self.connect()) as db:
            if actor['role'] == 'producer':
                rows = db.execute('SELECT * FROM assets WHERE owner=? ORDER BY id', (owner,))
            else:
                rows = db.execute('SELECT * FROM assets ORDER BY id')
            return [dict(row) for row in rows]
