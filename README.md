# Dakar Saly Ledger

CONTEXTE

Dans l'espace administrateur de somust-senegal.com (/admin), je veux ajouter un module « Comptabilité » complet pour gérer l'argent de mes 4 établissements : SOMUST Dakar, SO ICY Dakar, SOMUST Saly (Mbour) et SO ICY Saly (Mbour). Il couvre les entrées, les sorties, les encaissements, les caisses et comptes, la TVA et les rapports. Ne change ni les pages existantes, ni le style de l'admin (sombre et orange), ni le fonctionnement des commandes. Devise : FCFA (XOF), sans décimales, format « 10 000 FCFA ». Fuseau horaire : Africa/Dakar.



ÉTAPE 0 : ANALYSE

Analyse d'abord le code (commandes, paiements, statuts, établissements, livreurs, rôles et droits, journal d'activité, rapports, stockage des fichiers). Réutilise l'existant, ne duplique rien. Résume-moi ton plan avant de coder.



MENU

Ajouter un groupe « Comptabilité » dans le menu latéral (organisation en groupes), avec les sous-pages ci-dessous.



DROITS PAR VILLE (PRIORITÉ ABSOLUE)

- Chaque utilisateur a un périmètre d'accès par ville (Dakar, Saly/Mbour), modifiable par le propriétaire dans « Personnel ».

- Comptable Dakar : voit et gère uniquement SOMUST Dakar et SO ICY Dakar. Comptable Saly/Mbour : uniquement SOMUST Saly et SO ICY Saly. Un comptable ne voit rien de l'autre ville : ni données, ni totaux, ni graphiques, ni comptes, ni justificatifs, ni exports, ni résultats de recherche.

- Le filtre est appliqué CÔTÉ SERVEUR sur toutes les requêtes (pages, API, exports, recherche, fichiers, adresses saisies à la main), jamais seulement masqué dans l'interface. Le sélecteur d'établissement ne propose que les établissements de sa ville.

- Propriétaire : toutes les villes et tous les paramètres. Les dépenses communes aux deux villes et les paramètres généraux sont réservés au propriétaire.

- Caissière : encaisse et fait la clôture de caisse de son établissement, voit uniquement sa caisse du jour. Livreur : voit uniquement ses propres encaissements et remises. Les autres rôles n'ont aucun accès.

- Toutes les actions sont inscrites dans le journal d'activité existant.



1. TABLEAU DE BORD COMPTABLE

Filtres : jour, semaine, mois, année ou période libre, par établissement, par concept (dans le périmètre de l'utilisateur). Indicateurs : chiffre d'affaires HT et TTC, dépenses, résultat, TVA à reverser, soldes de chaque caisse et compte, factures à payer, écarts de caisse. Graphiques : recettes contre dépenses, dépenses par catégorie, ventes par mode de paiement, comparaison entre établissements, avec la période précédente.



2. ENCAISSEMENTS (LIVREURS ET CAISSIÈRES)

- Chaque commande payée crée un encaissement lié : qui a encaissé (livreur ou caissière), mode (espèces, Wave, Orange Money, carte), montant, heure, établissement.

- Mobile money : référence de transaction obligatoire, avec contrôle des doublons. Si le paiement arrive sur le numéro d'un livreur ou d'une caissière, il reste « à reverser » jusqu'au reversement sur le compte de l'établissement.

- Espèces : remise en caisse avec contrôle du montant et écart justifié, par livreur et par jour.

- Une commande annulée ou remboursée crée une écriture d'annulation.



3. ENTRÉES (RECETTES)

Automatiques à partir des commandes (produits, frais de livraison à part, TVA par ligne), et manuelles (ventes sur place, apport de fonds, autres recettes) avec date, montant, compte, établissement, note. Import des commandes existantes à partir d'une date choisie, sans doublons.



4. SORTIES (DÉPENSES)

- Formulaire : date, montant TTC, taux de TVA, TVA déductible (oui/non), catégorie, établissement, fournisseur, mode de paiement, compte débité, description, justificatif (photo ou PDF), statut (payé / à payer avec échéance).

- Catégories par défaut, modifiables : matières premières, emballages, salaires et primes, loyer, électricité, eau, gaz, internet et téléphone, carburant et transport de livraison, entretien, marketing, matériel, impôts et taxes, frais Wave / Orange Money / bancaires, divers.

- Dépenses récurrentes créées chaque mois avec rappel avant validation.

- Justificatifs stockés en PRIVÉ (jamais d'adresse publique), visibles seulement par les personnes autorisées pour la ville.



5. CAISSES ET COMPTES

Par établissement : caisse espèces, Wave, Orange Money, banque. Soldes automatiques, transferts entre comptes d'une même ville, solde d'ouverture, clôture de caisse journalière (attendu, compté, écart, motif, validation).



6. FOURNISSEURS ET DETTES

Fiches fournisseurs, factures à payer, paiements partiels, échéances, solde dû, alertes de retard.



7. TVA (ACTIVÉE PAR DÉFAUT)

- Taux par défaut 18 %, modifiable. Prix du site considérés TTC : HT = TTC divisé par 1,18, arrondi au FCFA, TVA = TTC moins HT. Exemple : 10 000 FCFA TTC = 8 475 HT + 1 525 de TVA.

- TVA collectée (ventes) et TVA déductible (dépenses) = TVA à reverser, par mois, par ville et par établissement. Rapport de TVA exportable.

- Option pour afficher « dont TVA » sur les factures et reçus, sans changer leur design (à confirmer avec mon comptable : traitement des frais de livraison).



8. JOURNAL COMPTABLE

Toutes les écritures avec filtres (date, établissement, compte, catégorie, type, montant) et recherche. Numérotation unique, lien vers la commande d'origine. Aucune suppression : correction par écriture d'annulation. Historique de qui a modifié quoi et quand.



9. RAPPORTS ET EXPORTS

Compte de résultat simplifié, flux de trésorerie, ventes par établissement, concept, catégorie, produit, mode de paiement et encaisseur, dépenses par fournisseur et catégorie, impayés, dettes, TVA. Exports Excel/CSV et PDF avec en-tête (établissement, ville, période). Marge par produit en option.



10. PARAMÈTRES COMPTABLES (propriétaire)

Catégories, comptes, modes de paiement, TVA, verrouillage d'une période après clôture mensuelle (réouverture réservée au propriétaire), numérotation.



SÉCURITÉ ET QUALITÉ

Calculs validés côté serveur, opérations atomiques, aucune suppression définitive, sauvegarde avant migration, migrations sûres, script d'initialisation sans doublons. Messages en français, saisie rapide sur mobile (caissières et livreurs), tableaux paginés. Aucune régression sur le site client et les commandes.



PHASES

Phase 1 : droits par ville, tableau de bord, encaissements, entrées, dépenses avec justificatifs, caisses et comptes, TVA, journal, exports.

Phase 2 : clôture de caisse, remises des livreurs, fournisseurs et dettes, dépenses récurrentes, verrouillage de période, marge par produit.



TESTS

Comptable Dakar qui tente d'ouvrir des données de Saly (adresse saisie à la main, API, export, recherche) : refus total, et inversement. Livreur et caissière : encaissement espèces et Wave, référence en double refusée, paiement « à reverser ». Calcul TVA (10 000 FCFA TTC = 8 475 + 1 525). Commande payée puis annulée, dépense avec justificatif, transfert entre comptes, écart de caisse, totaux cohérents entre tableau de bord, journal et rapports, aucune régression.



LIVRABLE

Code fonctionnel, puis résumé court : pages créées, règles de calcul et de droits, fichiers modifiés, comment créer un compte comptable avec sa ville.

CONTEXTE

Dans l'espace administrateur de somust-senegal.com (/admin), je veux ajouter un module « Comptabilité » complet pour gérer l'argent de tous mes établissements : SOMUST Dakar, SOMUST Saly, SO ICY Dakar, SO ICY Saly. Il couvre les entrées (ventes et autres recettes), les sorties (dépenses), les caisses et comptes, et les rapports. Ne change ni les pages existantes, ni le style de l'admin (sombre et orange), ni les commandes actuelles. Devise : FCFA (XOF), sans décimales, format « 10 000 FCFA ». Fuseau horaire : Africa/Dakar.



ÉTAPE 0 : ANALYSE

Analyse d'abord le code (commandes, paiements, statuts, établissements, livreurs, rôles et droits, journal d'activité, rapports, stockage des fichiers). Réutilise l'existant, ne duplique rien. Résume-moi ton plan avant de coder.



MENU

Ajouter un groupe « Comptabilité » dans le menu latéral (dans la nouvelle organisation en groupes), avec les sous-pages ci-dessous.



1. TABLEAU DE BORD COMPTABLE

Filtres : jour, semaine, mois, année ou période libre, par établissement, par concept ou global. Indicateurs : chiffre d'affaires, dépenses, résultat (recettes moins dépenses), soldes de chaque caisse et compte, factures à payer, écarts de caisse. Graphiques : recettes contre dépenses dans le temps, dépenses par catégorie, ventes par mode de paiement, comparaison entre établissements. Comparaison avec la période précédente.



2. ENTRÉES (RECETTES)

- Automatiques : chaque commande payée ou livrée crée une écriture liée (montant des produits, frais de livraison à part, mode de paiement, établissement, concept, date). Une commande annulée ou remboursée crée une écriture d'annulation.

- Manuelles : ventes sur place ou hors site, apport de fonds, autres recettes, avec date, montant, compte, établissement, note.

- Import des commandes existantes à partir d'une date que je choisis, sans doublons.



3. SORTIES (DÉPENSES)

- Formulaire : date, montant, catégorie, sous-catégorie, établissement (ou « commun »), fournisseur, mode de paiement, compte débité, description, justificatif (photo ou PDF), statut (payé / à payer avec échéance).

- Catégories par défaut, modifiables : matières premières et ingrédients, emballages, salaires et primes, loyer, électricité, eau, gaz, internet et téléphone, carburant et transport de livraison, entretien et réparations, marketing et publicité, matériel, impôts et taxes, frais Wave / Orange Money / bancaires, divers.

- Dépenses récurrentes (loyer, salaires) : création automatique chaque mois, avec rappel avant validation.

- Les justificatifs sont stockés en PRIVÉ (jamais accessibles par une adresse publique), consultables seulement par les personnes autorisées.



4. CAISSES ET COMPTES

- Comptes : caisse espèces de chaque établissement, Wave, Orange Money, banque.

- Soldes calculés automatiquement, transferts entre comptes (ex. dépôt d'espèces à la banque), solde d'ouverture saisissable.

- Clôture de caisse journalière : montant attendu, montant compté, écart avec motif, validation.

- Espèces des livreurs : encaissements à la livraison par livreur, remise en caisse avec contrôle et écart.



5. FOURNISSEURS ET DETTES

Fiche fournisseur (nom, téléphone, produits), factures à payer, paiements partiels, échéances, solde dû par fournisseur, alertes sur les factures en retard.



6. JOURNAL COMPTABLE

Liste de toutes les écritures (entrées, sorties, transferts, annulations) avec filtres (date, établissement, compte, catégorie, type, montant) et recherche. Numérotation unique, lien vers la commande ou la facture d'origine. Aucune suppression : une erreur se corrige par une écriture d'annulation. Historique de qui a modifié quoi et quand.



7. RAPPORTS ET EXPORTS

- Compte de résultat simplifié (recettes, dépenses par catégorie, résultat), flux de trésorerie, ventes par établissement, concept, catégorie, produit et mode de paiement, dépenses par fournisseur et par catégorie, liste des impayés et des dettes.

- Exports Excel/CSV et PDF pour mon comptable, avec en-tête (établissement, période).

- Marge par produit en option, avec coût de revient saisissable.



8. PARAMÈTRES COMPTABLES

Catégories, comptes, modes de paiement, TVA activable avec taux modifiable (désactivée par défaut), verrouillage d'une période après clôture mensuelle (avec réouverture réservée au propriétaire), exercice, numérotation.



DROITS ET SÉCURITÉ

- Rôles : propriétaire (tout), comptable (tout, sauf rôles et paramètres de sécurité), gérant d'établissement (son établissement seulement, saisie de dépenses et clôture de caisse), autres rôles sans accès.

- Montants et calculs validés côté serveur, opérations atomiques, aucune suppression définitive, toutes les actions inscrites dans le journal d'activité existant.

- Sauvegarde avant migration, migrations sûres, script d'initialisation (catégories, comptes) sans doublons.



QUALITÉ

Messages et validations en français, saisie rapide au clavier et sur mobile (le gérant saisit depuis son téléphone), tableaux paginés et rapides, aucun changement du fonctionnement actuel des commandes et du site client.



PHASES

Phase 1 : tableau de bord, entrées automatiques et manuelles, dépenses avec justificatifs, caisses et comptes, journal, exports.

Phase 2 : clôture de caisse, espèces des livreurs, fournisseurs et dettes, dépenses récurrentes, TVA, verrouillage de période, marge par produit.



TESTS

Commande payée puis annulée, paiement à la livraison avec remise d'espèces, dépense avec justificatif, transfert entre comptes, clôture avec écart, filtres par établissement, droits de chaque rôle, exports, totaux cohérents entre tableau de bord, journal et rapports, aucune régression.



LIVRABLE

Code fonctionnel, puis résumé court : pages créées, règles de calcul, fichiers modifiés, comment saisir une dépense et clôturer une caisse.



Je veux un nouveau plateforme

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7576a441-ef6b-4159-aa88-8d9b8bf4c490).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
