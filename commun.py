"""Conventions communes aux deux fichiers du binôme."""
import json
import re
import unicodedata
from pathlib import Path

RACINE = Path(__file__).resolve().parent
ATTENTE = "à vérifier"
COLONNES = ("id", "date_reception", "provenance", "image", "transcription")


def lire_json(path):
    return Path(path).read_text(encoding="utf-8-sig")


def config(nom):
    return json.loads(lire_json(RACINE / (nom + ".json")))


def normaliser(texte):
    """Uniformise les accents, les apostrophes et les espaces sans toucher à l'original."""
    s = unicodedata.normalize("NFD", texte.casefold())
    sans_accents = "".join(c for c in s if not unicodedata.combining(c))
    return " ".join(re.findall(r"[^\W_]+", sans_accents))


def enregistrer(path, objet):
    path.parent.mkdir(exist_ok=True, parents=True)
    temporaire = path.with_suffix(".tmp")
    temporaire.write_text(json.dumps(objet, indent=2, ensure_ascii=False), encoding="utf-8")
    temporaire.replace(path)


def securiser_cellule(valeur):
    """Évite l'interprétation de formules lors de l'ouverture d'un CSV dans un tableur."""
    texte = "" if valeur is None else str(valeur)
    return "'" + texte if texte.lstrip().startswith(("=", "+", "-", "@")) else texte
