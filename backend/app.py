"""Execute com python3 -m backend.app ou diretamente com python3 backend/app.py."""

import sys
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_from_directory

ROOT = Path(__file__).resolve().parents[1]
if __name__ == "__main__" and not __package__:
    # Ao executar o arquivo pelo editor, o Python inclui só a pasta backend.
    sys.path.insert(0, str(ROOT))

from backend.campanhas import api
from backend.obs import obs
from backend.regras import calcular_ficha

# O Flask usava backend/instance ao iniciar como __main__ e instance pelo WSGI.
instance = ROOT / "instance"
legacy = ROOT / "backend" / "instance"
if not (instance / "cinco.sqlite3").exists() and (legacy / "cinco.sqlite3").is_file():
    instance = legacy

app = Flask(__name__, instance_path=str(instance), static_folder=ROOT / "frontend", template_folder=ROOT / "pages")
app.register_blueprint(api)
app.register_blueprint(obs)
app.json.sort_keys = False  # Preserva a ordem de criação das cenas e dos campos de ameaça.
app.config["MAX_CONTENT_LENGTH"] = 4096


@app.get("/")
@app.get("/index.html")
def biblioteca():
    return send_from_directory(ROOT, "index.html")


@app.get("/pages/nova-ficha.html")
def criacao():
    return render_template("nova-ficha.html")


@app.get("/pages/homebrews.html")
def homebrews():
    return send_from_directory(ROOT / "pages", "homebrews.html")


@app.get("/pages/campanhas.html")
def campanhas():
    return send_from_directory(ROOT / "pages", "campanhas.html")


@app.get("/pages/ficha.html")
def ficha():
    return render_template("ficha.html")


@app.get("/pages/retrato-obs.html")
def retrato():
    return send_from_directory(ROOT / "pages", "retrato-obs.html")


@app.post("/api/calcular")
def calcular():
    try:
        return jsonify(calcular_ficha(request.get_json(silent=True)))
    except ValueError as erro:
        return jsonify(error=str(erro)), 400


if __name__ == "__main__":
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.run(host="127.0.0.1", port=5050)
