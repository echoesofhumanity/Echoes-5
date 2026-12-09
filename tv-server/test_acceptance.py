"""Offline API acceptance suite. Run: python -m unittest discover -s tv-server -p 'test_acceptance.py' -v
Uses temporary storage, synthetic identities and synthetic worker results only.
"""
import io
import json
import tempfile
import unittest
from pathlib import Path
from store import MediaStore
from editorial import EditorialStore
from scheduler import Scheduler
from api import make_app


class Acceptance(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.store = MediaStore(root / 'original', 1024, 4096)
        self.ed = EditorialStore(self.store)
        self.der = root / 'derivatives'
        self.der.mkdir()
        self.scheduler = Scheduler(self.store, self.der)
        self.users = {k: {'id': k, 'role': v} for k, v in [
            ('p', 'producer'), ('q', 'producer'), ('e', 'editor'),
            ('a', 'admin'), ('b', 'publisher')]}
        self.app = make_app(self.store, self.users.get, 'https://example.test',
                            editorial=self.ed, scheduler=self.scheduler)
        self.meta = {'title': 'Synthetic', 'categoryId': 'This Is Echoes',
                     'rights': 'test only', 'kind': 'video', 'language': 'en'}

    def call(self, path, method='GET', user='p', body=None, status=200,
             origin='https://example.test', length=None):
        raw = body if isinstance(body, bytes) else json.dumps(body).encode() if body is not None else b''
        env = {'PATH_INFO': '/api/tv/' + path, 'REQUEST_METHOD': method,
               'HTTP_ORIGIN': origin, 'CONTENT_TYPE': 'application/octet-stream' if isinstance(body, bytes) else 'application/json',
               'CONTENT_LENGTH': str(len(raw) if length is None else length),
               'wsgi.input': io.BytesIO(raw)}
        if user:
            env['HTTP_AUTHORIZATION'] = 'Bearer ' + user
        out = []
        data = json.loads(b''.join(self.app(env, lambda s, h: out.append(s))))
        self.assertEqual(int(out[0].split()[0]), status, data)
        return data

    def draft(self):
        a = self.call('assets', 'POST', body=b'synthetic', status=201)['id']
        self.call('content', 'POST', body={'action': 'create', 'asset_id': a, 'metadata': self.meta})
        return a

    def ready(self, a):
        (self.der / (a + '.mp4')).write_bytes(b'synthetic derivative')
        return self.ed.technical_ready(a, {'asset_id': a, 'technical_ready': True, 'duration_ms': 30000})

    def transition(self, a, action, rev, user='p', status=200, **kw):
        return self.call('content', 'POST', user, dict(action=action, asset_id=a, revision=rev, **kw), status)

    def published(self):
        a = self.draft()
        r = self.ready(a)
        r = self.transition(a, 'submit', r)['revision']
        r = self.transition(a, 'approve', r, 'e', rights=True, safety=True, archive=True)['revision']
        self.transition(a, 'publish', r, 'b')
        return a

    def test_anonymous(self):
        self.call('content', user=None, status=401)

    def test_bad_token(self):
        self.call('content', user='bad', status=403)

    def test_origin(self):
        self.call('content', origin='https://wrong.test', status=403)

    def test_upload_and_scope(self):
        a = self.draft()
        self.assertEqual(self.call('assets', user='q')['assets'], [])
        self.assertEqual(self.call('content', user='q')['items'], [])
        self.assertEqual(self.call('content')['items'][0]['asset_id'], a)

    def test_truncated(self):
        self.call('assets', 'POST', body=b'abc', length=5, status=400)
        self.assertEqual(self.call('assets')['assets'], [])

    def test_oversized(self):
        self.call('assets', 'POST', body=b'a'*1025, status=413)

    def test_unknown_category(self):
        a = self.call('assets', 'POST', body=b'x', status=201)['id']
        self.call('content', 'POST', body={'action': 'create', 'asset_id': a,
                  'metadata': {**self.meta, 'categoryId': 'missing'}}, status=400)

    def test_role_categories(self):
        body = {'action': 'create', 'id': 'new', 'label': 'New'}
        self.call('categories', 'POST', body=body, status=403)
        self.call('categories', 'POST', 'a', body)
        self.call('categories', 'POST', 'a', body, status=409)
        self.assertIn('new', [x['id'] for x in self.call('categories')['categories']])

    def test_technical_gate(self):
        self.transition(self.draft(), 'submit', 0, status=400)

    def test_independent_review(self):
        a = self.draft()
        r = self.ready(a)
        r = self.transition(a, 'submit', r)['revision']
        self.transition(a, 'approve', r, 'p', 403, rights=True, safety=True)
        self.transition(a, 'approve', r, 'e', 403, rights=True, safety=False)

    def test_schedule_and_archive(self):
        a = self.published()
        self.assertEqual(self.call('archive')['items'][0]['asset_id'], a)
        b = {'slot_id': 's', 'asset_id': a, 'start_ms': 100000}
        self.call('schedule', 'POST', 'p', b, 403)
        self.call('schedule', 'POST', 'b', b)
        self.call('schedule', 'POST', 'b', {**b, 'slot_id': 's2', 'start_ms': 100001}, 400)
        self.assertEqual(self.scheduler.resolve(100010)['asset_id'], a)

    def test_withdraw(self):
        a = self.published()
        self.transition(a, 'withdraw', 3, 'b', 400, reason='')
        self.transition(a, 'withdraw', 4, 'b', reason='test')
        self.assertEqual(self.call('archive')['items'], [])

    def test_policy(self):
        p = self.call('policy')
        body = {**p['policy'], 'revision': p['revision']}
        self.call('policy', 'POST', 'p', body, 403)
        self.call('policy', 'POST', 'a', {**body, 'sponsor': 21}, 400)
        self.call('policy', 'POST', 'a', body)
        self.call('policy', 'POST', 'a', body, 400)

    def test_campaign(self):
        a = self.published()
        body = {'action': 'create', 'id': 'c', 'asset_id': a, 'kind': 'sponsor',
                'language': 'en', 'title': 'Synthetic', 'subject': 'test', 'start_ms': 1,
                'end_ms': 100000, 'priority': 1, 'maxAiringsPerHour': 1}
        self.call('campaigns', 'POST', 'p', body)
        self.assertEqual(self.call('campaigns', user='q')['campaigns'], [])
        b = {'action': 'approve', 'id': 'c', 'revision': 0, 'rights': True, 'safety': True}
        self.call('campaigns', 'POST', 'e', b, 400)
        self.call('campaigns', 'POST', 'e', {**b, 'sponsor': True})
        self.call('campaigns', 'POST', 'b', {'action': 'publish', 'id': 'c', 'revision': 1})
        self.assertEqual(self.call('campaigns')['campaigns'][0]['state'], 'published')

    def test_public_offline(self):
        self.call('info', user=None, status=503)

    def test_persistence(self):
        a = self.published()
        fresh = EditorialStore(MediaStore(self.store.root, 1024, 4096))
        self.assertEqual(fresh.store.list_assets(self.users['p'])[0]['id'], a)


if __name__ == '__main__':
    unittest.main(verbosity=2)
