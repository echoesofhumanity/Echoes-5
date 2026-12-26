"""Isolated WSGI upload API. Deploy only behind a hardened HTTPS proxy.
Identity provider and TV role grants are server configuration, never browser input.
"""
import json
import re
import time
import sqlite3
from control import ROUTES, dispatch
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlsplit
from urllib.error import HTTPError


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Identity:
    def __init__(self, url, publishable_key, grants):
        u = urlsplit(url)
        if u.scheme != 'https' or not u.hostname or u.username or u.password or u.path not in ('', '/') or u.query or u.fragment:
            raise ValueError('invalid_identity_url')
        if not publishable_key.startswith('sb_publishable_'):
            raise ValueError('publishable_key_required')
        self.endpoint = url.rstrip('/') + '/auth/v1/user'
        self.key = publishable_key
        self.grants = grants

    def __call__(self, token):
        req = Request(self.endpoint, headers={'Authorization': 'Bearer ' + token, 'apikey': self.key})
        try:
            with build_opener(NoRedirect()).open(req, timeout=5) as response:
                user = json.loads(response.read(65536))
        except HTTPError as exc:
            if exc.code in (400, 401, 403):
                return None
            raise
        if not isinstance(user, dict) or user.get('is_anonymous') is not False:
            return None
        uid = user.get('id')
        role = self.grants().get(uid) if isinstance(uid, str) else None
        if role not in ('producer', 'editor', 'publisher', 'admin'):
            return None
        return {'id': uid, 'role': role}


class ExactBody:
    def __init__(self, stream, length):
        self.stream, self.remaining = stream, length

    def read(self, n):
        if self.remaining == 0:
            return b''
        data = self.stream.read(min(n, self.remaining))
        if not data:
            raise ValueError('truncated_body')
        self.remaining -= len(data)
        return data


def make_app(store, verify, allowed_origin, broadcast_info=None, editorial=None, scheduler=None, live=None):
    def app(env, start):
        def reply(status, body):
            data = json.dumps(body).encode('utf-8')
            headers = [('Content-Type', 'application/json'), ('Content-Length', str(len(data))), ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff'), ('Vary', 'Origin')]
            if env.get('HTTP_ORIGIN') == allowed_origin:
                headers += [('Access-Control-Allow-Origin', allowed_origin), ('Access-Control-Allow-Headers', 'Authorization, Content-Type'), ('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')]
            start(status, headers)
            return [data]
        if env.get('HTTP_ORIGIN') not in (None, allowed_origin):
            return reply('403 Forbidden', {'error': 'origin_denied'})
        if env.get('PATH_INFO') == '/api/tv/info':
            if env.get('REQUEST_METHOD') == 'OPTIONS':
                return reply('200 OK', {})
            if env.get('REQUEST_METHOD') != 'GET':
                return reply('405 Method Not Allowed', {'error': 'method_denied'})
            if broadcast_info is None:
                return reply('503 Service Unavailable', {'error': 'broadcast_info_unavailable'})
            try:
                return reply('200 OK', broadcast_info.public_snapshot(time.time_ns() // 1000000))
            except Exception:
                return reply('503 Service Unavailable', {'error': 'broadcast_info_unavailable'})
        path = env.get('PATH_INFO')
        if path != '/api/tv/assets' and path not in ROUTES:
            return reply('404 Not Found', {'error': 'not_found'})
        method = env.get('REQUEST_METHOD')
        if method == 'OPTIONS':
            return reply('200 OK', {})
        if method not in ROUTES.get(path, ('GET', 'POST')):
            return reply('405 Method Not Allowed', {'error': 'method_denied'})
        auth = env.get('HTTP_AUTHORIZATION', '')
        if len(auth) > 8192 or not re.fullmatch(r'Bearer [A-Za-z0-9_.-]+', auth):
            return reply('401 Unauthorized', {'error': 'authentication_required'})
        try:
            actor = verify(auth[7:])
        except Exception:
            return reply('503 Service Unavailable', {'error': 'identity_unavailable'})
        if not actor:
            return reply('403 Forbidden', {'error': 'access_denied'})
        try:
            if path in ROUTES:
                body = {}
                if method == 'POST':
                    if env.get('CONTENT_TYPE', '').split(';')[0].strip() != 'application/json':
                        return reply('415 Unsupported Media Type', {'error': 'json_required'})
                    length = int(env.get('CONTENT_LENGTH') or '0')
                    if not 0 < length <= 32768:
                        return reply('413 Payload Too Large', {'error': 'body_limit'})
                    stream = ExactBody(env['wsgi.input'], length)
                    body = json.loads(b''.join(iter(lambda: stream.read(65536), b'')))
                    if not isinstance(body, dict):
                        raise ValueError('invalid_body')
                return reply('200 OK', dispatch(store, editorial, scheduler, live, actor, path, method, body))
            if method == 'GET':
                return reply('200 OK', {'assets': store.list_assets(actor)})
            if env.get('CONTENT_TYPE') != 'application/octet-stream':
                return reply('415 Unsupported Media Type', {'error': 'binary_required'})
            length = int(env.get('CONTENT_LENGTH') or '0')
            if not 0 < length <= store.max_file:
                return reply('413 Payload Too Large', {'error': 'file_limit'})
            asset = store.ingest(actor, ExactBody(env['wsgi.input'], length))
            return reply('201 Created', asset)
        except PermissionError:
            return reply('403 Forbidden', {'error': 'access_denied'})
        except sqlite3.IntegrityError:
            return reply('409 Conflict', {'error': 'record_conflict'})
        except (ValueError, TypeError):
            return reply('400 Bad Request', {'error': 'invalid_request_or_state'})
        except Exception:
            return reply('503 Service Unavailable', {'error': 'storage_unavailable'})
    return app
