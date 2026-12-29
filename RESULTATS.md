# Résultats du lot fictif • TriDoc

Mesure en mode transcription, sur les décisions initiales, avant correction.

| Indicateur | Effectif | Taux |
| --- | --- | --- |
| Couverture | 27/30 | 90,0 % |
| Exactitude des classés | 26/27 | 96,3 % |
| Part correcte sur le lot | 26/30 | 86,7 % |

- Erreurs de catégorie : D023.
- À vérifier : D017, D021, D025.
- Références anormales : aucune.
- Le rapport local exports/demo/rapport.html affiche les effectifs et la matrice. Les observations des tests sont dans exports/tests_tout.csv.

## Vérification de D017
Le barème attribue 3 points à « convocation », 3 points à « attestation de scolarité » et 0 à Relevé. Le maximum est partagé. Le programme a obtenu {'Attestation': 3, 'Relevé': 0, 'Convocation': 3}. Décision initiale : à vérifier. Le scénario de remise rejoue la correction vers Convocation puis rouvre la fiche. La comparaison du texte sauvegardé et du fichier initial a réussi.

## Limites
Une pièce demandée peut faire basculer le classement. D023 illustre ce risque. Les étiquettes de référence ne sont consultées que pour l'évaluation. Le seuil et les mots-clés sont choisis pour ce jeu fictif. Ces résultats ne constituent pas une mesure de qualité d'un moteur OCR. Toute nouvelle mise en page doit être testée séparément.

## Lecture en contexte · simulation complémentaire

La consigne de classement par mots-clés reste la règle initiale. La variante écarte, sur une copie du texte, des lignes commençant par des formulations explicites de demande de pièces, par exemple « pièce à fournir » ou « dossier à compléter par ». Elle ne consulte pas les références pour décider. Ce n’est pas un modèle entraîné.

| Méthode sur les 30 transcriptions | Justes | Erreurs | À vérifier | Couverture | Exactitude des classés |
|---|---:|---:|---:|---:|---:|
| Texte intégral | 26 | 1 | 3 | 27/30 | 26/27 |
| Simulation sans les demandes de pièces | 27 | 0 | 3 | 27/30 | 27/27 |

D017 passe d’une égalité à Convocation avec 3 points. D023 ne reçoit plus les 3 points liés à l’attestation demandée. Le relevé obtient 2 points, sous le seuil de 3. La simulation demande donc une lecture humaine au lieu de proposer une mauvaise catégorie. D021 et D025 restent à vérifier. Les 3 dossiers concernés par la vérification ne sont donc plus exactement les mêmes.

Cette variante a été conçue après observation du lot. Il s’agit d’un résultat exploratoire sur ces transcriptions, sans preuve de généralisation à des fichiers indépendants. Une demande de pièce formulée autrement ou couvrant plusieurs lignes pourrait échapper à la règle. Une ligne écartée pourrait aussi contenir un indice utile. Le bouton de vérification enregistre la décision humaine séparément des deux méthodes. Les formules, la matrice initiale et les exports d’erreurs reposent sur les prédictions d’origine.

## Baseline Machine Learning · Naive Bayes multinomial (LOOCV)

Pour répondre à la mention « modèles de machine learning » de la description du sujet tout en conservant le classement par mots-clés exigé (Exigence 3), [ml_classifieur.py](ml_classifieur.py) ajoute un classifieur probabiliste **Naive Bayes multinomial** avec lissage de Laplace (`alpha=1.0`), écrit uniquement avec la bibliothèque standard Python.

Chaque document est évalué en validation croisée **Leave-One-Out (LOOCV)** : pour prédire le document `i`, le modèle est entraîné uniquement sur les 29 autres documents (aucune fuite de données).

| Méthode sur les 30 transcriptions | Justes | Erreurs | À vérifier | Couverture | Exactitude des classés | Part correcte |
|---|---:|---:|---:|---:|---:|---:|
| Mots-clés (Exigence 3) | 26 | D023 | D017, D021, D025 | 90,0 % (27/30) | 96,3 % (26/27) | 86,7 % (26/30) |
| Naive Bayes (LOOCV, `alpha=1.0`, sans seuil) | 29 | D023 | aucune | 100,0 % (30/30) | 96,7 % (29/30) | 96,7 % (29/30) |
| Naive Bayes (LOOCV, `alpha=1.0`, `--seuil 0.7`) | 29 | aucune | D023 | 96,7 % (29/30) | 100,0 % (29/29) | 96,7 % (29/30) |

- **D017** (égalité 3–3 par mots-clés) : classé `Convocation` avec 86,9 % de confiance.
- **D021** et **D025** (score 1 < seuil par mots-clés) : classés `Convocation` (99,9 %) et `Attestation` (99,3 %).
- **D023** (seule erreur commune) : prédit `Attestation` à seulement **65,5 %** (`Relevé` à 33,4 %), à cause de l’attestation demandée en pièce jointe. Avec `--seuil 0.7`, il repasse automatiquement en « à vérifier ».

Ces scores restent exploratoires sur un lot de **30 documents fictifs** et ne prouvent pas la performance sur des scans réels variés. Les décisions initiales de TriDoc et l’interface Studio continuent d’utiliser les mots-clés pondérés conformément à l’Exigence 3.
