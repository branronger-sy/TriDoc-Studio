# TriDoc Studio

**Issam et Oussama · Sujet 2 · Gestion intelligente des documents avec OCR et IA**

TriDoc lit un document, extrait le nom, le code Massar, la filière et l’année universitaire, puis propose une catégorie selon des mots-clés pondérés. Dans le navigateur, on peut comparer l’original à sa transcription, comprendre le score, corriger les champs et exporter les résultats en CSV.

**Pour essayer les 30 documents fictifs, il suffit de Python 3.10 ou plus récent et d’un navigateur récent.** Le serveur, les exemples et les polices fonctionnent en local. Aucun compte, clé API ou paquet Python externe n’est nécessaire.

## Démarrer depuis GitHub

Dans le menu **Code**, choisir **Download ZIP**, extraire toute l’archive et ouvrir un terminal dans le dossier contenant `studio.py`. Avec Git, on peut aussi copier l’adresse HTTPS du dépôt et remplacer `URL_DU_DEPOT` dans la première commande.

```sh
git clone URL_DU_DEPOT TriDoc-Studio
cd TriDoc-Studio
```

### Windows (PowerShell)

```powershell
py -3 --version
py -3 requirements.py
py -3 studio.py
```

Si `py` est introuvable, essayer `python` à la place de `py -3`. Vérifier que la version affichée est au moins 3.10.

### Linux et macOS

```sh
python3 --version
python3 requirements.py
python3 studio.py
```

Le contrôle `requirements.py` est facultatif. Il vérifie les fichiers et indique les outils PDF et OCR disponibles. **« absent » pour ces outils n’empêche pas la démonstration.** Le fichier `requirements.txt` documente les dépendances pour pip. Il ne contient aucun paquet à installer.

Le navigateur s’ouvre généralement sur [127.0.0.1:8765](http://127.0.0.1:8765/). Si ce port est occupé, TriDoc en choisit un autre. **Utiliser l’adresse affichée dans le terminal**, garder le terminal ouvert et arrêter le serveur avec **Ctrl+C**. Lancer une seule instance par dossier.

Pour choisir un autre port sans ouvrir automatiquement le navigateur, lancer `python3 studio.py --port 9000 --sans-navigateur`. Ouvrir ensuite l’adresse indiquée. L’interface a besoin du serveur Python pour charger les documents.

## Première visite en deux minutes

1. Dans **Démonstration**, chercher **D017**. La convocation demande une attestation en pièce jointe. Le classement initial donne 3 points à chaque catégorie. Cliquer sur **Simuler sans cette ligne** pour voir « Convocation » l’emporter. La simulation ne modifie pas la fiche. **Historique** montre la correction déjà fournie.
2. Ouvrir **Mesures**. Sur 30 documents, 27 sont classés et 26 sont justes. **D023** est la seule erreur initiale. La simulation le renvoie en vérification. [Voir les résultats détaillés](RESULTATS.md).
3. Dans **Vérification**, choisir **Cas limites** et chercher **X001**. Cette fiche volontairement vide doit rester consultable avec une alerte.
4. Cliquer sur **Importer**, choisir `data/demo/D001.txt`, puis **Importer et analyser**. Dans **Mes documents**, la fiche doit indiquer « Nora Exemple » et « Attestation ». Un second import du même fichier est refusé comme doublon.
5. Relire les champs, puis cliquer sur **Marquer comme vérifié**. Pour corriger une valeur, saisir aussi un motif. **Enregistrer la correction** garde la fiche ouverte. Consulter **Journal**, puis **Exporter → Toutes les fiches** pour télécharger le CSV du lot actif.

## Tests et rapport HTML

Arrêter le Studio ou ouvrir un deuxième terminal dans le même dossier. Sous Windows, remplacer `python3` par `py -3`.

```sh
python3 verifier.py tout
python3 tests_studio.py
python3 tests_ml.py
python3 ml_classifieur.py demo
python3 app.py demo
```

| Commande | Résultat attendu |
| --- | --- |
| `verifier.py tout` | 12 tests et contrôles d’intégration, puis `OK \| tout`. Détails dans `exports/tests_tout.csv`. |
| `tests_studio.py` | 9 tests, puis `OK`. Le test du serveur utilise un port local temporaire sur `127.0.0.1`. |
| `tests_ml.py` | 5 tests unitaires du classifieur Naive Bayes (lissage de Laplace, seuil, LOOCV). |
| `ml_classifieur.py demo` | Tableau comparatif entre mots-clés (Exigence 3) et Naive Bayes (LOOCV). Option `--seuil 0.7` pour renvoyer les prédictions peu sûres en « à vérifier ». |
| `app.py demo` | Ouvrir `exports/demo/rapport.html` dans le navigateur pour consulter le rapport généré (avec le tableau comparatif ML). |

> Astuce Windows : si `py` et `python` ouvrent le Microsoft Store mais que `uv` est installé, remplacer `python3` par `uv run --no-project python`.

Le [guide de la ligne de commande](GUIDE-CLI.md) détaille les corrections et le mode OCR. Les rapports générés dans `exports/` restent sur chaque machine.

## Images et PDF en option

L’import accepte les fichiers TXT UTF-8, PNG, JPG, JPEG et PDF de **8 Mo maximum par fichier**. On peut aussi coller du texte. Pour un seul scan ou PDF, une transcription saisie manuellement est prioritaire.

| Besoin | Outil système à rendre accessible dans le `PATH` |
| --- | --- |
| Lire le texte d’un PDF | Poppler, commande `pdftotext` (10 premières pages au maximum) |
| Lire une image | Tesseract avec le modèle français `fra`. Le Studio peut utiliser `eng` avec un avertissement. |
| Lire un PDF scanné | Poppler, commande `pdftoppm`, et Tesseract (première page uniquement) |

Sur Ubuntu ou Debian, on peut installer les outils facultatifs avec `sudo apt install tesseract-ocr tesseract-ocr-fra poppler-utils`. Sur les autres systèmes, installer Tesseract avec les données françaises et Poppler, puis ajouter les dossiers des exécutables au `PATH`. Ouvrir un nouveau terminal, relancer `requirements.py` puis le Studio. Pour essayer l’OCR, importer `data/demo/D001.png` sans transcription et contrôler le code Massar.

## Données locales et partage

- `data/demo/` et `data/essai/` contiennent les exemples fictifs. Le Studio utilise aussi les deux fichiers `etat/*/fiches.json` et la correction D017 dans `etat/demo/historique_initial.json`. Conserver ces fichiers avec le code.
- `espace_local/` conserve les originaux importés, les corrections du Studio et les rejets. Les documents restent en clair sur l’ordinateur. Utiliser des fichiers de confiance et réserver les exemples fictifs aux démonstrations partagées.
- Le premier changement en ligne de commande crée un journal local `etat/<lot>/historique.json`. Le Studio lit aussi ce journal. Les actions effectuées dans le navigateur restent indépendantes du rapport HTML.
- Git ignore les données personnelles du Studio, les journaux locaux, les résultats OCR, `exports/`, `video/` et `rendus/`. Avant de publier, vérifier la liste avec `git status --short`. Un fichier déjà suivi reste suivi même après ajout au `.gitignore`.

## تشغيل سريع بالعربية

نزّل المشروع من **Code → Download ZIP** وفكّ الضغط كاملًا. افتح الطرفية في المجلد الذي يحتوي على `studio.py`. تحتاج إلى Python 3.10 أو أحدث. شغّل `py -3 studio.py` على Windows أو `python3 studio.py` على Linux وmacOS، ثم افتح الرابط الظاهر في الطرفية. لا تحتاج إلى تثبيت مكتبات لتجربة الأمثلة.

اختر **Démonstration** ثم **Mesures**. إذا ظهر 30 مستندًا منها 26 مصنّفة بشكل صحيح، فبيانات العرض تعمل. لتجربة الاستيراد، اختر **Importer** ثم الملف `data/demo/D001.txt` واضغط **Importer et analyser**. لإيقاف الخادم اضغط **Ctrl+C**.
