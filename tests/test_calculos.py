import json
from pathlib import Path
import subprocess
import unittest

from backend.app import app
from backend.regras import CLASSES, calcular_ficha


def agente(**changes):
    return {
        "className": "Combatente", "nex": 5, "origin": "Policial",
        "attributes": {"Agilidade": 3, "Força": 0, "Intelecto": 1, "Presença": 2, "Vigor": 3},
        **changes,
    }


class TestCalculos(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_beneficios_de_carga(self):
        dados = agente(mode="sheet", optimized=True, backpack=True, load=7)
        self.assertEqual(calcular_ficha(dados)["capacity"], 7)
        self.assertFalse(calcular_ficha(dados)["overloaded"])
        self.assertTrue(calcular_ficha({**dados, "load": 14})["overloaded"])
        leve = {**dados, "armor": "light", "load": 6}
        self.assertTrue(calcular_ficha(leve)["overloaded"])
        self.assertFalse(calcular_ficha({**leve, "reducedGear": True})["overloaded"])
        for alteracao in ({"load": 15}, {"backpack": "sim"}, {"optimized": 1}, {"reducedGear": True}):
            with self.assertRaises(ValueError):
                calcular_ficha({**dados, **alteracao})

    def test_sobrevivente_nex_zero(self):
        attributes = {"Agilidade": 2, "Força": 2, "Intelecto": 1, "Presença": 1, "Vigor": 2}
        data = agente(className="Sobrevivente", nex=0, origin="Vítima", attributes=attributes)
        stats = calcular_ficha(data)
        self.assertEqual(stats["resources"], {"PV": 10, "PE": 3, "SAN": 8})
        self.assertEqual(stats["effortLimit"], 1)
        self.assertEqual(calcular_ficha({**data, "origin": "Universitário"})["effortLimit"], 1)
        for changes in ({"className": "Combatente"}, {"nex": 5}, {"attributes": {**attributes, "Vigor": 3}}):
            with self.assertRaises(ValueError):
                calcular_ficha({**data, **changes})

    def test_inicio_e_carga(self):
        data = self.client.post("/api/calcular", json=agente(load=2)).get_json()
        self.assertEqual(data, {
            "resources": {"PV": 23, "PE": 4, "SAN": 12},
            "capacity": 2, "speed": 9, "defense": 15, "overloaded": False, "effortLimit": 1,
        })
        total = calcular_ficha(agente(load=4))
        self.assertTrue(total["overloaded"])
        self.assertEqual((total["speed"], total["defense"]), (6, 10))
        self.assertTrue(calcular_ficha(agente(load=2.5))["overloaded"])

    def test_limite_e_origens(self):
        for nome, base in CLASSES.items():
            with self.subTest(classe=nome):
                def ficha(origem):
                    return calcular_ficha(agente(className=nome, origin=origem))
                self.assertEqual(ficha("Cultista Arrependido")["resources"]["SAN"], base.sanidade // 2)
                self.assertEqual(ficha("Vítima")["resources"]["SAN"], base.sanidade + 1)
                self.assertEqual(ficha("Desgarrado")["resources"]["PV"], base.vida + 4)
                self.assertEqual(ficha("Universitário")["resources"]["PE"], base.esforco + 3)
                self.assertEqual(ficha("Universitário")["effortLimit"], 2)

    def test_rejeita_dados_invalidos(self):
        for dados in [None, [], {}, agente(nex=10), agente(className=[]), agente(origin=None),
                      agente(load=-1), agente(load=4.5), agente(load=True), agente(attributes={})]:
            self.assertEqual(self.client.post("/api/calcular", json=dados).status_code, 400)
        for pontos in [[1, 1, 1, 1, 1], [0, 0, 3, 3, 3], [4, 2, 1, 1, 1], [True, 2, 2, 2, 2]]:
            dados = agente()
            dados["attributes"] = dict(zip(dados["attributes"], pontos))
            self.assertEqual(self.client.post("/api/calcular", json=dados).status_code, 400)

    def test_arquivos_publicos(self):
        for path in ["/", "/pages/ficha.html", "/pages/nova-ficha.html", "/frontend/css/style.css"]:
            with self.client.get(path) as response:
                self.assertEqual(response.status_code, 200)
        for path in ["/backend/app.py", "/.git/config", "/tests/test_calculos.py"]:
            self.assertEqual(self.client.get(path).status_code, 404)

    def test_avanco_e_retroatividade(self):
        dados = agente(nex=99, mode="sheet", origin="Universitário")
        dados["attributes"]["Vigor"] = 5
        resultado = calcular_ficha(dados)
        self.assertEqual(resultado["effortLimit"], 21)
        self.assertEqual(resultado["resources"], {"PV": 196, "PE": 90, "SAN": 69})
        self.assertEqual(calcular_ficha(agente(nex=15, mode="sheet", origin="Cultista Arrependido"))["resources"]["SAN"], 12)
        self.assertEqual(calcular_ficha(agente(nex=35, mode="sheet", origin="Desgarrado"))["resources"]["PV"], 72)
        for nex in [0, 6, 98, 100, 5.5]:
            with self.assertRaises(ValueError):
                calcular_ficha(agente(nex=nex, mode="sheet"))

    def test_protecao_e_escudo(self):
        dados = agente(mode="sheet", armor="heavy", shield=True)
        with self.assertRaises(ValueError):
            calcular_ficha(dados)
        dados["attributes"]["Força"] = 1
        resultado = calcular_ficha(dados)
        self.assertEqual(resultado["defense"], 22)
        self.assertEqual(resultado["speed"], 6)
        self.assertTrue(resultado["overloaded"])

    def test_paridade_live_server(self):
        rules = Path(__file__).resolve().parents[1] / "frontend/js/rules"
        script = "\n".join((rules / name).read_text(encoding="utf-8") for name in ["regras-criacao.js", "calculos.js"])
        script += """
const samples = [];
for (const type of agentClasses) for (const entry of origins) for (const load of [0, 6]) {
  for (let level = 1; level <= 20; level++) {
    const input = { className: type.name, origin: entry.name, nex: Math.min(99, level * 5), load, mode: "sheet",
      armor: load ? "light" : "heavy", solo: level % 2 === 0, shield: level % 2 === 0,
      optimized: level % 5 === 0, backpack: level % 4 === 0, reducedGear: level % 3 === 0,
      attributes: { Agilidade: 1, Força: 1, Intelecto: 3, Presença: 2, Vigor: 2 } };
    samples.push([input, localSheetStats(input)]);
  }
}
console.log(JSON.stringify(samples));
"""
        output = subprocess.check_output(["node", "-e", script], text=True)
        for dados, esperado in json.loads(output):
            self.assertEqual(calcular_ficha(dados), esperado, dados)
