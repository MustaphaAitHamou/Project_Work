# Fiscalité des abonnements Tamurt Jobs (TVA et taxes)

> Note interne du 2 décembre 2026. Elle décrit ce que fait le code et les faits dont dépend le
> traitement fiscal. Elle ne remplace pas l'avis d'un expert-comptable ou d'un avocat fiscaliste.

## 1. Ce qui est fixé

- **Prix** : 5,95 € **hors taxes** par mois et par annonce active (prix Stripe `tax_behavior: exclusive`).
  Les tarifs dans les autres devises sont réglés dans le back-office (Tarifs).
- **Récapitulatif avant paiement** (page de paiement de l'espace recruteur) :
  - prix hors taxes ;
  - ligne de taxe (TVA au taux appliqué, ou mention d'autoliquidation, ou taxe non facturée) ;
  - **total à payer** ;
  - date du premier prélèvement.

  Le montant affiché est celui que Stripe prélève, car le taux est imposé par Tamurt Jobs (taux de
  taxe Stripe explicite) et non recalculé par Stripe Tax.
- **Gratuité** jusqu'au 31/12/2026 23:59:59 (Paris). Aucune facturation réelle tant que Stripe live
  n'est pas activé.

## 2. Les faits qui décident du traitement

L'immatriculation de Tamurt Services LLC au Nouveau-Mexique ne suffit pas à dire où la société est
imposable. Il faut distinguer :

| Notion | Question | État |
| --- | --- | --- |
| Siège juridique | État de constitution, *registered office* | Nouveau-Mexique (déclaré) ; *registered office* à confirmer (registre protégé par CAPTCHA, voir JURIDIQUE.md) |
| Résidence fiscale | Où la société est-elle imposable sur ses bénéfices ? | Dépend du régime de la LLC à associé unique (*disregarded entity* aux États-Unis) et de la résidence de son associé. **À établir par le comptable.** |
| Lieu de direction effective | Où sont prises les décisions de gestion ? | **Fait à établir** : si la LLC est dirigée depuis la France, elle peut y avoir son siège de direction effective (convention fiscale franco-américaine, art. 4). |
| Établissement stable (impôt sur les bénéfices) | Installation fixe d'affaires en France ? | Dépend du point précédent. |
| Établissement fixe (TVA) | Moyens humains et techniques permanents dans un État membre (règlement d'exécution 282/2011, art. 11) ? | Dépend du point précédent. |
| Territorialité de la prestation | Service fourni par voie électronique (mise à disposition d'espaces d'annonces et transmission de candidatures, règlement 282/2011, annexe I) à des **entreprises** | B2B : lieu d'imposition = établissement du client (directive 2006/112/CE, art. 44 ; CGI, art. 259-1°). |
| Régime fiscal du client | Assujetti identifié (numéro de TVA valide) ou non ? | Vérifié dans VIES pour les clients de l'UE. |

Le code ne tranche pas ces faits : il lit le **profil fiscal** `BILLING_TAX_PROFILE` choisi par le
propriétaire après avis du comptable.

| Profil | Signification |
| --- | --- |
| `undetermined` (par défaut) | Faits non établis. Seuls les cas identiques dans les deux hypothèses sont facturables. |
| `non_eu_supplier` | La LLC n'a ni siège de direction ni établissement fixe dans l'UE. |
| `fr_established` | La LLC est établie en France au sens de la TVA (direction effective ou établissement fixe). |

## 3. Traitement par pays (clients professionnels)

Légende : **AL** = autoliquidation par le client, aucune TVA facturée, mention « Autoliquidation »
sur la facture ; **TVA FR** = TVA française au taux normal de 20 % ; **—** = pas de souscription
payante (cas non établi : conservé hors facturation réelle).

| Pays du client | `undetermined` | `non_eu_supplier` | `fr_established` | Fondement |
| --- | --- | --- | --- | --- |
| France, n° de TVA valide | — | AL (CGI 283-2) | TVA FR | B2B : lieu = France ; prestataire non établi → autoliquidation ; prestataire établi → TVA française |
| France, sans n° valide | — | — (client présumé non assujetti : guichet unique OSS non ouvert) | TVA FR | Règl. 282/2011, art. 18 §2 |
| Belgique, Luxembourg, Espagne, Allemagne, Portugal, Italie, n° valide | AL | AL | AL | Directive, art. 44 et 196 |
| Mêmes pays, sans n° valide | — | — (OSS) | TVA FR (sous le seuil de 10 000 € des ventes de services électroniques aux non-assujettis de l'UE, CGI 259 D) | |
| Royaume-Uni | aucune taxe facturée ; *reverse charge* par le client immatriculé | idem | idem | VAT Act 1994, s. 7A ; Notice 741A |
| Suisse | aucune taxe facturée ; impôt sur les acquisitions déclaré par le client | idem | idem | Fournisseur étranger de prestations B2B : pas d'immatriculation tant qu'il n'y a pas de ventes B2C (AFC/ESTV) |
| Canada (dont Québec) | aucune TPS/TVH/TVQ facturée | idem | idem | Régime simplifié des non-résidents : ventes B2C seulement, seuil de 30 000 $ CA |
| États-Unis | — | — | — | *Sales tax* selon les États (seuils de *nexus* économique) et *gross receipts tax* du Nouveau-Mexique pour une LLC du Nouveau-Mexique : **avis d'un fiscaliste américain nécessaire** |
| Algérie | — | — | — | Retenue à la source sur les prestations de non-résidents, TVA algérienne, réglementation des changes : **avis nécessaire** |

Petites entreprises :
- en franchise de TVA (micro-entreprise en France, régime des petites entreprises ailleurs) : elles
  restent assujetties et doivent disposer d'un numéro de TVA pour les achats de services autoliquidés
  (directive, art. 214 §1 d) ;
- sans numéro valide, elles sont traitées comme non assujetties (lignes « sans n° valide »).

Entités au statut différent (associations non assujetties, administrations) : même règle que
« sans n° valide ».

## 4. Facturation électronique

- **France** (CGI, art. 289 bis, 290 et 290 A) : obligation de réception le 1er septembre 2026 ;
  émission et *e-reporting* le 1er septembre 2027 pour les PME et micro-entreprises. Elle s'applique
  aux assujettis établis en France.
- **Entreprise étrangère sans établissement stable en France** (arbre de décision publié sur
  impots.gouv.fr) :
  - **non identifiée** à la TVA en France : aucune obligation ;
  - **identifiée** : *e-reporting* des opérations dont elle est redevable, au 1er septembre 2027.
- **Conséquences** :
  - avec `non_eu_supplier`, la LLC n'est pas identifiée à la TVA en France : pas d'obligation ;
  - avec `fr_established` : réception dès maintenant, émission par une plateforme agréée au
    1er septembre 2027.
  - Les factures Stripe ne sont pas des factures électroniques au sens de la réforme : la
    plateforme agréée est à choisir **avant le 1er septembre 2027** dans ce cas.
- **Autres pays** :
  - Belgique (Peppol depuis le 1er janvier 2026), Allemagne, Italie (SDI), Portugal, Espagne : les
    obligations visent les entreprises établies ou identifiées dans ces pays ;
  - un client italien déclare lui-même ses achats auprès de fournisseurs étrangers.

## 5. Stripe : ce qui est en place (mode test)

| Élément | État |
| --- | --- |
| Checkout | abonnement mensuel, prix HT ; `automatic_tax` désactivé ; taux TVA FR 20 % appliqué par `default_tax_rates` quand le traitement l'exige ; `tax_id_collection` désactivé (le numéro vérifié dans VIES est attaché au client) |
| Client Stripe | `tax_exempt: reverse` en cas d'autoliquidation : la mention « Reverse charge » figure sur les factures ; numéro de TVA (`eu_vat`) attaché au client |
| Renouvellements | même taux (taux par défaut de l'abonnement) |
| Remboursements | depuis le back-office (rôle finances) ; versés sur le moyen de paiement. Avec la TVA facturée (`fr_established`), prévoir des **avoirs** (Stripe Credit Notes) : à brancher avant la facturation de TVA réelle |
| Webhooks | inchangés (18 événements, idempotents) |
| Stripe Tax | non utilisé (pas d'immatriculations configurées ; le résultat doit être identique au récapitulatif) |
| Santé | `/api/health` signale `billing_tax_profile_undetermined` en production tant que le profil n'est pas choisi |

## 6. Décisions à prendre (propriétaire et comptable)

1. Établir le lieu de direction effective de la LLC et l'existence éventuelle d'un établissement
   en France, puis régler `BILLING_TAX_PROFILE`.
2. Si `fr_established` :
   - immatriculation à la TVA française ;
   - choix d'une plateforme agréée (facturation électronique) ;
   - avoirs Stripe pour les remboursements.
3. Si des ventes à des non-assujettis de l'UE sont souhaitées : guichet unique (OSS non-UE ou UE).
4. États-Unis et Algérie : avis fiscal local avant toute ouverture payante.
5. Compte Stripe : le compte actuel est enregistré en France et non activé (STRIPE_LIVE.md) ; le
   pays du compte doit correspondre à l'entité qui facture.
