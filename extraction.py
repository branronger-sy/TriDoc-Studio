"""ISSAM • Bloc de travail. Lire docs/ISSAM.md puis lancer python verifier.py issam."""
from datetime import date

from commun import config, normaliser


def valider_ligne(ligne, ids):
    """Renvoie None si la ligne est valide, sinon un motif court non vide.
    ligne contient des chaînes déjà nettoyées. ids contient les ID déjà acceptés.
    Vérifier ID, doublon, date réelle AAAA-MM-JJ et provenance. Ne pas modifier ids.
    Une image manquante ou un TXT vide ne justifient pas un rejet de métadonnées.
    """
    if not ligne.get("id", None):
        return "ID manquant"
    elif ligne["id"] in ids:
        return "ID en double"
    elif not ligne.get("provenance"):
        return "Provenance manquante"
    elif not ligne.get("date_reception"):
        return "Date manquante"
    try:
        date_obj=date.fromisoformat(ligne["date_reception"])
    except (ValueError):
        return "Date invalide"
    if date_obj.isoformat()!=ligne.get("date_reception",None):
        return "Format de date invalide"
    return None


def extraire_champs(texte_brut):
    """Renvoie le couple (champs, alertes). Voir docs/fiche.json.
    Les clés et alias sont définis dans champs.json. Une clé absente vaut None.
    Ajouter une alerte par valeur absente. Ne pas transformer les valeurs extraites.
    """
    alias = config("champs")
    champs = dict.fromkeys(alias)
    alertes = []
    for ligne in texte_brut.splitlines():
        libelle,separateur,valeur=ligne.partition(":")
        if not separateur:
            continue
        valeur=valeur.strip()
        if not valeur:
            continue
        libelle_normalise=normaliser(libelle)
        for cle,variantes in alias.items():
            if champs[cle]is not None:
                continue
            for variante in variantes:
                if libelle_normalise==normaliser(variante):
                    champs[cle]=valeur
    for cle,valeur in champs.items():
        if valeur is None:
            alertes.append(f"Champ manquant : {cle}")
    return (champs,alertes)
        
