"""Compose the isolated TV pilot application without starting any service.
Deployment must use one API process for the in-memory live switch and a
supervised reconciliation loop. Media processing is a separate sandboxed worker.
"""
from pathlib import Path
from urllib.parse import urlsplit

from api import make_app
from archive_public import PublicArchive
from broadcast_info import BroadcastInfo
from editorial import EditorialStore
from live_switch import LiveSwitch, MediaRouter, AUTO, OUTPUT
from viewers import Viewers
from campaign_playout import CampaignPlayout
from catalog import initialize
from contextlib import closing
from playout import Playout
from scheduler import Scheduler
from store import MediaStore


class Runtime:
    def __init__(self, root, verify, allowed_origin, public_url, *,
                 max_file_bytes, quota_bytes, fallback_id=None, campaign_language=None):
        if not callable(verify):
            raise ValueError('verified_identity_required')
        origin = urlsplit(allowed_origin)
        if origin.scheme != 'https' or not origin.hostname or origin.username or origin.password or origin.path or origin.query or origin.fragment:
            raise ValueError('invalid_origin')
        root = Path(root).resolve()
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        if root.stat().st_mode & 0o077:
            raise ValueError('private_root_required')
        self.store = MediaStore(root / 'originals', max_file_bytes, quota_bytes)
        derivative = root / 'derivatives'
        derivative.mkdir(mode=0o700, exist_ok=True)
        if derivative.is_symlink() or derivative.stat().st_mode & 0o077:
            raise ValueError('private_derivatives_required')
        self.editorial = EditorialStore(self.store)
        self.scheduler = Scheduler(self.store, derivative)
        with closing(self.store.connect()) as db, db:
            initialize(db)
        self.live = LiveSwitch(MediaRouter())
        self.viewers = Viewers(self.store, lambda: self.live.router.ready(OUTPUT), allowed_origin)
        self.info = BroadcastInfo(self.store, self.scheduler, self.viewers)
        automatic = self.scheduler
        if campaign_language is not None:
            automatic = CampaignPlayout(self.scheduler,
                lambda: not self.live.requested and self.live.selected in (AUTO, None),
                campaign_language)
        self.playout = Playout(automatic, 18554, fallback_id)
        self.archive = PublicArchive(self.store, self.scheduler, public_url, allowed_origin)
        self.management = make_app(self.store, verify, allowed_origin,
                                   broadcast_info=self.info, editorial=self.editorial,
                                   scheduler=self.scheduler, live=self.live)

    def app(self, env, start):
        path = env.get('PATH_INFO', '')
        if path == '/api/tv/viewer-heartbeat':
            return self.viewers.app(env, start)
        if path == '/api/tv/public-archive' or path.startswith('/api/tv/vod/'):
            return self.archive(env, start)
        return self.management(env, start)
