"""Conservative promotion reservation in unoccupied UTC programme gaps.
Reserved duration is charged even if interrupted; never counts as impressions.
"""
import json
import uuid
from contextlib import closing

KINDS = ('institutional','department','sponsor')
HOUR = 3600000


class CampaignPlayout:
    def __init__(self, scheduler, enabled, language):
        if language not in ('en','tr','de','fr','es','pt','ru','zh','ar'):
            raise ValueError('invalid_language')
        self.base, self.store, self.root = scheduler, scheduler.store, scheduler.root
        self.enabled, self.language = enabled, language
        with closing(self.store.connect()) as db, db:
            db.execute('''CREATE TABLE IF NOT EXISTS tv_promo_reservations (
              id TEXT PRIMARY KEY, campaign TEXT NOT NULL, campaign_revision INTEGER NOT NULL,
              kind TEXT NOT NULL, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL,
              cancelled INTEGER NOT NULL DEFAULT 0)''')

    def eligible(self, db, row, now):
        if not row or row['state'] != 'published' or not row['approved_by'] or row['approved_by'] == row['owner']:
            return None
        m = json.loads(row['body'])
        a = db.execute('SELECT * FROM tv_editorial WHERE asset_id=?',(row['asset_id'],)).fetchone()
        if (not self.base.available(a) or a['revision'] != row['asset_revision'] or
                m['language'] != self.language or not m['start_ms'] <= now < m['end_ms'] or
                m['kind'] not in KINDS or a['duration_ms'] != m['duration_ms']):
            return None
        return a,m

    def decision(self, row, asset, now):
        return {'source':'scheduled','asset_id':asset['asset_id'],'slot_id':row['id'],
                'offset_ms':now-row['start_ms'],'until_ms':row['end_ms'],
                'title':json.loads(asset['metadata'])['title'],'promotion':True}

    def choose(self, now, fallback_id, reserve):
        base = self.base.resolve(now,fallback_id)
        with closing(self.store.connect()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            current = db.execute('SELECT * FROM tv_promo_reservations WHERE start_ms<=? AND end_ms>? AND cancelled=0 ORDER BY start_ms LIMIT 1',(now,now)).fetchone()
            # Any scheduled slot, including one inserted after reservation, has precedence.
            blocked = db.execute('SELECT 1 FROM tv_slots WHERE start_ms<=? AND end_ms>?',(now,now)).fetchone()
            if blocked or base['source']=='scheduled' or not self.enabled():
                if current:
                    db.execute('UPDATE tv_promo_reservations SET cancelled=1 WHERE id=?',(current['id'],))
                return base
            if current:
                row = db.execute('SELECT * FROM tv_campaigns WHERE id=?',(current['campaign'],)).fetchone()
                result = self.eligible(db,row,now)
                if result and row['revision']==current['campaign_revision']:
                    return self.decision(current,result[0],now)
                db.execute('UPDATE tv_promo_reservations SET cancelled=1 WHERE id=?',(current['id'],))
            if not reserve:
                return base
            policy_row = db.execute('SELECT body FROM tv_promo_policy WHERE id=1').fetchone()
            if not policy_row:
                return base
            policy = json.loads(policy_row['body'])
            hour = now//HOUR*HOUR
            next_slot = db.execute('SELECT MIN(start_ms) FROM tv_slots WHERE start_ms>?',(now,)).fetchone()[0]
            boundary = min(hour+HOUR,next_slot) if next_slot is not None else hour+HOUR
            used = {k:0 for k in KINDS}; counts={}
            for r in db.execute('SELECT * FROM tv_promo_reservations WHERE start_ms>=? AND start_ms<?',(hour,hour+HOUR)):
                used[r['kind']] += r['end_ms']-r['start_ms']
                counts[r['campaign']] = counts.get(r['campaign'],0)+1
            candidates=[]
            for row in db.execute("SELECT * FROM tv_campaigns WHERE state='published'"):
                result=self.eligible(db,row,now)
                if not result:
                    continue
                asset,m=result; d=m['duration_ms']; k=m['kind']
                if (d<=0 or now+d>min(boundary,m['end_ms']) or counts.get(row['id'],0)>=m['maxAiringsPerHour'] or
                    sum(used.values())+d>policy['secondsPerHour']*1000 or
                    used[k]+d>policy['secondsPerHour']*10*policy[k]):
                    continue
                candidates.append((KINDS.index(k),-m['priority'],row['id'],row,asset,m))
            if not candidates:
                return base
            _,_,_,row,asset,m=min(candidates,key=lambda x:x[:3])
            r={'id':'promo-'+uuid.uuid4().hex,'campaign':row['id'],'campaign_revision':row['revision'],
               'kind':m['kind'],'start_ms':now,'end_ms':now+m['duration_ms']}
            db.execute('INSERT INTO tv_promo_reservations(id,campaign,campaign_revision,kind,start_ms,end_ms) VALUES (:id,:campaign,:campaign_revision,:kind,:start_ms,:end_ms)',r)
            return self.decision(r,asset,now)

    def begin(self, now, fallback_id=None):
        return self.choose(now,fallback_id,True)

    def resolve(self, now, fallback_id=None):
        return self.choose(now,fallback_id,False)
