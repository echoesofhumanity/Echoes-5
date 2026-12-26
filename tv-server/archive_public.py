"""Public TV archive: never serve original or unapproved media."""
import json
import os
import re
import stat
from contextlib import closing
from urllib.parse import urlsplit


class PublicArchive:
    def __init__(self, store, scheduler, base_url, allowed_origin):
        u = urlsplit(base_url)
        if u.scheme != 'https' or not u.hostname or u.username or u.password or u.path not in ('', '/') or u.query or u.fragment:
            raise ValueError('invalid_public_url')
        self.store, self.scheduler = store, scheduler
        self.base = base_url.rstrip('/')
        self.origin = allowed_origin

    def eligible(self, row):
        return bool(row and row['archive_allowed'] == 1 and self.scheduler.available(row))

    def __call__(self, env, start):
        path, method = env.get('PATH_INFO', ''), env.get('REQUEST_METHOD')
        headers = [('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff'), ('Vary', 'Origin')]
        def reply(status, data=b'', extra=()):
            start(status, headers + [('Content-Length', str(len(data)))] + list(extra))
            return [b'' if method == 'HEAD' else data]
        if env.get('HTTP_ORIGIN') not in (None, self.origin):
            return reply('403 Forbidden')
        if env.get('HTTP_ORIGIN') == self.origin:
            headers += [('Access-Control-Allow-Origin', self.origin), ('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS'), ('Access-Control-Allow-Headers', 'Range'), ('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges')]
        if method == 'OPTIONS':
            return reply('204 No Content')
        if method not in ('GET', 'HEAD'):
            return reply('405 Method Not Allowed')
        if path == '/api/tv/public-archive':
            with closing(self.store.connect()) as db:
                rows = db.execute("SELECT * FROM tv_editorial WHERE state='published' AND archive_allowed=1 ORDER BY asset_id LIMIT 500")
                items = []
                for r in rows:
                    if not self.eligible(r):
                        continue
                    m = json.loads(r['metadata'])
                    items.append({'title': m['title'], 'collection': m['categoryId'], 'series': m.get('seriesId'), 'season': m.get('season'), 'episode': m.get('episode'), 'state': 'published', 'archiveAllowed': True, 'mime': 'video/mp4', 'url': self.base + '/api/tv/vod/' + r['asset_id'] + '.mp4'})
            return reply('200 OK', json.dumps(items).encode(), [('Content-Type', 'application/json')])
        match = re.fullmatch(r'/api/tv/vod/([a-f0-9]{32})\.mp4', path)
        if not match:
            return reply('404 Not Found')
        asset = match[1]
        with closing(self.store.connect()) as db:
            row = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?', (asset,)).fetchone()
            if not self.eligible(row):
                return reply('404 Not Found')
        try:
            fd = os.open(self.scheduler.root / (asset + '.mp4'), os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        except OSError:
            return reply('404 Not Found')
        try:
            st = os.fstat(fd)
            size = st.st_size
            if not stat.S_ISREG(st.st_mode) or size <= 0:
                return reply('404 Not Found')
            first, last = 0, size - 1
            range_header = env.get('HTTP_RANGE')
            status = '200 OK'
            extra = [('Content-Type', 'video/mp4'), ('Accept-Ranges', 'bytes')]
            if range_header is not None:
                m = re.fullmatch(r'bytes=([0-9]{0,19})-([0-9]{0,19})', range_header)
                if m and (m[1] or m[2]):
                    if m[1]:
                        first = int(m[1]); last = min(int(m[2]), last) if m[2] else last
                    else:
                        first = max(0, size-int(m[2]))
                if not m or not (m[1] or m[2]) or not 0 <= first <= last < size:
                    return reply('416 Range Not Satisfiable', extra=[('Content-Range', f'bytes */{size}')])
                status = '206 Partial Content'
                extra.append(('Content-Range', f'bytes {first}-{last}/{size}'))
            length = last-first+1
            start(status, headers + extra + [('Content-Length', str(length))])
            if method == 'HEAD':
                return [b'']
            os.lseek(fd, first, os.SEEK_SET)
            stream = os.fdopen(fd, 'rb'); fd = None
            return FileSlice(stream, length)
        finally:
            if fd is not None:
                os.close(fd)


class FileSlice:
    def __init__(self, stream, length):
        self.stream, self.left = stream, length
    def __iter__(self):
        return self
    def __next__(self):
        if self.left <= 0:
            self.close(); raise StopIteration
        chunk = self.stream.read(min(65536, self.left))
        if not chunk:
            self.close(); raise StopIteration
        self.left -= len(chunk)
        return chunk
    def close(self):
        self.stream.close()
