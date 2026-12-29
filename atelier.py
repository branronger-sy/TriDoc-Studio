"""État de l'interface. Les fichiers bruts et les décisions initiales restent intacts."""
import base64
import csv
import hashlib
import io
import json
import re
import shutil
import subprocess
import tempfile
from datetime import date, datetime
from pathlib import Path
from bilan import evaluer, references
from classement import classer
from commun import ATTENTE, RACINE, config, enregistrer, normaliser, securiser_cellule
from extraction import extraire_champs, valider_ligne
from revisions import historique

LOTS = ("perso", "demo", "essai")
REGLES = config("regles")
CHAMPS = config("champs")
FORMATS = {".png": b"\x89PNG\r\n\x1a\n", ".jpg": b"\xff\xd8", ".jpeg": b"\xff\xd8",
           ".pdf": b"%PDF-", ".txt": b""}
CIBLES = ("piece a fournir", "pieces a fournir", "pieces a joindre", "dossier a completer par",
           "merci de joindre", "documents a joindre", "veuillez joindre", "justificatif a fournir")


def moment():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def lecture_json(p, defaut):
    return json.loads(p.read_text(encoding="utf-8")) if p.is_file() else defaut


def executer(args, timeout=20):
    resultat = subprocess.run(args, capture_output=True, check=True, timeout=timeout)
    return resultat.stdout.decode("utf-8", errors="replace")


def langue_ocr():
    try:
        langues = executer(["tesseract", "--list-langs"], 5).splitlines()
        return next((lang for lang in ("fra","eng") if lang in langues), "")
    except (OSError, subprocess.SubprocessError):
        return ""


def lire_contenu(path, secours, langue):
    """Transcription prioritaire si elle est fournie, sinon lecture locale."""
    suffixe = path.suffix
    if suffixe == ".txt":
        try:
            return path.read_bytes().decode("utf-8-sig"), "TXT", []
        except UnicodeDecodeError as exc:
            raise ValueError("Le fichier TXT doit être encodé en UTF-8") from exc
    if secours.strip():
        return secours, "Transcription fournie", []
    notes = []
    if suffixe == ".pdf":
        try:
            texte = executer(["pdftotext", "-f", "1", "-l", "10", "-layout", str(path), "-"])
            if texte.strip():
                return texte, "Texte PDF · 10 premières pages max.", []
        except (OSError, subprocess.SubprocessError):
            notes.append("Lecture PDF indisponible")
    if langue:
        try:
            image = path
            if suffixe == ".pdf":
                prefixe = path.parent / "rendu"
                executer(["pdftoppm","-scale-to","1900","-singlefile","-png",str(path),str(prefixe)])
                image = prefixe.with_suffix(".png")
                notes.append("OCR limité à la première page du PDF")
            if langue == "eng":
                notes.append("Modèle anglais · vérifier les accents")
            texte = executer(["tesseract", str(image), "stdout", "-l", langue], 35)
            if texte.strip():
                return texte, "OCR · "+langue, notes
        except (OSError, subprocess.SubprocessError):
            pass
    return "", "Sans transcription", notes + ["Lecture impossible · compléter les champs à la main"]


def contexte(fiche):
    """Expérience indépendante de la prédiction et des étiquettes de référence."""
    lignes = fiche["texte_brut"].splitlines()
    ecartees = [i for i,l in enumerate(lignes) if normaliser(l).startswith(CIBLES)]
    copie = "\n".join(l for i,l in enumerate(lignes) if i not in ecartees)
    return ecartees, classer(copie, REGLES) if ecartees else fiche["decision"]


class Atelier:
    def __init__(self, racine=RACINE):
        self.base = Path(racine)
        self.dossier = self.base / "espace_local"
        self.langue = langue_ocr()

    def etat(self, lot):
        if lot not in LOTS:
            raise ValueError("Lot inconnu")
        return lecture_json(self.dossier/(lot+".json"), {"prives":{}, "actions":[], "rejets":[]})

    def sauver(self, lot, etat):
        enregistrer(self.dossier/(lot+".json"), etat)

    def importer(self, p):
        e = self.etat("perso")
        origine = p.get("provenance","").strip()[:100]
        jour = p.get("date","")
        erreur = valider_ligne(dict(id="P",provenance=origine,date_reception=jour),set())
        if erreur:
            raise ValueError(erreur)
        nom = Path(p.get("nom","document.txt")).name[:160]
        ext = Path(nom).suffix.lower()
        contenu = base64.b64decode(p.get("contenu",""),validate=True)
        if ext not in FORMATS or not contenu.startswith(FORMATS[ext]):
            raise ValueError("Format non pris en charge ou signature de fichier invalide")
        if len(contenu)>8*1024*1024:
            raise ValueError("Fichier trop grand (8 Mo maximum)")
        if ext==".txt" and b"\0" in contenu:
            raise ValueError("Le fichier TXT doit être en UTF-8")
        cle = hashlib.sha256(contenu).hexdigest()
        for doc in e["prives"].values():
            if doc["empreinte"]==cle:
                raise ValueError("Doublon de "+doc["id"]+" · fichier déjà présent")
        ident = f"P{len(e['prives'])+1:03d}"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/("source"+ext)
            path.write_bytes(contenu)
            texte,source,alertes = lire_contenu(path,p.get("secours",""),self.langue)
        if len(texte)>150000:
            raise ValueError("Texte trop long · maximum 150 000 caractères")
        champs, absents = extraire_champs(texte)
        if not texte.strip():
            alertes.append("document vide")
        e["prives"][ident] = dict(id=ident,nom_fichier=nom,ext=ext,empreinte=cle,provenance=origine,
            date_reception=jour,texte_brut=texte,source=source,alertes=alertes+absents,
            champs=champs,decision=classer(texte,REGLES))
        sources=self.dossier/"originaux"
        sources.mkdir(parents=True,exist_ok=True)
        (sources/(ident+ext)).write_bytes(contenu)
        e["actions"].append(dict(id=ident,date=moment(),type="Import",motif=nom,changements=[]))
        self.sauver("perso",e)
        return ident

    def rejet(self, nom, raison):
        e = self.etat("perso")
        e["rejets"].append(dict(date=moment(),fichier=str(nom)[:160],motif=raison))
        self.sauver("perso",e)

    def source(self, lot, ident):
        e = self.etat(lot)
        if not re.fullmatch(r"[A-Z][0-9]{3,8}",ident):
            raise ValueError("ID invalide")
        if lot=="perso":
            f = e["prives"].get(ident)
            if f:
                return self.dossier/"originaux"/(ident+f["ext"])
        else:
            for suffix in (".png",".txt"):
                path = self.base/"data"/lot/(ident+suffix)
                if path.is_file():
                    return path
        raise ValueError("Original absent")

    def charger(self, lot):
        e = self.etat(lot)
        docs,refs,events = e["prives"],[],[]
        if lot!="perso":
            origine = self.base/"etat"/lot
            docs = lecture_json(origine/"fiches.json",{})
            refs = references(self.base/"data"/lot/"reference.csv")
            for a in historique(origine):
                events.append(dict(id=a["id"],date=a["date"],type="Correction importée",motif=a["motif"],
                    changements=[dict(champ=a["champ"],avant=a["ancienne"],apres=a["nouvelle"])]))
        events.extend(e["actions"])
        b = evaluer(docs,refs)
        fiches,simulees = [],{}
        actions = {}
        for a in events:
            actions.setdefault(a["id"],[]).append(a)
        for ident, f in docs.items():
            lignes, simulation = contexte(f)
            simulees[ident] = dict(f,decision=simulation)
            journal = actions.get(ident,[])
            valeurs = dict(f["champs"],categorie=f["decision"]["prediction_initiale"])
            for a in journal:
                for ch in a["changements"]:
                    valeurs[ch["champ"]]=ch["apres"]
            verifie = bool(journal and journal[-1]["type"]=="Vérification")
            manquants = [k for k in CHAMPS if not valeurs.get(k)]
            # Repère de qualité adapté aux exemples du lot, jamais une correction automatique.
            code = valeurs.get("code_massar")
            doute = bool(code and not re.fullmatch(r"[A-Za-z][0-9]{9}",code))
            important = bool(lignes or manquants or doute or f["decision"]["prediction_initiale"]==ATTENTE)
            suffix = f.get("ext",".png" if lot=="demo" else ".txt")
            fiches.append(dict(f,actuel=valeurs,version=len(journal),verifie=verifie,lignes=lignes,
                                simulation=simulation,manquants=manquants,prioritaire=important,doute=doute,ext=suffix))
        return dict(lot=lot,docs=fiches,actions=events,rejets=e["rejets"],bilan=b,
                    experience=evaluer(simulees,refs),langue=self.langue,pdf=bool(shutil.which("pdftotext")),
                    regles=REGLES,jour=date.today().isoformat())

    def agir(self,p):
        lot = p["lot"]
        f = next((f for f in self.charger(lot)["docs"] if f["id"]==p["id"]),None)
        if not f or f["version"]!=p.get("version"):
            raise ValueError("Fiche modifiée ailleurs · actualisez cette page")
        action = p["action"]
        motif = p.get("motif","").strip()[:300]
        changes = []
        if action=="rouvrir":
            if not f["verifie"]:
                raise ValueError("Ce document est déjà ouvert")
            type_evt="Réouverture"
        else:
            if action not in ("sauver","verifier") or f["verifie"]:
                raise ValueError("Rouvrir la fiche avant de la modifier")
            for k,v in f["actuel"].items():
                val = p["valeurs"].get(k,v)
                if val is not None and not isinstance(val,str):
                    raise ValueError("Valeur invalide")
                val = val.strip() or None if val is not None else None
                if val and len(val)>500 and val!=v:
                    raise ValueError("Champ trop long")
                if k=="categorie":
                    if val not in [*REGLES["categories"],ATTENTE]:
                        raise ValueError("Catégorie inconnue")
                    if action=="verifier" and val==ATTENTE:
                        raise ValueError("Choisissez une catégorie avant de vérifier")
                if v!=val:
                    changes.append(dict(champ=k,avant=v,apres=val))
            if changes and not motif:
                raise ValueError("Ajoutez le motif de la correction")
            if not changes and action=="sauver":
                raise ValueError("Aucun changement à enregistrer")
            type_evt="Vérification" if action=="verifier" else "Correction"
        e=self.etat(lot)
        e["actions"].append(dict(id=f["id"],date=moment(),type=type_evt,motif=motif or
                              ("Contrôle manuel" if action=="verifier" else "Nouvelle lecture"),changements=changes))
        self.sauver(lot,e)

    def exporter(self,lot,choix):
        s=self.charger(lot)
        lignes=[]
        if choix=="journal":
            noms=["date","id","action","motif","changements"]
            for a in s["actions"]:
                lignes.append([a["date"],a["id"],a["type"],a["motif"],json.dumps(a["changements"],ensure_ascii=False)])
        elif choix=="rejets":
            noms=["date","fichier","motif"]
            lignes=[[r[k] for k in noms] for r in s["rejets"]]
        elif choix in ("fiches","erreurs","attentes","ouverts"):
            noms=["id","provenance","date","lecture","référence","initiale","motif","finale","vérifié",*CHAMPS]
            for f in s["docs"]:
                if choix=="ouverts" and f["verifie"]:
                    continue
                if choix in ("erreurs","attentes") and f["id"] not in s["bilan"][choix]:
                    continue
                lignes.append([f["id"],f["provenance"],f["date_reception"],f["source"],s["bilan"]["references"].get(f["id"]),
                               f["decision"]["prediction_initiale"],f["decision"]["motif"],f["actuel"]["categorie"],
                               "oui" if f["verifie"] else "non",*[f["actuel"][k] for k in CHAMPS]])
        else:
            raise ValueError("Export indisponible")
        out=io.StringIO()
        writer=csv.writer(out)
        writer.writerow(noms)
        writer.writerows([[securiser_cellule(v) for v in row] for row in lignes])
        return out.getvalue().encode("utf-8-sig")
