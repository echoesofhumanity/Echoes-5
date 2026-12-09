"""Authenticated TV management operations; no technical-worker or role-grant endpoint."""
import json
import re
from contextlib import closing
from catalog import manage, initialize

ROUTES = {'/api/tv/content': ('GET', 'POST'), '/api/tv/schedule': ('GET', 'POST'), '/api/tv/live': ('POST',)}


ROUTES.update({ '/api/tv/'+resource: ('GET',) if resource=='archive' else ('GET','POST') for resource in ('categories','policy','campaigns','archive') })


def dispatch(store, editorial, scheduler, live, actor, path, method, body):
    role = actor.get('role')
    uid = actor.get('id')
    if not isinstance(uid, str) or not uid.strip() or role not in ('producer', 'editor', 'publisher', 'admin'):
        raise PermissionError('forbidden')
    if method not in ROUTES.get(path, ()):
        raise ValueError('invalid_route')
    if path in ('/api/tv/categories', '/api/tv/policy', '/api/tv/campaigns', '/api/tv/archive'):
        return manage(store, scheduler, actor, path.rsplit('/',1)[1], method, body)
    if path == '/api/tv/content':
        if editorial is None:
            raise RuntimeError('unavailable')
        if method == 'GET':
            with closing(store.connect()) as db:
                query = 'SELECT asset_id,owner,metadata,state,revision,duration_ms,archive_allowed FROM tv_editorial'
                args = ()
                if role == 'producer':
                    query += ' WHERE owner=?'
                    args = (uid,)
                rows = db.execute(query + ' ORDER BY asset_id LIMIT 500', args)
                return {'actor': {'id': uid, 'role': role}, 'items': [{**dict(r), 'metadata': json.loads(r['metadata'])} for r in rows]}
        asset = body.get('asset_id')
        if not isinstance(asset, str) or not re.fullmatch(r'[a-f0-9]{32}', asset):
            raise ValueError('invalid_asset')
        action = body.get('action')
        if action in ('create','edit'):
            meta = body.get('metadata')
            if not isinstance(meta,dict):
                raise ValueError('invalid_metadata')
            with closing(store.connect()) as db, db:
                initialize(db)
                if not db.execute('SELECT 1 FROM tv_categories WHERE id=?',(meta.get('categoryId'),)).fetchone():
                    raise ValueError('unknown_category')
        if action == 'create':
            rev = editorial.draft(actor, asset, body.get('metadata'))
            return {'asset_id': asset, 'state': 'draft', 'revision': rev}
        if action == 'edit':
            rev = editorial.edit_draft(actor, asset, body.get('revision'), body.get('metadata'))
            return {'asset_id': asset, 'state': 'draft', 'revision': rev}
        if action not in ('submit', 'approve', 'reject', 'revise', 'publish', 'withdraw'):
            raise ValueError('invalid_action')
        return editorial.transition(actor, asset, action, body.get('revision'), rights=body.get('rights') is True,
                                    safety=body.get('safety') is True, archive=body.get('archive') is True,
                                    reason=body.get('reason', ''))
    if role not in ('publisher', 'admin'):
        raise PermissionError('forbidden')
    if path == '/api/tv/schedule':
        if scheduler is None:
            raise RuntimeError('unavailable')
        if method == 'GET':
            with closing(store.connect()) as db:
                return {'slots': [dict(r) for r in db.execute('SELECT id,asset_id,start_ms,end_ms FROM tv_slots ORDER BY start_ms DESC LIMIT 500')]}
        return scheduler.add(actor, body.get('slot_id'), body.get('asset_id'), body.get('start_ms'))
    if live is None:
        raise RuntimeError('unavailable')
    action = body.get('action')
    if action not in ('start', 'stop'):
        raise ValueError('invalid_action')
    return {'requested_source': live.command(actor, action)}
