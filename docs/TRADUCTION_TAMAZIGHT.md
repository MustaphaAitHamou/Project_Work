# Tamazight (écriture latine) et tifinagh : traduction de l'interface

> **Traduction réalisée sans relecture native.** Elle est complète et cohérente, mais elle doit
> être relue par une personne de langue maternelle kabyle (idéalement aussi familière du
> vocabulaire administratif et des néologismes), avant d'être mise en avant publiquement.

## 1. Ce qui a été fait (02/12/2026)

| Langue | Code (adresse) | Fichier | Contenu |
| --- | --- | --- | --- |
| Tamazight, écriture latine (variété kabyle) | `kab` (`/kab`) | `messages/kab.json` | 1 522 textes d'interface traduits ; noms des pays et des langues issus des données Unicode CLDR |
| Tamazight en tifinagh | `kab-tfng` (`/kab-tfng`) | `messages/kab-tfng.json` | transcription automatique et déterministe de `kab.json` (`scripts/generate-tifinagh-messages.ts`) |

Couverture :
- **Traduit** : espace public, recherche, offres, candidature, espace candidat et espace
  recruteur, CV anonymisé, facturation, e-mails transactionnels et notifications.
- **Laissé en français** :
  - le back-office (`admin`, `adminSecurity`), interface interne de l'équipe ;
  - les **textes juridiques** : une traduction juridique approximative serait trompeuse. Ils
    s'affichent en français, avec un avis dans la langue de la page.
- **Gardé tel quel** : les contenus saisis par les utilisateurs (annonces, profils, CV), jamais
  traduits.

Dates et nombres :
- en latin, ils viennent de CLDR (« 31 Duǧembeṛ 2026 ») ;
- en tifinagh, ils sont transcrits (« 31 ⴷⵓⴵⴻⵎⴱⴻⵕ 2026 »).

Les pluriels suivent les règles CLDR du kabyle (*one* pour 0 et 1, *other* sinon).

Mise en œuvre technique :
- **Police** : Noto Sans Tifinagh, chargée seulement sur les pages en tifinagh.
- **Base de données** : les comptes, e-mails, modèles d'e-mail et signalements acceptent ces deux
  langues (migration `20261202090000_tamazight_locales.sql`).
- **Menu des langues** (02/12/2026) :
  - libellés publics « Tamazight » (écriture latine) et « ⵜⴰⵎⴰⵣⵉⵖⵜ » (tifinagh), décision du
    propriétaire du 02/12/2026 (`src/i18n/languages.ts`, repris par les paramètres du compte) ;
  - sur téléphone, le bouton affiche ⵣ pour les deux variantes ;
  - les codes internes `kab` et `kab-tfng` (adresses `/kab`, `/kab-tfng`) ne sont jamais affichés ;
  - test E2E `tamazight.spec.ts`.

## 2. Choix de traduction

- **Adresse à l'utilisateur** :
  - pluriel de politesse (*-nwen*, *tzemrem*), qui évite de marquer le genre au singulier ;
  - boutons à l'impératif court (*Kcem*, *Sekles*, *Azen*).
- **Termes métier** : formulations claires plutôt que des néologismes rares, quand le terme est
  ambigu. Exemple : « candidat » se dit *amnadi n uxeddim*, « celui qui cherche du travail ».
- **Sigles et marques** (CV, PDF, TVA, SIREN, Stripe, Tamurt Jobs) : inchangés. Les types de
  contrat portent le sigle français entre parenthèses, par exemple *Axeddim ur nesɛi taggara (CDI)*.
- **Slogan** « Le talent avant les préjugés » : rendu par *Tazmert d tamezwarut* (« la
  capacité d'abord »), plus clair qu'une traduction littérale.

### Glossaire

| Français | Tamazight (latin) |
| --- | --- |
| offre d'emploi / annonce | asumer n uxeddim (pl. isumar) |
| candidature | tuttra (pl. tuttriwin) |
| postuler | suter (ssuter axeddim) |
| candidat | amnadi n uxeddim (pl. imnadiyen) |
| recruteur, employeur | amsexdem (pl. imsexdamen) |
| embauche ; confirmer l'embauche | asexdem ; sentem asexdem |
| entreprise | takebbanit (pl. tikebbaniyin) |
| compte ; profil | amiḍan ; amaɣnu |
| identité ; lever l'anonymat | timagit ; abeggen n timagit |
| anonyme ; CV anonymisé | war isem ; CV war isem |
| version | lqem |
| données personnelles | isefka udmawanen |
| masqué | yettwaffer |
| vérification ; vérifiée | asenqed ; tettwasenqed |
| signalement ; signaler | tacetkit ; ccetki |
| abonnement | ajerred |
| facture ; facturation ; paiement | tafaturt ; afaturi ; axelleṣ |
| gratuit | baṭel |
| compétences ; expériences ; formation ; diplôme | timusniwin ; tirmitin ; taɣuri ; agerdas |
| télétravail | axeddim seg wexxam |
| salaire | lexlaṣ |
| notifications ; alerte emploi | ilɣa ; alɣu n uxeddim |
| confidentialité | tabaḍnit |

### Termes à faire confirmer en priorité par la relecture native

Néologismes ou choix incertains :
- *asemgired* (discrimination) ;
- *tamesmart* (industrie) ;
- *tasnaddest* (ingénierie) ;
- *asbuɣ* (marketing) ;
- *takeṛṛust* (automobile) ;
- *tasefrit / tasnudert* (pharmacie / biotech) ;
- *tisebgentin* (justificatifs) ;
- *tasiḍent* (comptabilité) ;
- *tamsadiwt* (conformité) ;
- *imsizedgen* (filtres) ;
- *aɣella* (commission) ;
- *Tazmert d tamezwarut* (slogan).

## 3. Tifinagh

- **Transcription** : lettre à lettre, de l'orthographe kabyle usuelle vers le néo-tifinagh
  Unicode (`src/lib/i18n/tifinagh.ts`). Exemples : ɣ → ⵖ, ɛ → ⵄ, ḍ → ⴹ, č → ⵞ, ǧ → ⴵ.
- **Restent en latin** :
  - les marques et les sigles ;
  - les nombres ;
  - les adresses web et e-mail ;
  - quelques mots étrangers cités, par exemple (stage).
- **Limite** : c'est une transcription, pas une rédaction native en tifinagh. Une relecture
  vérifiera l'usage, par exemple pour la notation des consonnes tendues et des affriquées.

## 4. Mettre à jour

1. Modifier `messages/kab.json`. Il doit garder exactement les clés et la structure ICU de
   `fr.json` ; le test `i18n-completeness` le vérifie.
2. Régénérer le tifinagh :

```bash
npx tsx scripts/generate-tifinagh-messages.ts
```

   Le test `tamazight` échoue si les deux fichiers ne sont plus alignés.
3. Noms des pays et des langues :

```bash
node scripts/generate-display-names.mjs
```

   Puis relancer l'étape 2.
