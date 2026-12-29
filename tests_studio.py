"""Tests de l'atelier sur un dossier temporaire. Aucun document personnel n'est lu."""
import base64
import json
import shutil
import tempfile
import unittest
import threading
from urllib.error import HTTPError
from urllib.request import Request, urlopen, build_opener, ProxyHandler
from pathlib import Path
from atelier import Atelier, RACINE
from studio import serveur


class Parcours(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        for d in ("data","etat"):
            shutil.copytree(RACINE/d,self.root/d)
        self.a=Atelier(self.root)

    def ajouter(self,nom="scan.txt",contenu=b"Convocation",**opts):
        return self.a.importer(dict(nom=nom,contenu=base64.b64encode(contenu).decode(),
                  provenance="Essai",date="2026-12-26",**opts))

    def changer(self,doc,action="verifier",lot="perso",motif="",**modifs):
        self.a.agir(dict(lot=lot,id=doc["id"],version=doc["version"],
                         action=action,valeurs=modifs,motif=motif))

    def perso(self):
        return self.a.charger("perso")["docs"][0]

    def test_01_precautions(self):
        self.ajouter()
        with self.assertRaisesRegex(ValueError,"Doublon"):
            self.ajouter("autre_nom.txt")
        with self.assertRaises(ValueError):
            self.ajouter("mauvais.pdf",b"JPEG")
        with self.assertRaises(ValueError):
            self.a.source('perso','../../doc')
        self.assertEqual(self.a.charger("perso")["bilan"]["total"],0)
        self.assertEqual(len(self.a.charger("demo")["docs"]),30)

    def test_02_verifier_sans_correction(self):
        self.ajouter()
        premiere=self.perso()
        self.changer(premiere)
        self.a=Atelier(self.root)
        self.assertTrue(self.perso()["verifie"])
        self.assertEqual(self.perso()["decision"],premiere["decision"])
        with self.assertRaises(ValueError):
            self.changer(premiere)
        self.changer(self.perso(),"rouvrir")
        self.assertFalse(self.perso()["verifie"])

    def test_03_correction_et_trace(self):
        self.ajouter(contenu=b"Convocation\nNom complet : Exemple")
        f=self.perso()
        with self.assertRaises(ValueError):
            self.changer(f,nom="Autre")
        self.changer(f,"sauver",motif="Relecture",nom="Test")
        self.assertFalse(self.perso()["verifie"])
        self.changer(self.perso(),motif="Deuxième lecture",nom="Final")
        self.assertEqual(self.perso()["texte_brut"],f["texte_brut"])
        self.assertEqual(self.perso()["actuel"]["nom"],"Final")
        self.assertEqual(self.a.charger("perso")["actions"][-1]["changements"][0]["avant"],"Test")
        self.assertNotIn(b"P001",self.a.exporter("perso","ouverts"))

    def test_04_contexte_et_reference(self):
        s=self.a.charger("demo")
        docs={d["id"]:d for d in s["docs"]}
        self.assertEqual(s["bilan"]["justes"],26)
        self.assertEqual(s["experience"]["justes"],27)
        self.assertEqual(s["experience"]["classes"],27)
        self.assertEqual(docs["D023"]["simulation"]["prediction_initiale"],"à vérifier")
        f=docs["D017"]
        self.assertEqual(f["simulation"]["prediction_initiale"],"Convocation")
        self.assertEqual(f["actuel"]["categorie"],"Convocation")
        self.assertFalse(f["verifie"])
        self.changer(f,lot="demo")
        self.assertEqual(self.a.charger("demo")["bilan"],s["bilan"])
        self.assertNotIn(b"D017",self.a.exporter("demo","ouverts"))
        self.assertIn(b"D017",self.a.exporter("demo","attentes"))
        self.assertIn(b"D023",self.a.exporter("demo","erreurs"))

    def test_05_vide(self):
        self.ajouter(contenu=b"")
        self.assertEqual(self.perso()["decision"]["motif"],"document vide")
        with self.assertRaises(ValueError):
            self.changer(self.perso())
        self.assertTrue(self.a.source("perso","P001").is_file())

    def test_09_txt_non_utf8(self):
        with self.assertRaisesRegex(ValueError,"UTF-8"):
            self.ajouter("latin1.txt",b"Relev\xe9 de notes")

    def test_06_image_et_secours(self):
        self.ajouter("scan.png",(self.root/"data/demo/D001.png").read_bytes(),secours="Relevé de notes")
        self.assertEqual(self.perso()["source"],"Transcription fournie")
        self.assertEqual(self.perso()["actuel"]["categorie"],"Relevé")

    def test_08_alerte_code(self):
        self.ajouter(contenu=b"Convocation\nCode Massar : MOOOO00017")
        self.assertTrue(self.perso()["doute"])
        self.changer(self.perso(),"sauver",motif="Scan",code_massar="M000000017")
        self.assertFalse(self.perso()["doute"])
        self.assertIn("MOOOO00017",self.perso()["texte_brut"])

    def test_07_serveur_local(self):
        self.a.langue=""
        srv=serveur(0,self.a)
        thread=threading.Thread(target=srv.serve_forever,daemon=True)
        thread.start()
        client=build_opener(ProxyHandler({}))
        def appel(path,obj=None):
            req=Request("http://127.0.0.1:"+str(srv.server_port)+path,
                       data=json.dumps(obj).encode() if obj is not None else None,
                       headers={"X-TriDoc":"1","Content-Type":"application/json"})
            with client.open(req,timeout=10) as r:
                return r.read()
        try:
            for path in ("/","/style.css","/bureau.js","/regular.ttf","/bold.ttf","/api/original?lot=demo&id=D017"):
                self.assertGreater(len(appel(path)),500)
            self.assertEqual(json.loads(appel('/api/lot?lot=perso'))["docs"],[])
            o=dict(nom="d.txt",provenance="Tests",date="2026-01-01",contenu=base64.b64encode(b"Convocation").decode())
            self.assertEqual(json.loads(appel('/api/import',o))['id'],"P001")
            with self.assertRaises(HTTPError) as ctx:
                appel('/api/import',o)
            ctx.exception.close()
            self.assertIn(b'Doublon',appel('/api/export?lot=perso&choix=rejets'))
            v=json.loads(appel('/api/lot?lot=perso'))['docs'][0]
            appel('/api/action',dict(lot="perso",id="P001",version=v["version"],action="verifier",valeurs=v["actuel"]))
            self.assertTrue(self.perso()["verifie"])
        finally:
            srv.shutdown()
            srv.server_close()
            thread.join()


if __name__=="__main__":
    unittest.main(verbosity=2)
