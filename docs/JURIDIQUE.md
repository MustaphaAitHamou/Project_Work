# Suivi juridique interne de Tamurt Jobs

> Document interne (non publié), mis à jour le 2 décembre 2026. Il recense ce qui est vérifié, ce
> qui est prêt mais pas activable, et ce qui bloque réellement, avec sa portée. Les pages publiques
> (content/legal) ne contiennent aucune annotation de travail : une information obligatoire
> inconnue n'y est simplement pas affichée, et elle est listée ici et par `npm run legal:check`.
> Ce document n'est pas un avis juridique.

## 1. Mécanisme

- **Source unique des informations de l'éditeur** : `content/legal/publisher.json`.
  - Les textes utilisent des repères `{{clé}}`.
  - Une ligne dont la valeur est `null` n'est pas affichée.
  - Renseigner une valeur (par exemple `"phone": "+1 505 …"`) l'affiche partout où elle est
    prévue, sans retoucher les textes.
- **Contrôle de complétude** : `npm run legal:check`.
  - Il échoue tant qu'une information obligatoire manque.
  - Le déploiement de production (`deploy-iglao.yml`) l'exécute avant toute mise en ligne : un
    texte incomplet ne peut pas partir en production. La préproduction n'est pas concernée.
- **Tests** : `tests/unit/legal-content.test.ts` et `tests/e2e/launch-final.spec.ts`. Ils
  vérifient :
  - aucune formulation provisoire ;
  - l'adresse d'Albuquerque ;
  - l'absence d'adresse privée, de mention du SS-4 et d'EIN ;
  - les coordonnées d'Iglao ;
  - les liens ;
  - l'offre de lancement ;
  - la date de mise à jour ;
  - l'absence de défilement horizontal à 360 px.

## 2. Identité de Tamurt Services LLC

| Information | Valeur publiée | Source | Qualification |
| --- | --- | --- | --- |
| Dénomination | Tamurt Services LLC | déclaration à l'IRS (formulaire SS-4), conservée par le propriétaire, jamais versée au dépôt | document IRS |
| Forme | LLC à associé unique, État du Nouveau-Mexique | même déclaration ; confirmation du propriétaire (LLC constituée) | publiée comme « constituée dans l'État du Nouveau-Mexique » |
| Adresse | 500 4th St NW, Suite 102 #1994, Albuquerque, NM 87102, United States | adresse de correspondance déclarée à l'IRS | publiée comme **adresse de correspondance** uniquement (pas comme siège statutaire, pas comme preuve de résidence fiscale) |
| Activité | services numériques | même déclaration | — |
| Date de début d'activité déclarée à l'IRS | **non publiée** | même déclaration | ce n'est pas une date d'immatriculation certifiée |
| EIN | **non publié** | demande en cours à l'IRS | affiché automatiquement dès qu'il sera renseigné (`ein`) |
| N° d'enregistrement au Nouveau-Mexique | **non publié** | — | distinct de l'EIN ; voir § 5 |

Jamais publiés (site, dépôt, journaux) : le formulaire SS-4 et ses autres informations, l'identité
et les coordonnées personnelles de son signataire, toute adresse personnelle du propriétaire et toute
ancienne adresse française de Tamurt Shopping.
- `tests/unit/legal-content.test.ts` et `tests/e2e/launch-final.spec.ts` le vérifient.
- Les lieux privés y sont contrôlés par empreinte (`tests/helpers/private-places.ts`), pour que le
  dépôt, public, ne les nomme pas.

Tamurt Shopping (lu le 02/12/2026) indique encore « LLC en cours de constitution ».
- Information obsolète d'après le propriétaire ; elle n'est pas reprise dans Tamurt Jobs.
- Ce site n'a pas servi de source pour l'identité ou l'adresse de la LLC.

## 3. Résolu

| Sujet | Ce qui a été fait |
| --- | --- |
| Bandeau « Projet de document… » et annotations `[À COMPLÉTER]`, `[À VALIDER]`, `[À CONFIRMER]` | supprimés des 12 pages (FR/EN) et des messages de l'interface ; le fond de chaque point a été traité (ci-dessous) ; date « Dernière mise à jour : 2 décembre 2026 » |
| Mentions légales | réécrites en 10 rubriques (éditeur, LLC, adresse de correspondance, contacts, direction de la publication, hébergement, propriété intellectuelle, contenus, signalement, confidentialité) |
| Hébergeur | Iglao, exploité par ATM, F85 Quartier Le Pont, 07580 Saint-Pons, France, +33 9 72 360 160 — tel que publié par Iglao (iglao.com/legal.php, lu le 02/12/2026). Ce sont les éléments exigés par la LCEN (art. 1-1) : nom, adresse, téléphone. Voir § 4 sur le SIREN. |
| Base de données | Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513 (conditions de Supabase, lues le 02/12/2026) |
| Prestataires de la politique de confidentialité | Iglao (ATM, France) ; Supabase Pte. Ltd. (Singapour) ; Plus Five Five, Inc. (Resend, États-Unis, certifié DPF UE–États-Unis et extension UK, clauses types dans son DPA) ; Cloudflare, Inc. (101 Townsend St, San Francisco, CA 94107, certifié DPF) ; Functional Software, Inc. (Sentry) ; Stripe (responsable de ses propres traitements) ; Google (publicité, si activée). Vercel n'héberge que la préproduction (non publique) : il n'est pas cité dans les textes publics. |
| CGU | finalisées : âge minimum 16 ans, gratuité candidats, anonymisation et ses limites (pas de garantie à 100 %), modération humaine motivée, contestation, droit applicable (voir § 7) |
| CGV recruteurs | finalisées et alignées sur le code : prix HT, récapitulatif avant paiement, offre de lancement, renouvellement, résiliation, clôture, date limite, échec de paiement (grâce de 3 jours), suspension, réactivation, remboursements (double prélèvement, erreur technique), modification de prix (abonnements en cours inchangés), facturation, taxes |
| Offre de lancement | gratuit jusqu'au 31/12/2026 23:59:59 (Paris), sans carte, aucun prélèvement automatique, pause sans suppression, souscription anticipée par case à cocher, date et montant du premier prélèvement affichés |
| Confidentialité | finalisée : responsable, catégories, finalités et bases, destinataires, transferts, durées, droits, sécurité, décisions automatisées, âge |
| Durées de conservation | confrontées au référentiel CNIL « gestion des ressources humaines » (2026) : candidat non retenu ou vivier = au plus 2 ans après le dernier contact → candidatures anonymisées 24 mois après la clôture (36 mois au plus après l'envoi). Nouvelles purges automatiques : journal d'accès 12 mois, journal d'administration 3 ans, signalements anonymisés 12 mois après décision, demandes de droits 3 ans, factures 10 ans (migration `20261202100000_retention_periods.sql`). |
| Contestation | les e-mails et l'interface n'invitent plus à « répondre à l'e-mail » (aucune boîte de réponse n'existe) : ils renvoient aux moyens de contact des mentions légales |
| Droit à l'effacement (RGPD, art. 17) | **défaut corrigé** : la suppression d'un compte échouait dès que la personne figurait comme auteur dans un journal (export de ses données, téléchargement d'un CV, action d'administration). L'auteur est désormais retiré du journal, sans autre modification possible (migration `20261202120000_account_deletion_journals.sql`, test d'intégration `retention-and-erasure`). |
| TVA | analyse et règles codées (docs/FISCALITE.md) ; cas non établis exclus de la facturation |
| AdSense | identifiant éditeur `ca-pub-4180830143130482` intégré (balise de vérification, `/ads.txt`) ; aucune annonce sans l'interrupteur du back-office ; voir § 6 |
| Placement (France) | activité de placement au sens de l'art. L5321-1 du Code du travail ; déclaration préalable supprimée (décret n° 2012-539) ; gratuité pour les candidats respectée (CGU 4.1) ; aucune autorisation administrative n'est revendiquée |
| Non-discrimination | contrôles automatiques → modérateur humain ; motifs en FR, EN, ES, AR et désormais DE, IT, PT, NL ; règles des annonces en France rappelées dans les CGV (français, pas de limite d'âge : L5331-1 et s.) |

## 4. Préparé, mais non activable

| Sujet | État | Ce qui manque | Portée |
| --- | --- | --- | --- |
| Facturation (récapitulatif HT + taxes + total) | code prêt, testé en mode test | choix du profil fiscal `BILLING_TAX_PROFILE` (FISCALITE.md) ; tant qu'il vaut `undetermined`, les entreprises établies en France ne peuvent pas souscrire | Stripe live |
| Avoirs Stripe en cas de remboursement avec TVA | à brancher si `fr_established` | décision fiscale | Stripe live |
| Publicité AdSense | balise, `ads.txt`, emplacements, CSP, CMP de Google prévue | site public sur tamurtjobs.com ; approbation Google ; message de consentement à publier dans AdSense ; accord du propriétaire | AdSense |
| Allemagne, Italie, Portugal | ajoutés **fermés** (migration `20261202110000`) ; vérification des entreprises par VIES ; checklist de conformité créée | voir § 8 | pays concernés |
| Langues de, it, pt, nl | interface traduite ; textes juridiques affichés en anglais avec un avis | relecture native | — |
| Hébergeur Iglao : identité exacte | voir ci-dessous | confirmation de l'entité contractante | production |

**Incohérence relevée chez Iglao.**
- Ce que publie Iglao :
  - ses mentions désignent « ATM, immatriculée sous le numéro 930 068 143 », avec la TVA
    FR23930068143 ;
  - son pied de page indique « ATM, 902 737 287 00026 ».
- Ce que disent les sources officielles, consultées le 02/12/2026 :
  - selon l'API Recherche d'entreprises, le SIREN 930 068 143 est celui de **FAL GROUP**, SAS,
    40 rue Alexandre Dumas, 75011 Paris, présidée par Florian Leroy (l'ancien exploitant
    d'Iglao) ;
  - VIES déclare le numéro FR23930068143 **invalide** ;
  - le SIREN 902 737 287 appartient à une entreprise individuelle dont les données ne sont pas
    diffusibles.
- Conséquence :
  - les mentions de Tamurt Jobs ne reprennent ni SIREN ni TVA de l'hébergeur (non exigés par la
    LCEN) ;
  - avant la production, vérifier l'entité qui facture le VPS (facture Iglao) et la signature
    d'un accord de traitement des données (art. 28 RGPD).

## 5. Bloquant

| # | Information ou action | Pourquoi | Portée | Comment le lever |
| --- | --- | --- | --- | --- |
| B1 | Siège statutaire (*registered office*) et numéro d'enregistrement au Nouveau-Mexique | LCEN art. 1-1 : siège social de l'éditeur. Le registre officiel (enterprise.sos.nm.gov) impose un CAPTCHA : il n'a pas pu être consulté automatiquement. Une nouvelle recherche publique (02/12) ne trouve toujours aucune mention de la LLC ni de l'adresse d'Albuquerque comme adresse d'agent enregistré. | **bêta gratuite (ouverture publique)** | Rechercher « Tamurt Services » sur enterprise.sos.nm.gov (Business Search), puis renseigner `registeredOffice` et `stateRegistration` dans publisher.json |
| B2 | Numéro de téléphone de l'éditeur | LCEN art. 1-1 (et art. 19 pour la vente aux recruteurs) : l'adresse e-mail ne le remplace pas | bêta gratuite | renseigner `phone` : un numéro joignable de la société, éventuellement une ligne virtuelle |
| B3 | Nom du directeur de la publication | LCEN art. 1-1 ; pour une personne morale, c'est le représentant légal (loi n° 82-652, art. 93-2) | bêta gratuite | renseigner `publicationDirector`. Le nom indiqué sur Tamurt Shopping n'a pas été repris sans confirmation. |
| ~~B4~~ | ~~Adresse e-mail de contact~~ | **résolu le 02/12/2026** : `kabylesolidepro@gmail.com` (décision du propriétaire) pour le contact, les données personnelles, les signalements et contestations ; affichée dans les mentions légales, la politique de confidentialité, les CGU et le pied de page (lien `mailto:`, aucun formulaire exposé aux abus) ; adresse de réponse de tous les e-mails (`EMAIL_REPLY_TO`, et par défaut `contactEmail`) | — | — |
| B5 | Représentant légal dans l'UE (DSA art. 13) et représentant RGPD (art. 27) | Les deux textes ne visent que le prestataire **sans établissement dans l'Union**. Aucune exemption pour les petites entreprises (DSA art. 13). Le site vise l'Union (français, euros, marchés européens). | bêta gratuite (tout le site) | **Une seule question tranche B5 et le profil fiscal** : la LLC est-elle dirigée depuis la France ? (1) Oui : elle y a un établissement, le RGPD s'applique directement, aucun représentant n'est exigé ; mais la TVA française et l'impôt français s'appliquent (`fr_established`, FISCALITE.md) et `euRepresentative` peut indiquer « sans objet : établissement en France ». (2) Non : désigner un représentant établi dans l'UE (contrat, généralement payant) et renseigner `euRepresentative`. Décision du propriétaire avec son comptable ou son avocat. |
| B6 | Représentant au Royaume-Uni (UK GDPR art. 27) | traitement régulier de données de candidats britanniques | pays : Royaume-Uni | désigner, renseigner `ukRepresentative` ; ou fermer le marché GB |
| B7 | Région du projet Supabase de production | la politique annonce un hébergement dans l'UE | bêta gratuite (production) | créer le projet en région UE (Paris ou Francfort), renseigner `databaseRegion` (par exemple « Union européenne (Francfort, Allemagne) ») |
| B8 | Profil fiscal, compte Stripe au nom de la LLC, EIN | voir FISCALITE.md et STRIPE_LIVE.md | **paiements (Stripe live)** — pas la bêta gratuite | décision du comptable, puis `BILLING_TAX_PROFILE` |
| B9 | Algérie : transferts de données | loi 18-07 : transfert à l'étranger soumis à autorisation de l'ANPDP | pays : Algérie | demander l'autorisation, ou fermer l'inscription des candidats en Algérie |
| B10 | Suisse : placement | LSE : une activité de placement privé régulière en Suisse peut nécessiter une autorisation cantonale | pays : Suisse | avis juridique suisse avant d'ouvrir les publications |

L'absence d'EIN **ne bloque pas** la bêta gratuite : elle concerne l'activation du compte Stripe
(paiements).

## 6. AdSense et consentement

- **Balise et fichier** :
  - balise `google-adsense-account` sur toutes les pages ;
  - `/ads.txt` : `google.com, pub-4180830143130482, DIRECT, f08c47fec0942fa0` ;
  - identifiant par défaut dans le code, remplaçable par `NEXT_PUBLIC_ADSENSE_CLIENT`, `none` pour
    désactiver.
- **Modes** :
  - préproduction : emplacements fictifs, aucun appel à Google, politique de sécurité fermée aux
    domaines Google ;
  - production : annonces réelles seulement si `ads.enabled` est à `true` dans le back-office.
- **Cinq emplacements** : accueil, recherche, fiche d'offre, liste des entreprises, page entreprise.
  - Jamais sur l'authentification, les candidatures, le CV, le paiement, l'administration ou les
    espaces privés (E2E `ads.spec.ts`).
  - Aucune donnée de candidature n'est transmise.
- **Consentement** :
  - plateforme de gestion du consentement de Google (certifiée, TCF), chargée avec le script
    AdSense ; lien « Paramètres des cookies » pour modifier ses choix ;
  - **à faire par le propriétaire** dans AdSense : Confidentialité et messages → publier le message
    pour l'EEE, le Royaume-Uni et la Suisse.
- **Approbation** : l'approbation Google exige le site public sur tamurtjobs.com (production non
  déployée).

## 7. Choix par défaut retenus dans les textes (à confirmer par un conseil)

| Clause | Choix | Raison |
| --- | --- | --- |
| Droit applicable CGU | droit du Nouveau-Mexique, sans priver le consommateur des règles impératives de sa résidence ; juridictions de sa résidence | Rome I art. 6 ; Bruxelles I bis art. 18 |
| Droit applicable CGV | droit du Nouveau-Mexique ; tribunal du siège du défendeur | neutre entre les parties (B2B) |
| Langue faisant foi | français | textes rédigés en français |
| Plafond de responsabilité B2B | sommes payées sur 12 mois, sauf faute lourde ou intentionnelle et dommages corporels | usage B2B |
| Âge minimum | 16 ans | âge d'accès à l'emploi en France (avec exceptions) |
| Rétractation | non applicable (clients professionnels) | directive 2011/83/UE : consommateurs seulement |
| Médiateur de la consommation (candidats) | non désigné | service gratuit pour les candidats ; obligation à confirmer (Code de la consommation, L612-1) |

## 8. Les douze marchés

| Pays | État | Vérification des entreprises | Points propres au pays |
| --- | --- | --- | --- |
| France | ouvert (bêta) | SIRENE (Recherche d'entreprises) | B1 à B5 ; annonces en français, pas de limite d'âge (L5331-1 et s.) ; offre anonyme : identité de l'employeur connue de la plateforme (L5331-2) — elle l'est (entreprise vérifiée) |
| Belgique | ouvert | BCE/KBO via VIES | B5 ; langue des annonces selon la région |
| Luxembourg | ouvert | VIES (n° de TVA) | B5 |
| Espagne | ouvert | VIES (NIF) | B5 ; Verifactu (logiciels de facturation) ne vise que les entreprises établies en Espagne |
| Royaume-Uni | ouvert | Companies House | B6 ; Equality Act 2010 ; *Employment Agencies Act* (règles de conduite) |
| Suisse | ouvert | Zefix | B10 ; nLPD (représentant seulement si traitement à grande échelle) |
| Canada | ouvert | Corporations Canada / OpenCorporates | Loi 25 au Québec (personne responsable, évaluation des transferts) ; français au Québec |
| États-Unis | ouvert | OpenCorporates | fourchette de salaire obligatoire dans certains États (formulaire : fortement recommandée) ; taxes (FISCALITE.md) |
| Algérie | ouvert | examen manuel (RC) | B9 ; paiements non proposés |
| Allemagne | **fermé** (préparé) | VIES (USt-IdNr.) | AGG (non-discrimination) ; Impressum (DDG, § 5) ; représentant UE (B5) |
| Italie | **fermé** (préparé) | VIES (partita IVA) | D.lgs. 198/2006 (pari opportunità) ; intermediazione (D.lgs. 276/2003 : autorisation à vérifier) |
| Portugal | **fermé** (préparé) | VIES (NIPC) | Código do Trabalho (igualdade) ; agências privadas de colocação (DL 260/2009 : régime à vérifier) |

Ouvrir un marché préparé :
1. Compléter sa checklist de conformité dans le back-office (Pays).
2. Activer ses interrupteurs (consultation, inscription, publication payante).
3. L'ajouter à `MARKETS` dans `src/lib/domain.ts` (listes et filtres de l'interface).

## 9. DSA, recrutement et transparence

- **Qualification** : Tamurt Jobs est un service d'hébergement et une plateforme en ligne
  (règlement (UE) 2022/2065), en tant que micro ou petite entreprise.
- **Obligations applicables** :
  - points de contact (art. 11-12, voir B4) ;
  - représentant légal (art. 13, voir B5) ;
  - conditions générales (art. 14 : CGU § 5 et 7) ;
  - mécanisme de notification et d'action (art. 16 : lien « Signaler », sans compte) ;
  - exposé des motifs (art. 17 : décisions motivées, faits et règles indiqués) ;
  - signalement des infractions pénales (art. 18).
- **Non applicables aux micro et petites entreprises** :
  - rapports de transparence (art. 15 §2) ;
  - section 3 (art. 19 : réclamations internes, règlement extrajudiciaire, signaleurs de
    confiance, etc.), sauf l'art. 24 §3 : communiquer le nombre d'utilisateurs actifs sur demande.
- **Transparence salariale** : la directive (UE) 2023/970 n'est pas transposée en France au
  02/12/2026 (projet de loi présenté le 10/09/2026). Le salaire reste recommandé dans le
  formulaire ; à rendre obligatoire selon la loi de transposition.
- **Fraude et offres trompeuses** :
  - vérification des entreprises ;
  - motifs « paiement demandé » et « candidature hors plateforme » ;
  - signalement ;
  - aucune somme demandée aux candidats.

## 10. Protection des données : analyse d'impact

- **Contexte** :
  - le traitement porte sur des données de candidats, avec anonymisation et contrôles
    automatiques, mais sans notation ni décision automatisée ;
  - la liste CNIL des traitements soumis à AIPD vise notamment le recrutement à grande échelle.
- **Recommandation** : rédiger une AIPD avant l'ouverture publique, en reprenant :
  - ANONYMISATION_CV.md ;
  - SECURITY.md ;
  - la politique de confidentialité.

  Elle n'est pas bloquante pour la préproduction.

## 11. Sources consultées le 02/12/2026

- Iglao, mentions légales : https://iglao.com/legal.php?language=french
- API Recherche d'entreprises (data.gouv.fr) : SIREN 930068143 et 902737287 ; VIES (Commission européenne) : FR23930068143.
- Supabase, Terms of Service : https://supabase.com/terms ; Resend, Terms et DPA ; Cloudflare, Privacy Policy et Turnstile Privacy Addendum ; Vercel, Privacy Policy ; Google, règles de confidentialité et cookies ; Stripe, contrat de services (entités par pays).
- Règlement (UE) 2022/2065, texte consolidé (EUR-Lex).
- CNIL, référentiel « Durées de conservation — gestion des ressources humaines » (avril 2026).
- impots.gouv.fr : « Obligations des entreprises étrangères sans établissement stable en France » (facturation électronique, art. 290 et 290 A du CGI).
- Code du travail (L5321-1, L5331-1 à L5331-5), loi n° 2004-575 (LCEN, art. 1-1 issu de la loi n° 2024-449) : textes consultés via des sources secondaires officielles (Légifrance protégé par un contrôle anti-robot).
