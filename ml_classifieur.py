"""Baseline Machine Learning (Naive Bayes multinomial, bibliothèque standard uniquement).

Complète le classement par mots-clés (Exigence 3) avec un modèle probabiliste
évalué en validation croisée Leave-One-Out (LOOCV) sans fuite de données.
"""
import argparse
import csv
import math
from collections import Counter

from bilan import evaluer, references
from classement import classer, mesurer
from commun import ATTENTE, RACINE, config, normaliser

MOTS_VIDES = frozenset({
    "de", "du", "des", "la", "le", "les", "et", "en", "au", "aux",
    "un", "une", "par", "pour", "sur", "est", "sont", "qui", "que",
    "dans", "avec", "ou", "ne", "pas", "ce", "cet", "cette", "ces",
})


def tokeniser(texte):
    """Normalise le texte puis retire les tokens trop courts et mots vides courants."""
    return [mot for mot in normaliser(texte).split() if len(mot) >= 2 and mot not in MOTS_VIDES]


class NaiveBayesTexte:
    """Classifieur Naive Bayes multinomial avec lissage de Laplace."""

    def __init__(self, alpha=1.0, seuil_confiance=0.0):
        if alpha <= 0:
            raise ValueError("alpha doit être strictement positif")
        self.alpha = alpha
        self.seuil_confiance = seuil_confiance
        self.categories = []
        self.nb_docs = 0
        self.docs_par_cat = Counter()
        self.mots_par_cat = {}
        self.total_mots = Counter()
        self.vocabulaire = set()

    def entrainer(self, exemples):
        """Apprend les fréquences de mots à partir de couples (texte, catégorie)."""
        self.docs_par_cat = Counter()
        self.mots_par_cat = {}
        self.total_mots = Counter()
        self.vocabulaire = set()
        for texte, cat in exemples:
            self.docs_par_cat[cat] += 1
            compteur = self.mots_par_cat.setdefault(cat, Counter())
            tokens = tokeniser(texte)
            compteur.update(tokens)
            self.total_mots[cat] += len(tokens)
            self.vocabulaire.update(tokens)
        self.categories = sorted(self.docs_par_cat)
        self.nb_docs = sum(self.docs_par_cat.values())
        return self

    def predire(self, texte):
        """Renvoie la catégorie prédite, les probabilités normalisées et le motif."""
        if not self.categories:
            raise ValueError("Le modèle doit être entraîné avant de prédire")
        if not texte.strip():
            return {
                "prediction": ATTENTE,
                "motif": "document vide",
                "confiance": 0.0,
                "probabilites": {cat: 0.0 for cat in self.categories},
            }

        taille_vocab = len(self.vocabulaire) or 1
        tokens = tokeniser(texte)
        log_scores = {}
        for cat in self.categories:
            # Probabilité a priori P(cat) en log pour éviter le sous-dépassement flottant.
            score = math.log(self.docs_par_cat[cat] / self.nb_docs)
            denom = self.total_mots[cat] + self.alpha * taille_vocab
            compteur = self.mots_par_cat[cat]
            for mot in tokens:
                score += math.log((compteur[mot] + self.alpha) / denom)
            log_scores[cat] = score

        max_log = max(log_scores.values())
        exp_scores = {cat: math.exp(val - max_log) for cat, val in log_scores.items()}
        somme = sum(exp_scores.values())
        probas = {cat: round(val / somme, 4) for cat, val in exp_scores.items()}

        meilleure_proba = max(exp_scores.values()) / somme
        gagnants = [cat for cat, val in log_scores.items() if math.isclose(val, max_log, rel_tol=1e-12)]

        if len(gagnants) > 1:
            prediction, motif = ATTENTE, "égalité"
        elif meilleure_proba < self.seuil_confiance:
            prediction, motif = ATTENTE, "confiance insuffisante"
        else:
            prediction, motif = gagnants[0], "classé"

        return {
            "prediction": prediction,
            "motif": motif,
            "confiance": round(meilleure_proba, 4),
            "probabilites": probas,
        }


def evaluer_loo(documents, categories, alpha=1.0, seuil_confiance=0.0):
    """Validation croisée Leave-One-Out : chaque document est prédit hors apprentissage."""
    matrice = {cat: dict.fromkeys(list(categories) + [ATTENTE], 0) for cat in categories}
    predictions = []
    erreurs, attentes = [], []
    total = classes = justes = 0

    for i, (ident, texte, vraie) in enumerate(documents):
        entrainement = [(t, c) for j, (_, t, c) in enumerate(documents) if j != i]
        modele = NaiveBayesTexte(alpha=alpha, seuil_confiance=seuil_confiance).entrainer(entrainement)
        res = modele.predire(texte)
        pred = res["prediction"]
        total += 1
        matrice[vraie][pred] += 1
        if pred == ATTENTE:
            attentes.append(ident)
        else:
            classes += 1
            if pred == vraie:
                justes += 1
            else:
                erreurs.append(ident)
        predictions.append({
            "id": ident,
            "reference": vraie,
            "prediction": pred,
            "motif": res["motif"],
            "confiance": res["confiance"],
            "probabilites": res["probabilites"],
        })

    return {
        "methode": f"Naive Bayes (LOOCV, alpha={alpha})",
        "total": total,
        "classes": classes,
        "justes": justes,
        "indicateurs": mesurer(total, classes, justes),
        "erreurs": erreurs,
        "attentes": attentes,
        "matrice": matrice,
        "predictions": predictions,
    }


def charger_lot(nom_lot="demo"):
    """Charge textes et étiquettes de référence d'un lot fictif."""
    dossier = RACINE / "data" / nom_lot
    with (dossier / "lot.csv").open(encoding="utf-8-sig", newline="") as f:
        entrees = list(csv.DictReader(f))
    refs = {r["id"]: r["categorie_reference"] for r in references(dossier / "reference.csv")}
    documents = []
    for ligne in entrees:
        ident = ligne["id"]
        if ident not in refs:
            continue
        texte = (dossier / ligne["transcription"]).read_text(encoding="utf-8-sig")
        documents.append((ident, texte, refs[ident]))
    return documents


def comparer_methodes(nom_lot="demo", alpha=1.0, seuil_confiance=0.0):
    """Compare les règles par mots-clés (Exigence 3) et Naive Bayes (LOOCV)."""
    regles = config("regles")
    categories = list(regles["categories"])
    documents = charger_lot(nom_lot)

    fiches = {}
    for ident, texte, _ in documents:
        fiches[ident] = {"decision": classer(texte, regles)}
    refs_list = [{"id": ident, "categorie_reference": cat} for ident, _, cat in documents]
    bilan_regles = evaluer(fiches, refs_list)
    bilan_ml = evaluer_loo(documents, categories, alpha=alpha, seuil_confiance=seuil_confiance)
    return bilan_regles, bilan_ml


def formater_taux(valeur):
    return "N/A" if valeur is None else f"{valeur:.1f} %"


def main():
    ap = argparse.ArgumentParser(description="Compare mots-clés (Exigence 3) et Naive Bayes (LOOCV).")
    ap.add_argument("lot", nargs="?", default="demo", choices=["demo", "essai"])
    ap.add_argument("--alpha", type=float, default=1.0, help="Lissage de Laplace (défaut : 1.0)")
    ap.add_argument("--seuil", type=float, default=0.0, help="Seuil minimal de confiance (défaut : 0.0)")
    args = ap.parse_args()

    bilan_regles, bilan_ml = comparer_methodes(args.lot, alpha=args.alpha, seuil_confiance=args.seuil)
    print(f"Comparaison sur le lot '{args.lot}' ({bilan_ml['total']} documents)\n")
    print(f"{'Méthode':<34} {'Couverture':>11} {'Exactitude':>11} {'Part juste':>11} {'Erreurs'}")
    print("-" * 82)
    for nom, b in [("Mots-clés (Exigence 3)", bilan_regles), (bilan_ml["methode"], bilan_ml)]:
        ind = b["indicateurs"]
        errs = ", ".join(b["erreurs"]) or "aucune"
        print(
            f"{nom:<34} {formater_taux(ind['couverture']):>11} "
            f"{formater_taux(ind['exactitude']):>11} {formater_taux(ind['part_correcte']):>11} {errs}"
        )


if __name__ == "__main__":
    main()
