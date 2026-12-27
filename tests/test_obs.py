import base64
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.app import app


GIF = "R0lGODlhAQABAIABAP///////////yH5BAEKAAEALAAAAAABAAEAAAICRAEAOw=="


class ObsPortrait(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        settings = patch.dict(app.config, CAMPAIGN_DB=str(Path(directory.name) / "obs.sqlite3"), TESTING=True)
        settings.start()
        self.addCleanup(settings.stop)
        self.sheet, self.obs = app.test_client(), app.test_client()
        self.state = dict(name="Eva", subtitle="Jogadora", element="Energia", state="normal",
                          PV=[20, 20], SAN=[40, 40], PE=[15, 16], notes="Anotação da ficha")

    def test_retrato_usa_apenas_campos_visiveis_e_a_chave_de_leitura_nao_edita(self):
        created = self.sheet.post("/api/obs", json={**self.state, "photo": "data:image/gif;base64," + GIF})
        self.assertEqual(created.status_code, 201)
        keys = created.get_json()
        url = "/api/obs/" + keys["token"]
        view = self.obs.get(url).get_json()
        self.assertNotIn("notes", view)
        self.assertNotIn("writer", view)
        self.assertEqual(view["PV"], [20, 20])
        image = self.obs.get(url + "/foto")
        self.assertEqual(image.mimetype, "image/gif")
        self.assertEqual(image.data, base64.b64decode(GIF))
        changed = {**self.state, "state": "machucado", "PV": [7, 20]}
        self.assertEqual(self.obs.put(url, json=changed, headers={"X-Retrato-Chave": keys["token"]}).status_code, 404)
        writer = {"X-Retrato-Chave": keys["writer"]}
        self.assertEqual(self.sheet.put(url, json=changed, headers=writer).status_code, 204)
        next_view = self.obs.get(url + "?since=" + str(view["revision"])).get_json()
        self.assertEqual(next_view["PV"], [7, 20])
        self.assertEqual(next_view["imageRevision"], view["imageRevision"])
        self.assertEqual(self.obs.get(url + "?since=" + str(next_view["revision"])).status_code, 204)
        self.assertEqual(self.sheet.delete(url, headers=writer).status_code, 204)
        self.assertEqual(self.obs.get(url).status_code, 404)

    def test_rejeita_estado_e_imagem_invalidos(self):
        self.assertEqual(self.sheet.post("/api/obs", json={**self.state, "PV": [-1, 10]}).status_code, 400)
        self.assertEqual(self.sheet.post("/api/obs", json={**self.state, "photo": "javascript:alert(1)"}).status_code, 400)
