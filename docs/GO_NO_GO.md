# GO / NO GO — Tamurt Jobs

## Décision du 2 décembre 2026 (mission de mise en production sur Iglao)

**NO GO pour l'ouverture publique de `tamurtjobs.com`.** Ce n'est ni le code ni les tests qui
bloquent : la préproduction est à jour et verte. Ce qui manque relève d'informations légales
obligatoires et d'accès que je n'ai pas. `main` n'a pas été fusionné, rien n'a été déployé sur
Iglao, aucun paiement n'est activé.

| Composant | Classement | État réel |
| --- | --- | --- |
| Application et tests | opérationnel | unitaires, intégration, E2E, Stripe en mode test : voir STATUS.md |
| Préproduction (Vercel) | opérationnel | déployée à chaque commit de `claude/jobs-lancement` |
| Hébergement Iglao | blocage externe | **offre Plesk mutualisée** identifiée (`plesk01-eu-lim1.iglao.net`) ; Node.js annoncé par Iglao ; aucun accès au panneau ; procédure et workflow Plesk prêts et testés contre un vrai serveur SFTP ([deploy/plesk/README.md](../deploy/plesk/README.md)) |
| Domaine et HTTPS | configuration manquante | DNS chez Iglao, le domaine pointe déjà sur l'hébergement ; **aucun certificat** (Let's Encrypt à activer dans Plesk) ; ni DKIM ni DMARC |
| Supabase production | blocage externe | projet non créé ; mon jeton est limité à la préproduction (pas de droit de lecture ni de création de projet) |
| E-mails (Resend, SMTP Supabase) | blocage externe | aucune clé Resend ; domaine d'envoi non vérifié. Contact officiel en place : `kabylesolidepro@gmail.com` (mentions, confidentialité, CGU, pied de page, adresse de réponse des e-mails) |
| Turnstile production | configuration manquante | widget `tamurtjobs.com` à créer (clé de site, secret dans Plesk et dans Supabase Auth) |
| Stripe live | blocage externe | EIN en attente, compte FR non activé. **Bêta sans paiement prête** : en production sans clé live, aucun bouton de souscription, textes et e-mails exacts |
| AdSense | implémenté | 5 blocs intégrés (`ads.enabled=false`) ; examen Google possible une fois le site public |
| Juridique | **bloquant** | `npm run legal:check` : 6 informations manquantes (voir ci-dessous) |
| Sauvegardes | décision nécessaire | pas de `pg_dump` sur Plesk : Supabase Pro (25 $/mois) ou scripts du dépôt exécutés ailleurs |
| GitHub `production` | configuration manquante | environnement, variables et secrets : API bloquée pour moi |

### Actions restantes, par priorité

1. **Informations légales** (sans elles, aucune ouverture publique ; `npm run legal:check` bloque le workflow de production) :
   - numéro de téléphone de Tamurt Services LLC ;
   - nom du directeur de la publication, c'est-à-dire du représentant légal de la LLC ;
   - numéro d'enregistrement et siège statutaire : enterprise.sos.nm.gov → Business Search → « Tamurt Services » → *Business ID* et *Registered Office / Principal Office* (une minute ; le CAPTCHA m'empêche de le faire) ;
   - décision « LLC dirigée depuis la France ou non » avec le comptable : elle supprime ou impose le représentant UE (JURIDIQUE.md, B5) et fixe le profil fiscal.
2. **Supabase production** :
   - créer le projet (région Paris `eu-west-3` ; choisir Free ou Pro, voir les sauvegardes) ;
   - puis me donner un jeton d'accès par le formulaire sécurisé. J'applique les 32 migrations et je configure l'authentification (adresse du site, redirections, modèles, SMTP, CAPTCHA). Je renseigne aussi la région dans les mentions.
3. **Resend** (clé non transmise le 02/12 : le formulaire sécurisé a été refusé) :
   - à faire toi-même : Resend → Domains → Add domain → `tamurtjobs.com` (région Europe), puis recopier dans Plesk → DNS les enregistrements affichés par Resend (DKIM, SPF du sous-domaine d'envoi, MX de retour) et ajouter `_dmarc` (`v=DMARC1; p=none;`) ;
   - créer une clé API « Sending access » limitée à ce domaine ; la saisir dans Plesk (`RESEND_API_KEY`) et dans Supabase → Authentication → SMTP (hôte `smtp.resend.com`, port 465, utilisateur `resend`, mot de passe = la clé) ;
   - ou me la confier plus tard par le formulaire sécurisé : je fais ces étapes et je vérifie l'envoi.
4. **Plesk** (20 min, [deploy/plesk/README.md](../deploy/plesk/README.md) § 4) : HTTPS, SFTP, Node.js 22, variables, tâches planifiées.
5. **Cloudflare** : widget Turnstile pour `tamurtjobs.com`.
6. **GitHub** → environnement `production` : variables et secrets listés dans le workflow **Production (Iglao Plesk)**.
7. **Sauvegardes** : Supabase Pro (recommandé) ou scripts.

Ensuite je fusionne dans `main`, je lance le workflow de production (tu l'approuves dans GitHub), puis je vérifie le site depuis Internet.

---

# Audit du 01/12/2026 (historique)

**Verdict au 01/12 à midi : NO GO pour une ouverture publique le 2 décembre tant que les points C
ne sont pas levés.** Le code, les tests, la préproduction et la préparation d'Iglao sont prêts. Ce
qui manque relève de tes comptes (domaine, Iglao, Supabase production, Resend, Cloudflare) et de
décisions (pays ouverts, textes juridiques). Si ces points sont traités ce soir, une ouverture le
2 ou le 3 décembre reste réaliste (§ 6).

Catégories :
- **A** : prêt et vérifié ;
- **B** : prêt dans le code, mais demande ta configuration ou un test réel ;
- **C** : non prêt, bloque l'ouverture publique.

## 1. Tableau par service

| Service | Cat. | État actuel | Tests réellement effectués le 01/12 | Bugs corrigés le 01/12 | Blocages restants | Tes actions | Bloque la bêta gratuite ? | Bloque la facturation réelle ? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Application (code) | **A** | Fonctionnalités de lancement complètes | Unitaires 182/182 ; intégration 70/70 ; E2E 58 réussis, 0 échec (15 exécutés à part) ; Stripe réel 6/6 ; préproduction réelle 9/9 sur le déploiement du 01/12 (les 4 essais avec le vrai widget restent manuels) | Liens d'e-mail Supabase par défaut (réinitialisation impossible, confirmation en erreur) ; arrêts silencieux de `run-cron.sh` | — | — | Non | Non |
| GitHub Actions | **A** | CI puis déploiement automatique sur `claude/jobs-lancement` | Runs du 28/11 entièrement verts (tests, puis déploiement vérifié) ; run du 01/12 (`36f9d0a`) entièrement vert : CI avec 58 E2E sur le runner GitHub, puis déploiement automatique vérifié | — | — | — | Non | Non |
| Vercel (préproduction) | **A**/B | Déployée, Vercel Authentication sur **tous** les déploiements, `noindex`, 3 tâches planifiées quotidiennes, région Paris | Pages, redirections, 404, refus 401 des tâches planifiées sans secret, refus 400 du webhook non signé, en-têtes de sécurité, santé | — | Variables e-mail absentes (`EMAIL_PROVIDER=none`) ; pas de Sentry ; `TURNSTILE_SECRET_KEY` en *plain* ; secret de contournement exposé lors de l'audit | § 2, actions 2 à 4 | Non (la production est sur Iglao) | Non |
| Supabase (préproduction) | **B** | 26/26 migrations, 3 compartiments de stockage conformes, réglages d'authentification conformes | Comparaison des migrations par nom ; stockage ; réglages d'authentification | — | **CAPTCHA : secret d'un autre widget**, donc toute connexion échoue ; modèles d'e-mail par défaut ; pas de SMTP | § 2, actions 1 et 5 | Non (préproduction), mais empêche ta recette | Non |
| Supabase (production) | **C** | Projet non créé | — | — | Projet, migrations, authentification, modèles, SMTP, premier administrateur | § 3 | **Oui** | Oui |
| Cloudflare Turnstile | **B** | Code fiabilisé (28/11) ; préproduction : clé de site OK, secret Vercel OK | Empreintes Vercel ≠ Supabase (01/12) ; refus des jetons forgés (28/11) | — | Secret Supabase à corriger ; widget de production pour `tamurtjobs.com` | § 2, action 1 ; § 3 | **Oui** pour la production | Non |
| E-mails (Resend et SMTP de Supabase) | **C** | Code prêt : 10 modèles en 4 langues, file avec 8 tentatives, garde-fous | Modèles rendus par le vrai serveur d'authentification local (6 tests) ; liens des deux formats (13 tests) ; file et notifications (E2E) | Liens des modèles par défaut | Aucun domaine d'envoi, aucune clé, aucun SMTP : **une inscription ne reçoit pas son e-mail de confirmation** | § 3 et § 4 | **Oui** | Oui |
| Stripe | **A** en test / **C** en live | Mode test complet ; compte **FR non activé** | Suite réelle 6/6 ; webhook 4/4 ; portail et tarif lus par l'API | — | Entité Tamurt Services LLC (US), EIN en attente, pays du compte : **support Stripe indispensable** | [STRIPE_LIVE.md](STRIPE_LIVE.md) | Non | **Oui** (avant le 31/12) |
| AdSense | **B** | Code prêt, 5 emplacements, modes `off`, `placeholder`, `test`, `live`, `ads.txt`, CMP de Google | E2E : 5 emplacements sur ordinateur **et téléphone** (nouveau test), aucune requête Google en `placeholder` | — | Compte AdSense, approbation, message de consentement | § 4 | Non | Non |
| Iglao (production) | **C** | Tout est prêt dans le dépôt | Nginx (28/11) ; sauvegarde **et restauration** réelles de la base et des fichiers (01/12) ; signal de vie des tâches | Arrêt silencieux de `run-cron.sh` quand `CRON_SECRET` manque | VPS non commandé ; domaine ; secrets | § 3 | **Oui** | Oui |
| Domaine et DNS | **C** | `tamurtjobs.com` : enregistrements à créer | — | — | A et AAAA, CAA, Resend (DKIM, SPF, DMARC), `www` | § 3 | **Oui** | Oui |
| Juridique et fiscal | **C** | Textes `[À VALIDER]` ; publication fermée dans les 9 pays | — | — | Validation des textes, identité de l'exploitant, pays ouverts | § 5 | **Oui** (au moins la France ouverte et des textes assumés) | Oui |
| Sécurité | **B** | RLS (54 politiques), double authentification des administrateurs, en-têtes, anti-robot, limites de débit | Tests RLS (intégration) ; en-têtes (préproduction) | — | Secret de contournement à renouveler ; `TURNSTILE_SECRET_KEY` à passer en *Sensitive* ; dépôt public | § 2, actions 2 et 3 ; dépôt en privé | Non | Non |
| Supervision | **B** | Santé `/api/health` ; Sentry intégré ; signal de vie des tâches (nouveau) | Signal de vie testé avec un faux service | — | DSN Sentry, sonde de disponibilité, contrôles Healthchecks | § 3 | Non (fortement recommandé) | Non |
| Sauvegardes | **A** (procédure) / B (serveur) | Scripts chiffrés (`age`), base chaque nuit et fichiers chaque semaine, restauration documentée | Sauvegarde, puis restauration dans un PostgreSQL 17 vide : comptes identiques, 54 politiques RLS ; 222 fichiers sur 222 et échantillon identique | Les fichiers (CV) n'étaient couverts par aucune sauvegarde | À installer sur le VPS ; clé de chiffrement à créer | § 3 | Non | Non |

## 2. Tes manipulations de ce soir, par priorité

1. **CAPTCHA de préproduction (5 minutes, sinon aucune connexion)** :
   - Cloudflare → Turnstile → widget `0x4AAAAAAG…` → *Secret Key* ;
   - Supabase `tamurt-jobs-preprod` → Authentication → Attack Protection → coller → Save.

   Dis-moi « fait » : je vérifie les empreintes. J'ai tenté de le faire moi-même par l'API, et mon garde-fou de sécurité l'a refusé.
2. **Renouveler le secret de contournement Vercel** (je l'ai affiché par erreur dans une sortie de commande pendant l'audit) :
   - Vercel → `tamurt-jobs-preprod` → Settings → Deployment Protection → Protection Bypass for Automation → nouveau secret ;
   - le coller dans GitHub → Settings → Environments → `preprod` → secret `VERCEL_AUTOMATION_BYPASS_SECRET` ;
   - dis-moi « fait » : je mets à jour l'adresse du webhook Stripe de **test** et mon fichier local.
3. **Vercel → `TURNSTILE_SECRET_KEY` en *Sensitive*** : modifier la variable, cocher *Sensitive*, même valeur, enregistrer. **À faire après l'action 1** : ensuite, je ne pourrai plus comparer les empreintes.
4. **E-mails de préproduction** (facultatif ce soir) : variables `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` et `EMAIL_REPLY_TO` ([EMAIL.md](EMAIL.md) § 3.3 bis), une fois le domaine Resend vérifié.
5. **Modèles d'e-mail de Supabase** : option A (jeton temporaire, 2 minutes) ou B (copier-coller, 15 minutes), [EMAIL.md](EMAIL.md) § 3.2.
6. **Recette manuelle** : [RECETTE_LANCEMENT.md](RECETTE_LANCEMENT.md), 45 minutes, après l'action 1.
7. **Décisions** :
   - pays ouverts à l'ouverture (France ?) ;
   - textes juridiques assumés en l'état ou validés ;
   - fusion de `claude/jobs-lancement` dans `main` (la production se déploie depuis `main` ; je n'y touche pas sans ton accord).

## 3. Mise en production sur Iglao, dans l'ordre

Détail des commandes : [deploy/iglao/README.md](../deploy/iglao/README.md).

1. **Commander le VPS** (README § 1) :
   - KVM, 2 vCPU (4 recommandés), 4 Go de RAM ;
   - 40 Go SSD (80 Go NVMe recommandés) ;
   - Ubuntu 24.04 LTS, IPv4 dédiée ;
   - au plus près de la région Supabase, avec console d'urgence.

   Accès root par **clé SSH**.
2. **DNS** de `tamurtjobs.com` ([PRODUCTION_PLAN.md](PRODUCTION_PLAN.md) § 2) :
   - `@` et `www` vers l'IP ;
   - CAA `letsencrypt.org` ;
   - puis les enregistrements Resend.
3. **Supabase production** (avec moi, par un jeton temporaire limité à ce projet, transmis par le formulaire sécurisé) :
   1. projet *Pro*, région UE ;
   2. migrations : `scripts/supabase-apply-migrations.mjs` ;
   3. authentification : URL du site `https://tamurtjobs.com`, redirections, mots de passe, MFA, **CAPTCHA avec le secret du widget de production** ;
   4. SMTP Resend ;
   5. modèles : `scripts/supabase-auth-config.mjs` ;
   6. premier administrateur : `scripts/grant-admin.mjs` ;
   7. pays ouverts : back-office.
4. **Cloudflare Turnstile** : nouveau widget pour `tamurtjobs.com` et `www.tamurtjobs.com`. La clé de site va dans GitHub `production` ; la clé secrète va sur le serveur **et** dans Supabase.
5. **Resend** : domaine `notifications.tamurtjobs.com`, enregistrements DNS, clé API. Puis le SMTP de Supabase ([EMAIL.md](EMAIL.md) § 3.4 et 3.5).
6. **Serveur** (README § 3 à 5), environ une heure :
   - préparation ;
   - `/etc/tamurt-jobs/env` ;
   - HTTPS (certificat pour le domaine et `www`) ;
   - pare-feu et SSH par clé.
7. **GitHub → environnement `production`** (README § 6) : variables, clé de déploiement, *Required reviewers*.
8. **Fusion dans `main`** (ton accord), puis **Actions → Production (Iglao)**. Ce workflow lance la CI, puis attend ton approbation avant de déployer.
9. **Après le déploiement** :
   - sauvegardes (README § 10 : clé `age`, `backup.env`, planification, premier essai) ;
   - sonde de disponibilité, Sentry, signaux de vie (README § 9).
10. **Contrôles** :
    - `/api/health`. Problèmes attendus pendant la bêta : `stripe_not_live` et `stripe_tax_disabled` ;
    - recette rapide sur la production ;
    - **GO / NO GO** ;
    - retrait de toute fermeture provisoire.

**Séparation stricte** :
- projets Supabase distincts ;
- Stripe test en préproduction, live en production ;
- un widget Turnstile par site ;
- environnements GitHub limités par branche (`preprod` : `claude/jobs-lancement` ; `production` : `main` avec approbation) ;
- `APP_ENV` différent ;
- les scripts de données de démonstration refusent la production.

## 4. Informations dont j'aurai besoin

| Service | À fournir | Par où |
| --- | --- | --- |
| Iglao | IP du VPS ; accès root par clé | conversation (IP) ; ta clé reste chez toi |
| Supabase production | référence du projet ; **jeton temporaire** (Auth, Migrations, Project admin, limité au projet, 1 jour) | formulaire sécurisé |
| Resend | domaine retenu ; clé API | formulaire sécurisé, ou saisie directe dans Supabase et sur le serveur |
| Turnstile production | clé de site (publique) ; clé secrète | clé de site dans la conversation ; clé secrète saisie directement |
| Stripe | réponse du support sur le pays du compte ; EIN ; décision fiscale | conversation (rien de secret) |
| AdSense | identifiant fourni (`ca-pub-4180830143130482`, intégré le 02/12) ; identifiants des 5 blocs ; message de consentement publié | conversation (non secrets) |
| Supervision | DSN Sentry (public) ; clé Healthchecks ; sonde de disponibilité | conversation |

## 5. Points juridiques et fiscaux à faire valider (je ne tranche rien)

- **Exploitant** (02/12/2026 : textes finalisés, suivi dans [JURIDIQUE.md](JURIDIQUE.md)) :
  - Tamurt Services LLC (Nouveau-Mexique), adresse de correspondance à Albuquerque, dans les mentions légales, les CGU et CGV et la politique de confidentialité ;
  - restent à fournir : siège statutaire et numéro d'enregistrement au Nouveau-Mexique, téléphone, directeur de la publication, adresses e-mail ;
  - même entité que le compte Stripe.
- **Représentants** :
  - dans l'UE (art. 27 RGPD) et au Royaume-Uni, pour un responsable de traitement établi hors de ces zones ;
  - en Suisse, selon la LPD.
- **Hébergeur** : coordonnées d'Iglao (ATM, Saint-Pons) dans les mentions légales, telles que publiées par Iglao ; SIREN et TVA incohérents dans les registres (JURIDIQUE.md § 4).
- **Placement privé** (France, art. L.5321-1) : le service relève-t-il de ce régime ?
- **Choix par défaut des textes** (offre de lancement, remboursement, âge minimal de 16 ans, droit du Nouveau-Mexique avec protections impératives) : à confirmer, JURIDIQUE.md § 7.
- **Confidentialité** :
  - sous-traitants : Supabase, Iglao, Vercel (préproduction), Resend, Cloudflare, Stripe, Google AdSense, Sentry ;
  - durées de conservation des sauvegardes (14 jours pour la base, 4 semaines pour les fichiers).
- **Fiscalité** : profil fiscal, autoliquidation UE, Royaume-Uni, Suisse, Canada, États-Unis, Algérie ([FISCALITE.md](FISCALITE.md)).
- **Mention « 9 pays »** si seule la France ouvre (risque de mention trompeuse).

## 6. Estimation du temps restant

| Tâche | Toi | Moi (avec tes accès) | Attente |
| --- | --- | --- | --- |
| Actions 1 à 3 du § 2 | 15 min | 5 min de vérification | — |
| Modèles d'e-mail et recette de préproduction | 1 h | — | — |
| Supabase production (projet, migrations, authentification, modèles) | 15 min | 45 min | — |
| VPS : commande, puis installation | 15 min | 1 h 30 | livraison du VPS par Iglao |
| DNS, HTTPS, Resend | 20 min | 20 min | propagation DNS : de quelques minutes à 24 h |
| GitHub `production`, fusion, premier déploiement | 15 min | 30 min | CI : 10 min |
| Sauvegardes, supervision, contrôles finaux | 15 min | 45 min | — |
| **Total technique** | **environ 2 h 30** | **environ 4 h** | |
| Stripe live | démarches | 1 h | réponse du support, EIN |
| AdSense | inscription | 30 min | approbation de Google (jours à semaines) |

## 7. Dernier commit et déploiement

- Code déployé : commit `36f9d0a`.
  - Run GitHub Actions 46643112745 : CI verte (types, lint, unitaires, base, intégration, 58 E2E), puis déploiement automatique.
  - Vercel `dpl_9uDHjJ2gvsZChWbosFUp7BcvLZKW` : READY, servi par https://tamurt-jobs-preprod.vercel.app.
  - Protection vérifiée sur l'alias et l'adresse unique, santé OK.
  - Contrôles de la préproduction réelle : 9 sur 9.
- Les commits suivants ne modifient que la documentation ; GitHub Actions les teste et les déploie de la même façon.
