"""Persistent TV categories, promotion policy and campaign review.
Internal authenticated management only. Not a playout or public VOD service.
"""
import json
import re
import time
from contextlib import closing
from editorial import identity, LANGUAGES

DEFAULT_CATEGORIES = ("This Is Echoes", "Echoes Originals", "Echoes Music Studio",
    "The Art Corner", "The Lighter Side", "Coffee Without Borders", "The Human Table",
    "Between the Lines", "Humanity in Motion", "The Quiet Hours")
KINDS = ("institutional", "department", "sponsor")
DEFAULT_POLICY = {"secondsPerHour": 180, "institutional": 50, "department": 30, "sponsor": 20}


def string(value, limit=200):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError("invalid_text")
    return value.strip()


def number(value, minimum, maximum):
    if type(value) is not int or not minimum <= value <= maximum:
        raise ValueError("invalid_number")
    return value


def initialize(db):
    db.execute("CREATE TABLE IF NOT EXISTS tv_categories (id TEXT PRIMARY KEY, label TEXT NOT NULL)")
    db.executemany("INSERT OR IGNORE INTO tv_categories VALUES (?,?)", [(x,x) for x in DEFAULT_CATEGORIES])
    db.execute("CREATE TABLE IF NOT EXISTS tv_promo_policy (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL, revision INTEGER NOT NULL)")
    db.execute("INSERT OR IGNORE INTO tv_promo_policy VALUES (1,?,0)", (json.dumps(DEFAULT_POLICY),))
    db.execute("""CREATE TABLE IF NOT EXISTS tv_campaigns (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, asset_id TEXT NOT NULL,
        body TEXT NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL,
        asset_revision INTEGER NOT NULL, approved_by TEXT)""")
    db.execute("""CREATE TABLE IF NOT EXISTS tv_catalog_events (
        seq INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL,
        object_id TEXT NOT NULL, at_ms INTEGER NOT NULL)""")


def event(db, uid, action, object_id):
    db.execute("INSERT INTO tv_catalog_events(actor,action,object_id,at_ms) VALUES (?,?,?,?)",
               (uid, action, object_id, time.time_ns()//1000000))


def available_asset(db, scheduler, asset_id):
    row = db.execute("SELECT * FROM tv_editorial WHERE asset_id=?", (asset_id,)).fetchone()
    if scheduler is None or not scheduler.available(row):
        raise ValueError("unavailable_asset")
    return row


def manage(store, scheduler, actor, resource, method, body):
    uid = identity(actor, ("producer", "editor", "publisher", "admin"))
    role = actor["role"]
    with closing(store.connect()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        initialize(db)
        if resource == "categories":
            if method == "GET":
                return {"categories": [dict(r) for r in db.execute("SELECT * FROM tv_categories ORDER BY rowid")]}
            identity(actor, ("admin",))
            key = string(body.get("id"))
            label = string(body.get("label"))
            if body.get("action") == "create":
                db.execute("INSERT INTO tv_categories VALUES (?,?)", (key,label))
            elif body.get("action") == "rename":
                if db.execute("UPDATE tv_categories SET label=? WHERE id=?", (label,key)).rowcount != 1:
                    raise ValueError("unknown_category")
            else:
                raise ValueError("invalid_action")
            event(db,uid,body["action"]+"_category",key)
            return {"id":key,"label":label}
        if resource == "archive":
            if method != "GET":
                raise ValueError("read_only")
            rows = db.execute("SELECT * FROM tv_editorial WHERE state='published' AND archive_allowed=1 ORDER BY asset_id")
            return {"items": [{"asset_id":r["asset_id"],"title":json.loads(r["metadata"])["title"],
                      "categoryId":json.loads(r["metadata"])["categoryId"],"duration_ms":r["duration_ms"]}
                     for r in rows if (role != "producer" or r["owner"] == uid) and scheduler is not None and scheduler.available(r)]}
        if resource == "policy":
            row = db.execute("SELECT body,revision FROM tv_promo_policy WHERE id=1").fetchone()
            if method == "GET":
                return {"policy":json.loads(row["body"]),"revision":row["revision"]}
            identity(actor,("admin",))
            if body.get("revision") != row["revision"] or type(body.get("revision")) is not int:
                raise ValueError("stale_revision")
            policy = {k:number(body.get(k),0,100) for k in KINDS}
            policy["secondsPerHour"] = number(body.get("secondsPerHour"),0,3600)
            if sum(policy[k] for k in KINDS) != 100:
                raise ValueError("invalid_weights")
            rev = row["revision"]+1
            db.execute("UPDATE tv_promo_policy SET body=?,revision=? WHERE id=1",(json.dumps(policy),rev))
            event(db,uid,"policy_update",str(rev))
            return {"policy":policy,"revision":rev}
        if resource != "campaigns":
            raise ValueError("invalid_resource")
        if method == "GET":
            query = "SELECT * FROM tv_campaigns"
            args = ()
            if role == "producer":
                query += " WHERE owner=?"
                args = (uid,)
            return {"campaigns":[{**dict(r),"body":json.loads(r["body"])} for r in db.execute(query+" ORDER BY id LIMIT 500",args)]}
        key = string(body.get("id"),100)
        action = body.get("action")
        if action == "create":
            identity(actor,("producer","editor","admin"))
            asset = available_asset(db,scheduler,string(body.get("asset_id"),32))
            if asset["owner"] != uid:
                raise PermissionError("forbidden")
            kind,lang = body.get("kind"),body.get("language")
            if kind not in KINDS or lang not in LANGUAGES or lang != json.loads(asset["metadata"])["language"]:
                raise ValueError("invalid_kind_or_language")
            start = number(body.get("start_ms"),0,253402300799999)
            end = number(body.get("end_ms"),start+1,253402300799999)
            data = {"kind":kind,"language":lang,"title":string(body.get("title")),
                    "subject":string(body.get("subject")),"start_ms":start,"end_ms":end,
                    "priority":number(body.get("priority"),0,100),
                    "maxAiringsPerHour":number(body.get("maxAiringsPerHour"),1,60),
                    "duration_ms":asset["duration_ms"]}
            db.execute("INSERT INTO tv_campaigns VALUES (?,?,?,?,?,?,?,NULL)",
                       (key,uid,asset["asset_id"],json.dumps(data),"submitted",0,asset["revision"]))
            event(db,uid,"campaign_create",key)
            return {"id":key,"state":"submitted","revision":0}
        row = db.execute("SELECT * FROM tv_campaigns WHERE id=?",(key,)).fetchone()
        if not row or type(body.get("revision")) is not int or body["revision"] != row["revision"]:
            raise ValueError("stale_revision")
        if action in ("approve","reject"):
            identity(actor,("editor","admin"))
            if row["state"]!="submitted" or row["owner"]==uid:
                raise PermissionError("independent_review_required")
            if action=="approve":
                asset=available_asset(db,scheduler,row["asset_id"])
                data=json.loads(row["body"])
                if asset["revision"]!=row["asset_revision"] or body.get("rights") is not True or body.get("safety") is not True or (data["kind"]=="sponsor" and body.get("sponsor") is not True):
                    raise ValueError("review_required")
            state="approved" if action=="approve" else "rejected"
        elif action in ("publish","withdraw"):
            identity(actor,("publisher","admin"))
            if action=="publish":
                asset=available_asset(db,scheduler,row["asset_id"])
                if row["state"]!="approved" or not row["approved_by"] or asset["revision"]!=row["asset_revision"]:
                    raise ValueError("review_required")
                state="published"
            else:
                if row["state"]!="published":
                    raise ValueError("invalid_state")
                state="withdrawn"
        else:
            raise ValueError("invalid_action")
        rev=row["revision"]+1
        db.execute("UPDATE tv_campaigns SET state=?,revision=?,approved_by=? WHERE id=?",
                   (state,rev,uid if action=="approve" else row["approved_by"],key))
        event(db,uid,"campaign_"+action,key)
        return {"id":key,"state":state,"revision":rev}
