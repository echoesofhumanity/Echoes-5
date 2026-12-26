"""TV pilot routing. Only run on the dedicated TV host after deployment approval.
A ready source is not proof of fresh frames or successful viewer playback.
"""
import json
import threading
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

AUTO = 'echoes-tv-auto'
LIVE = 'echoes-tv-live'
OUTPUT = 'echoes-tv'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class MediaRouter:
    def __init__(self):
        self.opener = build_opener(NoRedirect())

    def request(self, path, payload=None):
        url = 'http://127.0.0.1:19997/v3/' + path
        data = None if payload is None else json.dumps(payload).encode()
        req = Request(url, data=data, method='GET' if data is None else 'PATCH',
                      headers={'Content-Type': 'application/json'})
        with self.opener.open(req, timeout=3) as response:
            body = response.read(65537)
            if len(body) > 65536:
                raise ValueError('oversized_response')
            return json.loads(body) if body else {}

    def ready(self, path):
        if path not in (AUTO, LIVE, OUTPUT):
            raise ValueError('invalid_path')
        try:
            return self.request('paths/get/' + path).get('ready') is True
        except HTTPError as exc:
            if exc.code == 404:
                return False
            raise

    def select(self, path):
        if path not in (AUTO, LIVE, None):
            raise ValueError('invalid_source')
        source = 'publisher' if path is None else 'rtsp://127.0.0.1:18554/' + path
        self.request('config/paths/patch/' + OUTPUT, {'source': source, 'sourceOnDemand': False})


class LiveSwitch:
    def __init__(self, router):
        self.router = router
        self.lock = threading.Lock()
        self.requested = False  # restart never automatically resumes live
        self.selected = 'unknown'

    def _apply(self, target):
        if target != self.selected:
            try:
                self.router.select(target)
            except Exception:
                self.selected = 'unknown'
                self.requested = False
                raise
            self.selected = target
        return target

    def _reconcile(self):
        try:
            if self.requested:
                if self.router.ready(LIVE):
                    return self._apply(LIVE)
                self.requested = False  # new human approval required after loss
            return self._apply(AUTO if self.router.ready(AUTO) else None)
        except Exception:
            self.requested = False
            self.selected = 'unknown'
            raise

    def command(self, actor, action):
        if not isinstance(actor, dict) or actor.get('role') not in ('admin', 'publisher') or not isinstance(actor.get('id'), str) or not actor['id'].strip():
            raise PermissionError('forbidden')
        if action not in ('start', 'stop'):
            raise ValueError('invalid_action')
        with self.lock:
            if action == 'start':
                if not self.router.ready(LIVE):
                    raise ValueError('ingest_not_ready')
                self.requested = True
            else:
                self.requested = False
            return self._reconcile()

    def reconcile(self):
        with self.lock:
            return self._reconcile()
