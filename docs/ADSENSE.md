# Publicité Google AdSense — Tamurt Jobs

## Quel produit Google ?

| Produit | Rôle | Pour Tamurt Jobs |
| --- | --- | --- |
| **Google Ads** | **Acheter** de la publicité (promouvoir Tamurt Jobs sur Google) | Ne rapporte rien. Aucune campagne n'est lancée sans accord du propriétaire. |
| **Google AdSense** | **Vendre** des emplacements sur son site ; Google choisit les annonceurs et reverse une part des revenus | **Produit retenu.** |
| **Google Ad Manager** | Serveur publicitaire pour gros éditeurs (ventes directes, plusieurs régies) | Plus tard, si le trafic le justifie. |

## Ce que fait le code

- **Identifiant éditeur :** `ca-pub-4180830143130482` (domaine `tamurtjobs.com`, communiqué par le propriétaire). Il est inscrit par défaut dans le code (`src/lib/ads/config.ts`, `next.config.ts`) : aucune variable n'est nécessaire. `NEXT_PUBLIC_ADSENSE_CLIENT` le remplace ; la valeur `none` le désactive. Il n'est pas secret (il figure dans `ads.txt` et dans le code source des pages).
- **Emplacements :** un emplacement par page publique (accueil, recherche, fiche d'offre, liste et page des entreprises). Chacun est étiqueté « Publicité ».
- **Jamais de publicité :**
  - dans les espaces candidat, recruteur et administration ;
  - sur la connexion, l'inscription, le paiement et les pages juridiques ;
  - dans la liste des offres. Le classement reste « sans annonce sponsorisée », comme le promet le site.
- **Formats :** blocs adaptatifs (`data-ad-format="auto"`, pleine largeur sur mobile), pour l'ordinateur comme pour le téléphone.
- **Pas de décalage de mise en page :** une hauteur de 280 px est réservée avant le chargement. L'emplacement disparaît si Google n'a pas d'annonce à afficher.
- **Chargement optimisé :** le script AdSense ne se charge que sur les pages qui ont un emplacement, après l'interactivité de la page. Chaque bloc n'est demandé que lorsqu'il approche de l'écran.
- **Consentement :** la plateforme de gestion du consentement (CMP) de Google, certifiée et intégrée au TCF de l'IAB, s'affiche avec le script AdSense. Google l'exige pour l'EEE, le Royaume-Uni et la Suisse.
  - Sans consentement, Google ne sert que des annonces non personnalisées ou limitées.
  - Le lien « Paramètres des cookies », en bas de page, rouvre les choix.
- **Interrupteur :** Back-office → Paramètres → `ads.enabled` (`true` ou `false`). Les identifiants des blocs se règlent au même endroit, dans `ads.slots`.
- **Mode par environnement (`ADS_MODE`)**, en plus de l'interrupteur :

| Mode | Par défaut | Effet |
| --- | --- | --- |
| `placeholder` | préproduction et développement | Emplacements étiquetés « Emplacement publicitaire de test ». Aucun script Google ni requête à Google, et aucune annonce réelle. Fonctionne sans compte AdSense, pour vérifier la place des blocs avant l'approbation. |
| `test` | — | Vrai code AdSense avec `data-adtest="on"` : Google sert des annonces de test, ni affichages ni clics ne sont comptés. Exige l'identifiant éditeur. Sert à tester la CMP et le chargement en préproduction une fois le compte ouvert. |
| `live` | production | Annonces réelles. Un `live` demandé hors production est ramené à `test`. |
| `off` | — | Aucune publicité, quel que soit l'interrupteur. |

- Vérifié par E2E (25/11) :
  - en mode `placeholder`, aucune requête vers les serveurs publicitaires de Google ;
  - aucun emplacement dans les candidatures, l'espace recruteur, la page de paiement ni le back-office ;
  - le bouton « Postuler » reste accessible sur une fiche d'offre qui porte un emplacement.
- L'approbation du site par Google n'est **pas** simulée : elle aura lieu sur le domaine public.
- **`ads.txt` :** il est généré automatiquement à l'adresse `/ads.txt` à partir de l'identifiant éditeur.
- **Politique de sécurité (CSP) :** elle n'autorise les domaines de Google que si le code de Google peut se charger : identifiant valide **et** `ADS_MODE` `test` ou `live` à la compilation. En mode `placeholder` (préproduction), ils restent interdits.
- **Textes (mise à jour du 2 décembre 2026) :**
  - la politique cookies indique qu'aucune publicité n'est diffusée à cette date et décrit la CMP de Google et ses cookies (lien vers les règles de Google) pour le jour où elle le sera ;
  - la politique de confidentialité cite Google comme destinataire seulement si la publicité est activée, sans aucune donnée de candidature.

## Démarches à faire (propriétaire)

1. **Compte AdSense** : fait. L'identifiant éditeur `ca-pub-4180830143130482` a été communiqué pour `tamurtjobs.com`.
   - Le titulaire du compte reçoit les paiements. Son identité et ses informations fiscales se renseignent dans AdSense (Tamurt Services LLC : formulaire W-8 ou W-9 selon le statut fiscal retenu avec le comptable).
2. **Identifiant éditeur dans le site** : fait (02/12/2026), dans le code par défaut.
   - La balise de vérification Google (`google-adsense-account`) et `ads.txt` sont servis par toutes les compilations, **même si l'interrupteur `ads.enabled` reste à `false`** : Google peut vérifier le site sans qu'aucune annonce ne s'affiche.
   - Préproduction (Vercel) : la balise y figure aussi, mais Google ne peut pas examiner un site protégé par mot de passe et marqué `noindex`. L'examen se fera sur `tamurtjobs.com`.
3. **Si Jobs est sur un sous-domaine** (par exemple `jobs.exemple.com`), Google lit `ads.txt` sur le domaine racine. Il faut que `exemple.com/ads.txt` serve le même contenu, ou redirige vers `jobs.exemple.com/ads.txt`.
4. **Message de consentement** : préparé par le propriétaire (choix d'acceptation et de refus). À publier pour `tamurtjobs.com` une fois le site en ligne. AdSense → Confidentialité et messages → « Réglementations européennes ».
   - Créer le message.
   - Langues : français, anglais, espagnol (et arabe si proposé).
   - Lien vers la politique de confidentialité du site.
   - Publier pour le site.
5. **Blocs d'annonces** : fait par le propriétaire, et intégré le 02/12/2026 (migration `20261202130000_adsense_ad_units.sql`, réglage `ads.slots`).

   | Emplacement | Nom dans AdSense | `data-ad-slot` |
   | --- | --- | --- |
   | Accueil | tamurt-home | 2383932127 |
   | Recherche d'offres | tamurt-jobs | 5250427758 |
   | Fiche d'offre | tamurt-job | 744687116 |
   | Liste des entreprises | tamurt-companies | 6019924809 |
   | Fiche entreprise | tamurt-company | 5915983026 |

   - **À vérifier** : l'identifiant de `tamurt-job` a 9 chiffres, les quatre autres 10. Il est intégré tel quel ; s'il manque un chiffre, le corriger dans AdSense → Annonces → Par bloc d'annonces, puis dans le back-office (Paramètres → `ads.slots`).
   - Une valeur modifiée dans le back-office n'est jamais écrasée par la migration.
6. **Demander la validation du site** une fois le site en ligne sur son domaine final. Google la donne en quelques jours à quelques semaines ; elle n'est pas garantie. **Le lancement n'attend pas cette validation.**
7. **Une fois le site approuvé et le message publié :** Back-office → Paramètres → `ads.enabled` = `true`.

## Prêt pour la demande d'approbation ? (état au 02/12/2026)

| Exigence de Google | État | Preuve ou action |
| --- | --- | --- |
| Site public sur son domaine final, en HTTPS | **À faire** (Iglao, `tamurtjobs.com`) | La préproduction ne peut pas servir : elle est protégée et marquée `noindex`. |
| Propriété du site prouvée | Prêt | Balise `google-adsense-account` avec `ca-pub-4180830143130482` sur toutes les pages (E2E `launch-final.spec.ts`, 02/12). |
| `ads.txt` à la racine du domaine | Prêt | `google.com, pub-4180830143130482, DIRECT, f08c47fec0942fa0` (E2E, 02/12). Le site sera servi à la racine de `tamurtjobs.com` : l'étape 3 ne s'applique pas. |
| Robot AdSense autorisé | Prêt | En production, `robots.txt` autorise `Mediapartners-Google` sur les pages publiques, résultats de recherche compris (test unitaire `robots.test.ts`). Préproduction et développement restent fermés à tous les robots. |
| Contenu original et suffisant | **À surveiller** | Google refuse souvent les sites à peu de contenu. Demander l'approbation quand des offres réelles sont en ligne (quelques dizaines au moins) et que les pages éditoriales (à propos, classement, entreprises) sont remplies. |
| Navigation claire, pages légales | Prêt | Mentions légales, confidentialité et cookies finalisés le 02/12/2026, sans annotation de travail. Les informations de l'éditeur encore inconnues (téléphone, directeur de la publication…) sont suivies dans JURIDIQUE.md et bloquent la production (`npm run legal:check`). |
| Message de consentement (EEE, Royaume-Uni, Suisse) | **À faire dans AdSense** | Étape 4 ci-dessus. Le code charge la CMP de Google avec le script AdSense ; elle ne peut être testée qu'une fois le compte ouvert et le message publié. |
| Emplacements conformes | Prêt | Étiquette « Publicité », jamais dans les espaces privés, l'authentification, le paiement ni les pages juridiques (E2E `ads.spec.ts`, modes `placeholder` et `test`). |
| Aucune annonce réelle sans ton accord | Garanti | Hors production, `live` est ramené à `test`. En production, rien ne s'affiche tant que l'interrupteur `ads.enabled` (à `false` par défaut) n'est pas passé à `true` par toi, après l'approbation de Google. |

Vérifications du 28/11/2026 (compilation locale avec l'identifiant factice `ca-pub-0000000000000000` et `ADS_MODE=test`) :
- `ads.spec.ts`, 3 sur 3 : interrupteur coupé, aucun emplacement ni script ; interrupteur allumé, emplacements étiquetés sur les seules pages publiques, avec `data-adtest="on"` ; `ads.txt` et politique de sécurité ;
- `/ads.txt` exact, balise de vérification présente ;
- en mode `placeholder` (par défaut hors production), aucune requête vers les serveurs de Google (suite E2E de la CI).

Vérifications du 02/12/2026 (compilation locale par défaut, mode `placeholder`, identifiant réel inscrit dans le code) :
- `launch-final.spec.ts` : `/ads.txt` exact pour `pub-4180830143130482`, balise `google-adsense-account` présente, aucune requête vers les serveurs de Google ;
- `ads.spec.ts` : emplacements de test étiquetés sur les seules pages publiques, aucun dans les espaces privés, le paiement ni l'administration ; politique de sécurité sans domaine Google en mode `placeholder`.

**Non testable avant l'ouverture du compte :** l'affichage réel du message de consentement de Google, le lien « Paramètres des cookies » qui le rouvre, le remplissage des blocs et le décompte des revenus.

## Règles AdSense à respecter

- Ne jamais cliquer sur ses propres annonces, ni inciter à cliquer.
- Ne pas placer d'annonces dans des pages sans contenu éditorial : pages vides, connexion, erreurs.
- Ne pas confondre les annonces avec les offres d'emploi. L'étiquette « Publicité » est obligatoire et déjà présente.
