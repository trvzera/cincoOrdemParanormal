import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.app import app

ROOT = "/api/campanhas"


def agent(name, agi=3, bonus=5, origin="Chef"):
    return dict(sheet=dict(name=name, className="Especialista", origin=origin, nex=35,
                           attributes=dict(Agilidade=agi, Força=2, Presença=1, Vigor=2, Intelecto=3),
                           current=dict(PV=2, SAN=4, PE=8), resources=dict(PV=40, SAN=50, PE=20),
                           inventory=[dict(name="Rádio", broken=True, hp=0, maxHp=10)]),
                initiative=dict(agi=agi, dice=agi, bonus=bonus))


class Table(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        settings = patch.dict(app.config, CAMPAIGN_DB=str(Path(directory.name) / "test.sqlite3"), TESTING=True)
        settings.start()
        self.addCleanup(settings.stop)
        self.gm, self.p, self.q = (app.test_client() for _ in range(3))
        created = self.gm.post(ROOT, json=dict(name="A serra", player="Mestre")).get_json()
        self.url = ROOT + "/" + created["id"]
        self.token = created["invite"]
        self.a = self.join(self.p, "Eva", True)
        self.b = self.join(self.q, "Mel", False, agi=1, origin="Lutador")

    def join(self, client, name, private, **options):
        state = self.post("join", client, player=name, invite=self.token, private=private, **agent(name, **options))
        return next(k for k, a in state["agents"].items() if a["mine"])

    def get(self, client=None):
        return (client or self.gm).get(self.url).get_json()

    def post(self, action, client=None, status=200, **data):
        res = (client or self.gm).post(self.url, json=dict(action=action, **data))
        self.assertEqual(res.status_code, status, res.data[:250])
        return res.get_json()

    def start(self, kind="Combate", **options):
        c = self.post("scene", name="Câmara", kind=kind, tie=options.pop("tie", "agi"), **options)
        self.key = list(c["scenes"])[-1]
        self.post("start", scene=self.key)

    def cmd(self, action, client=None, **data):
        data.setdefault("step", self.live()["step"])
        return self.post(action, client, scene=self.key, **data)

    def live(self, client=None):
        return self.get(client)["scenes"][self.key]

    def test_access_and_invitation(self):
        guest = app.test_client()
        self.assertEqual(guest.get(self.url).status_code, 403)
        info = guest.get(self.url, headers={"X-Convite": self.token}).get_json()
        self.assertNotIn("agents", info)
        self.post("notes", notes="Só do mestre")
        self.post("invite")
        self.assertEqual(guest.get(self.url, headers={"X-Convite": self.token}).status_code, 403)
        self.post("join", guest, 403, player="Sem acesso", invite=self.token, **agent("Sem acesso"))
        public = self.get(self.q)
        for secret in ("invite", "notes", "log"):
            self.assertNotIn(secret, public)
        self.assertNotIn("sheet", public["agents"][self.a])
        self.assertIn("sheet", self.get(self.p)["agents"][self.b])
        self.post("sheet", self.p, 403, id=self.b, rev=1, **agent("Alterado"))
        self.post("hide", self.p, 403, id=self.b, value=True)
        self.post("hide", id=self.a, value=True)
        self.start()
        self.assertNotIn(self.a, self.get(self.q)["agents"])
        self.assertNotIn(self.a, self.live(self.q)["order"])
        self.assertIn(self.a, self.live(self.p)["order"])
        self.cmd("end", self.p, status=403)
        self.assertEqual(self.gm.get(self.url+"?since="+str(self.get()["version"])).status_code, 204)

    def test_revision_and_limits(self):
        self.post("sheet", id=self.a, rev=1, **agent("Nova"))
        self.post("sheet", self.p, 409, id=self.a, rev=1, **agent("Antiga"))
        self.assertEqual(self.get(self.p)["agents"][self.a]["name"], "Nova")
        self.post("roll", self.p, id=self.a, result="Percepção 20")
        self.assertIn("Percepção 20", self.get()["log"][0][1])
        self.post("notes", notes="x"*6000)
        self.assertEqual(self.gm.post("/api/calcular", json={"x": "a"*6000}).status_code, 413)

    def test_delay_ties_and_manual_end(self):
        self.start()
        self.cmd("initiative", self.q, unit=self.a, value=22, status=403)
        self.cmd("initiative", self.p, unit=self.a, value=22)
        self.cmd("initiative", self.q, unit=self.b, value=22)
        self.cmd("begin")
        self.assertEqual(self.live()["current"], self.a)
        self.cmd("delay", value=-6, status=400)
        self.cmd("delay", value=-5)
        self.assertEqual(self.live()["current"], self.b)
        old = self.live()["step"]
        self.cmd("next")
        self.cmd("next", step=old, status=409)
        self.assertEqual(self.live()["current"], self.a)
        self.cmd("next")
        self.assertEqual(self.live()["round"], 2)
        self.assertEqual(self.live()["current"], self.b)
        self.cmd("exclude", unit=self.b)
        self.cmd("exclude", unit=self.a)
        self.assertEqual(self.get()["active"], self.key)
        self.cmd("end")
        self.assertIsNone(self.get()["active"])

    def test_enemies_surprise_and_late(self):
        self.start(tie="book")
        for bonus in (10, 4):
            self.cmd("threat", name="Zumbi", enemy=True, hp=45, max=45, dice=2, agi=2, bonus=bonus, info={})
        self.cmd("surprise", unit=self.a)
        self.cmd("initiative", unit=self.a, value=20)
        self.cmd("initiative", unit=self.b, value=15)
        with patch("backend.cenas.randbelow", return_value=3) as random:
            self.cmd("rollAll")
            self.assertEqual(random.call_count, 2)
        enemies = [u for u in self.live()["units"].values() if u.get("enemy")]
        self.assertEqual([u["value"] for u in enemies], [8, 8])
        self.cmd("begin")
        self.assertEqual(self.live()["current"], self.b)
        new = self.join(app.test_client(), "João", False)
        self.cmd("include", unit=new)
        self.cmd("initiative", unit=new, value=32)
        self.assertEqual(self.live()["units"][new]["first"], 2)
        for _ in range(3):
            self.cmd("next")
        self.assertEqual(self.live()["current"], new)
        self.cmd("pause")
        self.cmd("next", status=400)

    def test_player_controls_gm_edit_permission(self):
        private = self.get(self.p)["agents"][self.a]
        self.assertTrue(private["private"])
        self.assertTrue(private["gmEdit"])  # Campanhas anteriores mantêm a edição pelo mestre.
        updated = self.post("sharing", self.p, id=self.a, private=True, gmEdit=False)
        self.assertFalse(updated["agents"][self.a]["gmEdit"])
        self.assertIn("sheet", self.get()["agents"][self.a])
        self.assertNotIn("sheet", self.get(self.q)["agents"][self.a])
        self.post("sheet", status=403, id=self.a, rev=private["rev"], **agent("Mestre"))
        self.post("sharing", status=403, id=self.a, private=False, gmEdit=True)
        self.post("sharing", self.q, 403, id=self.a, private=False, gmEdit=True)
        survivor = agent("Eva", origin="Investigador")
        survivor["sheet"].update(className="Sobrevivente", nex=0)
        self.post("sheet", self.p, id=self.a, rev=private["rev"], **survivor)
        self.assertEqual(self.get()["agents"][self.a]["sheet"]["nex"], 0)

    def test_threat_art_remains_private_and_can_be_removed(self):
        self.start()
        art = "data:image/png;base64,AA=="
        fields = dict(name="Vulto", enemy=True, hp=15, max=15, dice=2, agi=2, bonus=5, info={})
        self.cmd("threat", photo=art, **fields)
        key = next(k for k, u in self.live()["units"].items() if u["name"] == "Vulto")
        self.assertEqual(self.live()["units"][key]["photo"], art)
        self.assertNotIn("photo", self.live(self.p)["units"][key])
        self.cmd("threat", id=key, photo="data:image/svg+xml;base64,AA==", status=400, **fields)
        self.cmd("threat", id=key, **fields)
        self.assertEqual(self.live()["units"][key]["photo"], art)
        self.cmd("threat", id=key, photo="", **fields)
        self.assertNotIn("photo", self.live()["units"][key])

    def test_special_threat_rolls(self):
        self.start()
        self.cmd("threat", name="Anomalia", enemy=True, hp=1000, max=1000, dice=0, agi=0,
                 bonus=0, info={"Iniciativa": "Manual"})
        key = next(k for k, u in self.live()["units"].items() if u["name"] == "Anomalia")
        self.cmd("rollAll")
        self.assertIsNone(self.live()["units"][key]["value"])
        self.cmd("initiative", unit=key, status=400)
        self.cmd("initiative", unit=key, value=12)
        self.assertEqual(self.live()["units"][key]["value"], 12)
        self.cmd("threat", name="Anárquico", enemy=True, hp=30, max=30, dice=3, agi=3, bonus=5, info={})
        key = next(k for k, u in self.live()["units"].items() if u["name"] == "Anárquico")
        with patch("backend.cenas.randbelow", side_effect=[2, 18, 2, 18, 0, 2]):
            self.cmd("use", unit=key, label="Percepção", formula="2d20", test=True, lowest=True)
            self.assertTrue(self.get()["log"][0][1].endswith("→ 3"))
            self.cmd("use", unit=key, label="Dano", formula="2d20+20")
            self.assertTrue(self.get()["log"][0][1].endswith("→ 42"))
            self.cmd("use", unit=key, label="Duração", formula="1d2")
            self.cmd("use", unit=key, label="Duração", formula="1d3")
            self.assertTrue(self.get()["log"][0][1].endswith("→ 3"))

    def test_book_tie(self):
        self.start(tie="book")
        for key in (self.a, self.b):
            self.cmd("initiative", unit=key, value=12)
        with patch("backend.cenas.randbelow", side_effect=[1, 1, 1, 19]):
            self.cmd("begin")
        self.assertEqual(self.live()["current"], self.b)

    def investigation(self):
        self.start("Investigação", basic="Folha", points=[dict(name="Mesa", dt=20, clues=["Carta", "Chave"])],
                   limit=3, pressure=True)

    def test_investigation(self):
        self.investigation()
        self.assertNotIn("clues", self.live(self.p)["points"][0])
        self.cmd("investigate", unit=self.a, mode="Facilitar investigação", dt=15, value=15)
        self.cmd("investigate", unit=self.a, mode="Procurar pistas", point=0, dt=20, value=20, status=400)
        self.cmd("investigate", unit=self.b, mode="Procurar pistas", point=0, dt=20, value=18)
        self.assertEqual(self.live(self.q)["points"][0]["found"], ["Carta"])
        self.assertNotIn("Chave", str(self.live(self.q)))
        for k in (self.a, self.b, self.a):
            self.cmd("investigate", unit=k, mode="Procurar pistas", point=0, dt=20, value=5)
        self.assertTrue(self.live()["expired"])
        self.assertEqual(self.live()["limit"], 2)

    def test_rest_once_and_privacy(self):
        self.start("Interlúdio", rest="Precária", meals=["Nutritivo","Favorito"])
        self.cmd("plan", self.p, unit=self.b, actions=["Dormir"], status=403)
        self.cmd("plan", self.p, unit=self.a, actions=["Dormir","Dormir"], status=400)
        self.cmd("plan", self.p, unit=self.a, actions=["Dormir","Relaxar","Ler"], status=400)
        self.cmd("plan", self.p, unit=self.a, actions=["Alimentar-se","Dormir"], meals=["Nutritivo"]*2)
        self.cmd("plan", unit=self.b, actions=["Relaxar","Dormir"])
        self.assertNotIn(self.a, self.live(self.q)["plans"])
        self.assertEqual(self.live()["results"][self.a]["gain"]["PV"], 17)
        self.assertEqual(self.get()["agents"][self.a]["sheet"]["current"]["PV"], 2)
        self.cmd("end")
        self.cmd("end", status=400)
        self.assertEqual(self.get()["agents"][self.a]["sheet"]["current"], dict(PV=19, SAN=4, PE=11))
        self.assertEqual(self.get()["agents"][self.b]["sheet"]["current"]["SAN"], 8)

    def test_repair_review_and_bonus(self):
        self.investigation()
        previous = self.key
        self.cmd("end")
        self.start("Interlúdio", rest="Normal", meals=["Rápido"])
        self.cmd("plan", unit=self.a, actions=["Revisar caso","Alimentar-se"], meals=["Rápido"],
                 reviews=[dict(id=previous, skill="Percepção", value=15)])
        self.cmd("plan", unit=self.b, actions=["Manutenção","Ler"], repairs=[0])
        self.cmd("end", dts={self.a:[20]})
        self.assertEqual(self.get(self.p)["scenes"][previous]["points"][0]["found"], ["Carta"])
        sheet = self.get()["agents"][self.b]["sheet"]
        self.assertEqual(sheet["inventory"][0]["hp"], 10)
        self.assertEqual(sheet["interlude"]["Intelecto"], 1)
        self.post("mission")
        self.assertNotIn("interlude", self.get()["agents"][self.b]["sheet"])
