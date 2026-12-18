"""Execute na raiz do projeto com python3 -m backend.app."""

from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_from_directory

from .regras import calcular_ficha

ROOT = Path(__file__).resolve().parents[1]
app = Flask(__name__, static_folder=ROOT / "frontend", template_folder=ROOT / "pages")
app.config["MAX_CONTENT_LENGTH"] = 4096


@app.get("/")
@app.get("/index.html")
def biblioteca():
    return send_from_directory(ROOT, "index.html")


@app.get("/pages/nova-ficha.html")
def criacao():
    return render_template("nova-ficha.html")


@app.get("/pages/ficha.html")
def ficha():
    return render_template("ficha.html")


@app.post("/api/calcular")
def calcular():
    try:
        return jsonify(calcular_ficha(request.get_json(silent=True)))
    except ValueError as erro:
        return jsonify(error=str(erro)), 400


if __name__ == "__main__":
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.run(host="127.0.0.1", port=5050)
