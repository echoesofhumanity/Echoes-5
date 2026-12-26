"""Anonymous playback estimates, not unique people or audited impressions."""
import json
import re
import time
from contextlib import closing


class Viewers:
    def __init__(self, store, ready, origin):
        self.store, self.ready, self.origin = store, ready, origin
        with closing(store.connect()) as db, db:
            db.execute('CREATE TABLE IF NOT EXISTS tv_view_sessions (id TEXT PRIMARY KEY, seen INTEGER NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS tv_view_total (id INTEGER PRIMARY KEY CHECK(id=1), total INTEGER NOT NULL)')
            db.execute('INSERT OR IGNORE INTO tv_view_total VALUES (1,0)')

    def record(self, key, now):
        if not isinstance(key, str) or not re.fullmatch(r'[a-f0-9]{32}', key):
            raise ValueError('invalid_session')
        if self.ready() is not True:
            raise RuntimeError('output_not_ready')
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM tv_view_sessions WHERE seen<?', (now-90000,))
            row = db.execute('SELECT seen FROM tv_view_sessions WHERE id=?', (key,)).fetchone()
            if row:
                if now-row['seen'] >= 5000:
                    db.execute('UPDATE tv_view_sessions SET seen=? WHERE id=?', (now,key))
            else:
                if db.execute('SELECT COUNT(*) FROM tv_view_sessions').fetchone()[0] >= 1000:
                    raise RuntimeError('session_capacity')
                db.execute('INSERT INTO tv_view_sessions VALUES (?,?)', (key,now))
                db.execute('UPDATE tv_view_total SET total=total+1 WHERE id=1')

    def counts(self, now):
        try:
            if self.ready() is not True:
                return None, None
            with closing(self.store.connect()) as db:
                active = db.execute('SELECT COUNT(*) FROM tv_view_sessions WHERE seen BETWEEN ? AND ?', (now-45000,now)).fetchone()[0]
                total = db.execute('SELECT total FROM tv_view_total WHERE id=1').fetchone()[0]
                return active, total
        except Exception:
            return None, None

    def app(self, env, start):
        headers = [('Cache-Control','no-store'),('Content-Type','application/json'),('Vary','Origin')]
        def reply(status):
            start(status,headers+[('Content-Length','0')]); return [b'']
        if env.get('HTTP_ORIGIN') != self.origin:
            return reply('403 Forbidden')
        headers += [('Access-Control-Allow-Origin',self.origin),('Access-Control-Allow-Methods','POST, OPTIONS'),('Access-Control-Allow-Headers','Content-Type')]
        if env.get('REQUEST_METHOD') == 'OPTIONS':
            return reply('204 No Content')
        if env.get('REQUEST_METHOD') != 'POST':
            return reply('405 Method Not Allowed')
        try:
            if env.get('CONTENT_TYPE','').split(';')[0] != 'application/json':
                return reply('415 Unsupported Media Type')
            n = int(env.get('CONTENT_LENGTH') or '0')
            if not 0 < n <= 128:
                return reply('413 Payload Too Large')
            raw = env['wsgi.input'].read(n)
            if len(raw) != n:
                raise ValueError('truncated')
            data = json.loads(raw)
            if not isinstance(data,dict) or set(data) != {'session'}:
                raise ValueError('invalid_body')
            self.record(data['session'],time.time_ns()//1000000)
            return reply('204 No Content')
        except (ValueError,TypeError):
            return reply('400 Bad Request')
        except Exception:
            return reply('503 Service Unavailable')
