"""Compartilha apenas o estado que aparece no retrato, com chaves distintas de leitura e edição."""
import base64
import binascii
import json
import re
import secrets
from contextlib import closing

from flask import Blueprint, Response, jsonify, request

from .campanhas import connect

obs = Blueprint("obs", __name__, url_prefix="/api/obs")
TOKEN = re.compile(r"[A-Za-z0-9_-]{32}")
PHOTO = re.compile(r"data:(image/(?:jpeg|png|webp|avif|gif));base64,([A-Za-z0-9+/]+=*)")
STATES = ("normal", "machucado", "morrendo", "morto", "enlouquecendo", "insano")
ELEMENTS = ("", "Sangue", "Morte", "Energia", "Conhecimento")


@obs.before_request
def ensure_json():
    request.max_content_length = 11_000_000
    if request.headers.get("Sec-Fetch-Site") == "cross-site":
        return jsonify(error="Origem não permitida."), 403
    if request.method in ("POST", "PUT") and not request.is_json:
        return jsonify(error="Envie JSON."), 415


@obs.after_request
def prevent_cache(response):
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def storage():
    db = connect()
    db.execute("""CREATE TABLE IF NOT EXISTS obs_portraits (
        token TEXT PRIMARY KEY, writer TEXT NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL,
        image_revision INTEGER NOT NULL, mime TEXT, image BLOB
    )""")
    return db


def read_state():
    raw = request.get_json(silent=True)
    if not isinstance(raw, dict):
        raise ValueError
    name, state, element = raw.get("name"), raw.get("state"), raw.get("element")
    if not (isinstance(name, str) and 0 < len(name) <= 150 and state in STATES and element in ELEMENTS):
        raise ValueError
    subtitle = raw.get("subtitle","")
    if not isinstance(subtitle,str) or len(subtitle) > 100:
        raise ValueError
    result = {"name": name, "subtitle": subtitle, "state": state, "element": element}
    for key in ("PV", "PE", "SAN"):
        numbers = raw.get(key)
        if not isinstance(numbers, list) or len(numbers) != 2 or any(
            type(n) is not int or not 0 <= n < 2**53 for n in numbers
        ):
            raise ValueError
        result[key] = numbers
    photo = raw.get("photo")
    if not photo:
        return json.dumps(result, ensure_ascii=False), None, None
    match = PHOTO.fullmatch(photo) if isinstance(photo, str) else None
    if not match:
        raise ValueError
    payload = base64.b64decode(match[2], validate=True)
    if len(payload) > 7_500_000:
        raise ValueError
    return json.dumps(result, ensure_ascii=False), match[1], payload


@obs.post("")
def create():
    try:
        state, mime, image = read_state()
    except (ValueError, binascii.Error):
        return jsonify(error="O estado ou a imagem do retrato é inválido."), 400
    token, writer = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
    with closing(storage()) as db, db:
        db.execute("INSERT INTO obs_portraits VALUES (?, ?, ?, 1, 1, ?, ?)", (token, writer, state, mime, image))
    return jsonify(token=token, writer=writer), 201


@obs.route("/<token>", methods=["GET","PUT","DELETE"])
def portrait(token):
    if not TOKEN.fullmatch(token):
        return "", 404
    method = request.method
    with closing(storage()) as db, db:
        if method == "GET":
            row = db.execute("SELECT state, revision, image_revision, mime FROM obs_portraits WHERE token=?", (token,)).fetchone()
            if row is None:
                return "", 404
            state, revision, photo_version, mime = row
            if request.args.get("since") == str(revision):
                return "", 204
            return jsonify(**json.loads(state), revision=revision, imageRevision=photo_version, hasPhoto=bool(mime))
        writer = request.headers.get("X-Retrato-Chave", "")
        row = db.execute("SELECT writer FROM obs_portraits WHERE token=?", (token,)).fetchone()
        if row is None or not TOKEN.fullmatch(writer) or not secrets.compare_digest(row[0], writer):
            return "", 404
        if method == "DELETE":
            db.execute("DELETE FROM obs_portraits WHERE token=?", (token,))
            return "", 204
        try:
            state, mime, image = read_state()
        except (ValueError, binascii.Error):
            return jsonify(error="O estado ou a imagem do retrato é inválido."), 400
        if "photo" in request.get_json():
            db.execute("""UPDATE obs_portraits SET state=?, revision=revision+1, image_revision=image_revision+1,
                       mime=?, image=? WHERE token=?""", (state, mime, image, token))
        else:
            db.execute("UPDATE obs_portraits SET state=?, revision=revision+1 WHERE token=?", (state, token))
    return "", 204


@obs.get("/<token>/foto")
def photo(token):
    if not TOKEN.fullmatch(token):
        return "", 404
    with closing(storage()) as db:
        row = db.execute("SELECT mime, image FROM obs_portraits WHERE token=?", (token,)).fetchone()
    if not row or not row[1]:
        return "", 404
    return Response(row[1], mimetype=row[0])
