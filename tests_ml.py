"""Tests du classifieur Naive Bayes (baseline Machine Learning)."""
import math
import unittest

from commun import ATTENTE
from ml_classifieur import NaiveBayesTexte, comparer_methodes, evaluer_loo


class TestNaiveBayes(unittest.TestCase):
    def setUp(self):
        self.exemples = [
            ("attestation de scolarité certifie que étudiant est inscrit", "Attestation"),
            ("attestation scolaire étudiant régulièrement inscrit", "Attestation"),
            ("relevé de notes semestre moyenne générale coefficient", "Relevé"),
            ("relevé de notes annuel crédits moyenne", "Relevé"),
            ("convocation examen centre examen salle date", "Convocation"),
            ("convocation épreuve écrite salle amphithéâtre", "Convocation"),
        ]

    def test_01_prediction_et_probabilites(self):
        modele = NaiveBayesTexte(alpha=1.0).entrainer(self.exemples)
        res = modele.predire("relevé de notes moyenne générale")
        self.assertEqual(res["prediction"], "Relevé")
        self.assertEqual(res["motif"], "classé")
        self.assertTrue(math.isclose(sum(res["probabilites"].values()), 1.0, abs_tol=0.01))

    def test_02_document_vide(self):
        modele = NaiveBayesTexte().entrainer(self.exemples)
        res = modele.predire("   ")
        self.assertEqual(res["prediction"], ATTENTE)
        self.assertEqual(res["motif"], "document vide")
        self.assertEqual(res["confiance"], 0.0)

    def test_03_mots_inconnus_et_seuil(self):
        modele = NaiveBayesTexte(alpha=1.0, seuil_confiance=0.8).entrainer(self.exemples)
        res = modele.predire("motinconnu xyzzy autre")
        self.assertEqual(res["prediction"], ATTENTE)
        self.assertEqual(res["motif"], "confiance insuffisante")

    def test_04_loo_sans_fuite(self):
        docs = [(f"T{i}", texte, cat) for i, (texte, cat) in enumerate(self.exemples)]
        bilan = evaluer_loo(docs, ["Attestation", "Relevé", "Convocation"])
        self.assertEqual(bilan["total"], 6)
        self.assertEqual(len(bilan["predictions"]), 6)
        self.assertGreaterEqual(bilan["justes"], 5)

    def test_05_comparaison_demo(self):
        bilan_regles, bilan_ml = comparer_methodes("demo")
        self.assertEqual(bilan_regles["total"], 30)
        self.assertEqual(bilan_ml["total"], 30)
        self.assertEqual(len(bilan_ml["predictions"]), 30)
        self.assertGreaterEqual(bilan_ml["justes"], 20)


if __name__ == "__main__":
    unittest.main(verbosity=2)
