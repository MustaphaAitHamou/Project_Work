# Textes juridiques : état, informations manquantes, arbitrages

> **Rien ici n'est juridiquement validé.** Les textes publiés sur le site sont des projets
> rédigés pour un site de recrutement. Ils sont marqués comme tels à l'écran (bandeau « Projet de
> document à faire valider ») et doivent être relus par un professionnel du droit dans chaque pays
> ouvert. Cette note ne constitue pas un avis juridique.

## 1. Textes du site (mis à jour le 2 décembre 2026)

| Page | Fichiers | Ce qui a changé le 02/12 |
| --- | --- | --- |
| Mentions légales | `content/legal/{fr,en}/notice.md` | Tamurt Services LLC (LLC du Nouveau-Mexique), EIN « en cours d'attribution », hébergement de la préproduction, gratuité jusqu'au 31/12/2026 |
| Confidentialité | `privacy.md` | responsable de traitement ; contrôles de la version anonymisée du CV (données, base légale, durée) ; intitulé neutre pendant la phase anonyme ; masquage ≠ décision automatisée |
| Cookies et consentement | `cookies.md` | état réel : aucune publicité ni cookie publicitaire à ce jour |
| CGU | `terms.md` | version anonymisée du CV et ses limites, transmission en deux phases, sens de « embauche confirmée », traitement des signalements |
| Conditions commerciales recruteurs | `employer-terms.md` | présélection anonyme et interdiction de réidentification, intitulés publiés tels que saisis (non-discrimination à la charge de l'entreprise), décision d'embauche confirmée |
| Offre de lancement | `employer-terms.md`, article 3 | inchangée : gratuité jusqu'au 31/12/2026 23 h 59 (Paris), aucun prélèvement du seul fait de la fin de l'offre, mise en pause sans suppression |
| Candidatures anonymes, CV et signalements (**nouvelle page**) | `applications.md` | ce que voit le recruteur et quand, création et contrôles du CV anonymisé, limites (pas de garantie à 100 %), décisions du recruteur, signalements |

Langues :
- les textes existent en français et en anglais ;
- l'espagnol s'affiche en anglais ; l'arabe et le tamazight (écriture latine et tifinagh)
  s'affichent en français, avec un avis de langue à l'écran.

L'identité de la société vient de tamurtshopping.com (lu le 02/12/2026) :
- « Tamurt Services LLC est actuellement en cours de constitution dans l'État du Nouveau-Mexique » ;
- EIN « Pending assignment » ;
- directeur de la publication de Tamurt Shopping : Negan Yaghmoracen Ait Yidir ;
- e-mails : `tamurt.shopping@gmail.com` et `tamurtshopping@gmail.com`, propres à la boutique et
  non repris pour Tamurt Jobs.

**Aucun EIN n'a été inventé.** Les textes adaptent ces informations à un site de recrutement ;
rien n'est recopié des conditions de la boutique en ligne.

## 2. Informations manquantes (à fournir)

1. Numéro et date d'enregistrement de la LLC auprès du Secrétariat d'État du Nouveau-Mexique, et confirmation qu'elle est constituée : le site de la boutique dit encore « en cours de constitution ».
2. Adresse postale de la société.
3. Adresses e-mail propres à Tamurt Jobs : contact, données personnelles, signalements, recruteurs. Par exemple sur `tamurtjobs.com`, à créer.
4. Nom de la personne directrice de la publication pour Tamurt Jobs.
5. EIN, quand l'IRS l'aura attribué.
6. Identité et adresse d'Iglao (hébergeur de production), région d'hébergement Supabase de production, entité Stripe contractante (voir [STRIPE_LIVE.md](STRIPE_LIVE.md)).
7. Durées de conservation à décider : journaux d'audit et d'accès, signalements, demandes d'exercice des droits.

## 3. Arbitrages du propriétaire ou validations juridiques (liste courte)

1. **Droit applicable et tribunal compétent** : Nouveau-Mexique, France ou autre, avec la réserve des règles impératives protégeant les consommateurs et les salariés.
2. **Représentants** : représentant dans l'UE (article 27 du RGPD), au Royaume-Uni et en Suisse ; personne responsable de la protection des renseignements personnels (Québec) ; délégué à la protection des données éventuel.
3. **Réglementation du placement** : vérifier qu'un site d'annonces avec candidature en un clic n'est pas une activité de placement soumise à autorisation, en Suisse (LSE), en Algérie et au Royaume-Uni (Employment Agencies Act).
4. **Taxes** : TVA UE et Royaume-Uni, TPS/TVH, taxes des États américains, mentions des factures ; décision avant d'activer Stripe Tax.
5. **Offre de lancement** : rédaction juridique, faculté de prolonger ou de raccourcir, information des recruteurs.
6. **Âge minimal** d'inscription des candidats.
7. **Signalements (DSA)** : délais, voies de recours, point de contact unique, rapport de transparence éventuel.
8. **Transferts internationaux** : base de chaque flux vers les États-Unis (Supabase, Stripe, Vercel) ; autorisation préalable de l'autorité algérienne pour les données de candidats en Algérie.

## 4. Conformité minimale par marché ouvert (points à faire valider)

| Marché | Données personnelles | Annonces d'emploi et recrutement | À vérifier en priorité |
| --- | --- | --- | --- |
| France (FR) | RGPD, loi Informatique et libertés, CNIL | pas de critère discriminatoire ni de limite d'âge, annonce en français, identité de l'employeur connue de la plateforme (Code du travail L5331-1 à L5331-5) | intitulés neutres ou aux deux genres (« H/F ») à la charge de l'employeur |
| Belgique (BE) | RGPD, APD | lois anti-discrimination, règles linguistiques régionales | langue de l'annonce selon la région |
| Luxembourg (LU) | RGPD, CNPD | égalité de traitement | — |
| Espagne (ES) | RGPD, LOPDGDD, AEPD | non-discrimination (Estatut des travailleurs, loi 15/2022) | — |
| Suisse (CH) | nLPD, PFPDT | LSE : autorisation éventuelle d'activité de placement | arbitrage n° 3 |
| Royaume-Uni (GB) | UK GDPR, DPA 2018, PECR, ICO | Equality Act 2010 ; Employment Agencies Act 1973 | arbitrage n° 3 ; représentant britannique |
| Canada (CA) | LPRPDE ; Loi 25 au Québec (responsable de la protection, évaluation avant transfert hors Québec) ; LCAP pour les e-mails commerciaux | lois provinciales sur les droits de la personne ; français au Québec | personne responsable au Québec |
| États-Unis (US) | lois des États (seuils CCPA/CPRA probablement non atteints) ; CAN-SPAM | Title VII et ADEA (pas de préférence d'âge, de sexe…) ; fourchette de salaire obligatoire dans certains États (Californie, Colorado, New York, Washington…) | rendre le salaire obligatoire pour ces États ? |
| Algérie (DZ) | loi 18-07 (ANPDP : déclaration ou autorisation, transferts soumis à autorisation) | Code du travail ; réglementation du placement | arbitrages n° 3 et n° 8 |

Ce que la plateforme fait déjà, quel que soit le pays :
- détection des formulations discriminatoires signalées à un modérateur humain ;
- candidature uniquement sur la plateforme ;
- aucune demande de paiement aux candidats ;
- présélection anonyme ;
- export et suppression des données ;
- consentement avant toute publicité, qui reste désactivée.
