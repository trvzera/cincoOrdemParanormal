"""API da campanha. O navegador só recebe os campos que tem permissão de ler."""
import hashlib
import json
import os
import re
import secrets
import sqlite3
from contextlib import closing
from pathlib import Path

from flask import Blueprint, current_app, g, jsonify, request

from . import cenas
from .cenas import check, number, text, uid

api = Blueprint("campaigns", __name__, url_prefix="/api/campanhas")
COOKIE = "cinco_mesa"
IMAGE = re.compile(r"data:image/(jpeg|webp|png|avif|gif);base64,[a-zA-Z0-9+/]+=*")


@api.before_request
def identity():
    request.max_content_length = 7_000_000
    if request.method == "POST" and not request.is_json:
        return jsonify(error="Envie JSON."), 415
    if request.headers.get("Sec-Fetch-Site") == "cross-site":
        return jsonify(error="Origem não permitida."), 403
    token = request.cookies.get(COOKIE, "")
    if not re.fullmatch("[a-zA-Z0-9_-]{43}", token):
        token = g.new_cookie = secrets.token_urlsafe(32)
    g.actor = hashlib.sha256(token.encode()).hexdigest()


@api.after_request
def private(response):
    response.headers["Cache-Control"] = "private, no-store"
    if g.get("new_cookie"):
        response.set_cookie(COOKIE, g.new_cookie, max_age=31536000, httponly=True, samesite="Lax",
                            secure=request.is_secure or current_app.config.get("SESSION_COOKIE_SECURE", False))
    return response


def connect():
    path = Path(current_app.config.get("CAMPAIGN_DB") or os.getenv("CINCO_DB") or
                Path(current_app.instance_path) / "cinco.sqlite3")
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=10)
    db.execute("CREATE TABLE IF NOT EXISTS campaigns (id TEXT PRIMARY KEY, version INTEGER, data TEXT)")
    db.execute("CREATE TABLE IF NOT EXISTS members (actor TEXT, campaign TEXT, PRIMARY KEY(actor,campaign))")
    return db


def details(c):
    return dict(**{k: c[k] for k in ("id", "name", "description", "cover")},
                roundMode=c.get("roundMode", "automatic"))


def metadata(data):
    mode = data.get("roundMode", "automatic")
    check(mode in ("automatic", "manual"))
    return dict(name=text(data["name"], 90), description=text(data.get("description", ""), 3000, False),
                roundMode=mode)


def sheet_input(d, key):
    sheet = d["sheet"]
    check(isinstance(sheet, dict))
    sheet["id"] = key
    sheet["name"] = text(sheet["name"], 150)
    check(sheet["className"] in ("Combatente", "Especialista", "Ocultista", "Sobrevivente"))
    check(number(sheet["nex"], 0, 99) % 5 == 0 or sheet["nex"] == 99)
    check((sheet["nex"] == 0) == (sheet["className"] == "Sobrevivente"))
    for k in ("Agilidade", "Força", "Intelecto", "Presença", "Vigor"):
        number(sheet["attributes"][k], 0, 99)
    for k in ("PV", "PE", "SAN"):
        number(sheet["resources"][k], 0, 1000000)
        number(sheet.get("current", {}).get(k, 0), 0, 1000000)
    for k in ("Vigor", "Intelecto"):
        number(sheet.get("interlude", {}).get(k, 0), 0, 99)
    check(isinstance(sheet.get("inventory", []), list))
    for item in [sheet, *sheet.get("inventory", [])]:
        check(isinstance(item, dict) and (not item.get("photo") or IMAGE.fullmatch(item["photo"])))
    for item in sheet.get("inventory", []):
        if "maxHp" in item:
            number(item["hp"], 0, number(item["maxHp"], 1, 1000000))
            item["broken"] = item["hp"] == 0
        else:
            item.pop("broken", None)
    profile = {k: number(d["initiative"][k], -100, 999 if k == "bonus" else 100)
               for k in ("agi", "dice", "bonus")}
    return sheet, profile


def update(c, d):
    gm = c["gm"] == g.actor
    action = d["action"]
    if action != "turn-undo":
        c.pop("turnUndo", None)
    if action == "join":
        if g.actor not in c["members"]:
            if not secrets.compare_digest(c["invite"], d.get("invite", "")):
                raise PermissionError
            c["members"][g.actor] = dict(id=uid(), name=text(d["player"], 60))
        key = uid()
        sheet, profile = sheet_input(d, key)
        c["agents"][key] = dict(id=key, owner=g.actor, sheet=sheet, initiative=profile, rev=1,
                                private=d.get("private") is True, gm_edit=d.get("gmEdit", True) is True, hidden=False)
        return
    if g.actor not in c["members"]:
        raise PermissionError
    if action == "send-notice":
        if not gm:
            raise PermissionError
        recipient = d["recipient"]
        players = {member["id"] for actor, member in c["members"].items() if actor != c["gm"]}
        check(recipient in players, "Escolha um jogador da campanha.")
        inbox = c.setdefault("notices", {}).setdefault(recipient, [])
        check(len(inbox) < 25, "Este jogador tem 25 mensagens aguardando leitura.")
        inbox.append(dict(id=uid(), text=text(d["text"], 1500)))
        return
    if action == "read-notice":
        inboxes = c.get("notices", {})
        recipient = c["members"][g.actor]["id"]
        notice = text(d["notice"], 24)
        remaining = [item for item in inboxes.get(recipient, []) if item["id"] != notice]
        if remaining:
            inboxes[recipient] = remaining
        else:
            inboxes.pop(recipient, None)
        return
    if action in ("effect-add", "effect-sustain", "effect-end"):
        d["_actor"] = g.actor
        cenas.control_effect(c, d, gm)
        return
    if not gm and action not in ("sheet", "roll", "privacy", "sharing", "plan", "initiative"):
        raise PermissionError
    if action in ("sheet", "privacy", "sharing", "hide", "roll"):
        a = c["agents"][d["id"]]
        owner = a["owner"] == g.actor
        if not (owner or gm):
            raise PermissionError
        if action == "sheet":
            if not (owner or a.get("gm_edit", True)):
                raise PermissionError
            if a["rev"] != d["rev"]:
                raise RuntimeError("Ficha alterada em outra tela. Recarregue antes de editar.")
            active = c["scenes"].get(c["active"])
            timing = d.get("timing") or {}
            if timing.get("spend"):
                cenas.spend_effort(c, active, a["id"], timing["spend"])
            if (timing.get("effect") or timing.get("undoEffect")) and (not active or active["id"] != timing.get("scene")):
                raise RuntimeError("A cena mudou. Reabra a ação na ficha.")
            if timing.get("undoEffect"):
                effect_id = next((key for key,effect in cenas.scene_effects(c, active, a["id"])
                                  if effect.get("ref") == timing["undoEffect"]), None)
                if effect_id:
                    cenas.remove_effect(c, effect_id, "Uso desfeito")
            sheet, profile = sheet_input(d, a["id"])
            if timing.get("effect"):
                cenas.register_effect(c, active, timing["effect"], a["id"], sheet)
            a.update(sheet=sheet, initiative=profile, rev=a["rev"]+1)
            if active and active["kind"] == "Combate" and a["id"] in active["units"]:
                unit = active["units"][a["id"]]
                unit["name"] = sheet["name"]
                if not active["round"]:
                    unit.update(profile)
        elif action == "roll":
            if not (owner or a.get("gm_edit", True)):
                raise PermissionError
            cenas.log(c, f"{a['sheet']['name']} · {text(d['result'], 1000)}")
        elif action == "sharing" and owner:
            check(type(d.get("private")) is bool and type(d.get("gmEdit")) is bool)
            a.update(private=d["private"], gm_edit=d["gmEdit"])
        elif action == "privacy" and owner:
            a["private"] = d["value"] is True
        elif action == "hide" and gm:
            a["hidden"] = d["value"] is True
        else:
            raise PermissionError
    elif action == "edit" and gm:
        c.update(metadata({"roundMode": c.get("roundMode", "automatic"), **d}))
    elif action == "cover" and gm:
        cover = d["cover"]
        check(not cover or len(cover) <= 1500000 and IMAGE.fullmatch(cover), "Imagem inválida ou muito grande.")
        c["cover"] = cover
    elif action == "invite" and gm:
        c["invite"] = secrets.token_urlsafe(32)
    elif action == "notes" and gm:
        c["notes"] = text(d["notes"], 50000, False)
    elif action == "mission" and gm:
        check(not c["active"])
        for a in c["agents"].values():
            a["sheet"].pop("interlude", None)
            a["rev"] += 1
        cenas.log(c, "Fim de missão · Bônus de leitura e exercício encerrados.")
    else:
        d["_actor"] = g.actor
        cenas.command(c, d, gm)


def show_scene(c, s, gm, agents):
    result = s.copy() if gm else {k: s[k] for k in ("id", "kind", "status", "name", "step", "round")}
    if not gm and s["status"] == "planned":
        return result
    if s["kind"] == "Combate":
        result["roundMode"] = s.get("roundMode", "automatic")
        if gm:
            result["canUndoTurn"] = c.get("turnUndo", {}).get("scene", {}).get("id") == s["id"]
        if not gm:
            result["units"] = {}
            for k, u in s["units"].items():
                if u.get("agent") and k not in agents:
                    continue
                result["units"][k] = {field: u.get(field) for field in ("name", "value", "agent", "first")}
            result["current"] = s["current"] if s["current"] in result["units"] else None
            result["paused"] = s["paused"]
        result["order"] = [k for k in cenas.order(s) if k in result["units"]]
    elif s["kind"] == "Investigação" and not gm:
        result.update(basic=s["basic"], limit=s["limit"], expired=s["expired"],
                      points=[dict(name=p["name"], found=p["found"]) for p in s["points"]])
    elif s["kind"] == "Interlúdio":
        results = s["results"] if "results" in s else cenas.recovery(c, s)
        visible = [k for k in s["plans"] if gm or agents.get(k, {}).get("mine")]
        result.update(rest=s["rest"], meals=s["meals"], plans={k: s["plans"][k] for k in visible},
                      results={k: results[k] for k in visible})
    return result


def project(c, version):
    gm = c["gm"] == g.actor
    agents = {}
    scene = c["scenes"].get(c["active"])
    for key, a in c["agents"].items():
        mine = a["owner"] == g.actor
        if a["hidden"] and not (mine or gm):
            continue
        item = dict(id=key, name=a["sheet"]["name"], mine=mine, private=a["private"],
                    player=c["members"][a["owner"]]["id"])
        if gm or mine:
            item["clock"] = cenas.effort_clock(scene, key)
            item["gmEdit"] = a.get("gm_edit", True)
        if gm:
            item["hidden"] = a["hidden"]
        if mine or gm or not a["private"]:
            item.update(sheet=a["sheet"], rev=a["rev"])
        agents[key] = item
    result = dict(**details(c), version=version, gm=gm, agents=agents, active=c["active"],
                  members=list(c["members"].values()), master=c["members"][c["gm"]]["id"],
                  scenes={k: show_scene(c, s, gm, agents) for k, s in c["scenes"].items()})
    result["notices"] = c.get("notices", {}).get(c["members"][g.actor]["id"], [])
    result["effects"] = []
    for effect in c.get("effects", {}).values():
        unit = effect["unit"]
        if not (gm or agents.get(unit, {}).get("mine") or
                (effect["public"] and (unit not in c["agents"] or unit in agents))):
            continue
        source = c["agents"].get(unit, {}).get("sheet") or (scene or {}).get("units", {}).get(unit, {})
        remaining = effect.get("until", 0) - (scene or {}).get("turnCounts", {}).get(unit, 0)
        projected = {k: v for k, v in effect.items() if k not in ("tag", "field", "ref", "originUse", "vision")}
        result["effects"].append(dict(**projected, actor=source.get("name", ""), remaining=remaining))
    if gm:
        result.update(invite=c["invite"], notes=c["notes"], log=c["log"])
        directory = Path(current_app.static_folder) / "assets" / "bestiario"
        result["portraits"] = [p.stem for p in directory.glob("[0-9][0-9][0-9].jpg")]
    return result


@api.route("", methods=["GET", "POST"])
@api.route("/<key>", methods=["GET", "POST"])
def handle(key=None):
    try:
        with closing(connect()) as db, db:
            post = request.method == "POST"
            if post:
                d = request.get_json()
                check(isinstance(d, dict))
                db.execute("BEGIN IMMEDIATE")
            if not key and not post:
                rows = db.execute("SELECT data FROM campaigns JOIN members ON campaign=id WHERE actor=? "
                                  "ORDER BY campaigns.rowid DESC", (g.actor,))
                return jsonify([dict(**details(c), gm=g.actor == c["gm"]) for c in
                                (json.loads(row[0]) for row in rows)])
            if not key:
                key, version = uid(), 0
                c = dict(id=key, **metadata(d), cover="", notes="", gm=g.actor, log=[], active=None,
                         invite=secrets.token_urlsafe(32), agents={}, scenes={},
                         members={g.actor: dict(name=text(d["player"], 60), id=uid())})
            else:
                # Não desserializar fotos e fichas em cada consulta sem mudanças.
                if not post and request.args.get("since"):
                    same = db.execute("SELECT 1 FROM members JOIN campaigns ON campaign=id "
                                      "WHERE actor=? AND id=? AND version=?",
                                      (g.actor, key, request.args["since"])).fetchone()
                    if same:
                        return "", 204
                row = db.execute("SELECT version,data FROM campaigns WHERE id=?", (key,)).fetchone()
                if not row:
                    return jsonify(error="Campanha não encontrada."), 404
                version, raw = row
                c = json.loads(raw)
                if post:
                    update(c, d)
                elif g.actor not in c["members"]:
                    if not secrets.compare_digest(c["invite"], request.headers.get("X-Convite", "")):
                        raise PermissionError
                    return jsonify(**details(c), guest=True)
            if post:
                version += 1
                raw = json.dumps(c, ensure_ascii=False, allow_nan=False)
                check(len(raw) < 32000000, "Campanha cheia. Reduza as imagens.")
                db.execute("INSERT OR REPLACE INTO campaigns VALUES (?,?,?)", (key, version, raw))
                db.execute("INSERT OR IGNORE INTO members VALUES (?,?)", (g.actor, key))
            return jsonify(project(c, version))
    except PermissionError:
        return jsonify(error="Sem acesso. Confira o convite ou o navegador usado para entrar."), 403
    except RuntimeError as err:
        return jsonify(error=str(err)), 409
    except (KeyError, IndexError, TypeError, AttributeError, RecursionError):
        return jsonify(error="Dados incompletos ou registro indisponível."), 400
    except ValueError as err:
        return jsonify(error=str(err)), 400
