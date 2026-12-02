# Production sur l'hébergement Plesk d'Iglao (offre déjà souscrite)

> Établi le 2 décembre 2026 à partir de l'état réel du domaine et de l'offre publique d'Iglao.
> Aucune commande, aucun changement d'offre, aucune dépense n'a été faite.

## 1. Ce qui a été constaté

| Élément | Constat (02/12/2026) | Source |
| --- | --- | --- |
| Domaine | `tamurtjobs.com`, enregistré le 01/12/2026 (bureau d'enregistrement : Internet Domain Service BS Corp), expire le 01/12/2027 | registre `.com` (RDAP Verisign) |
| DNS | serveurs `ns0.iglao.net` et `ns1.iglao.net` (zone gérée par Iglao, donc modifiable dans Plesk) | DNS public |
| Hébergement | `tamurtjobs.com` et `www` pointent sur `109.110.173.151`. L'enregistrement SPF nomme `plesk01-eu-lim1.iglao.net` : c'est un **hébergement web Plesk mutualisé**, pas un VPS | DNS public |
| HTTPS | **pas encore de certificat pour le domaine** : le serveur présente son certificat par défaut (`plesk01-eu-lim1.iglao.net`), expiré le 31/01/2026 | connexion TLS |
| E-mail du domaine | MX `mail.tamurtjobs.com` ; SPF `v=spf1 +a +mx +a:plesk01-eu-lim1.iglao.net -all` ; ni DKIM ni DMARC | DNS public |
| Offre Plesk d'Iglao | Web Étudiant, Web Asso, **Web Standard** (5,99 €/mois), Web Premium (8,99 €/mois) ; « PHP 7.4 → 8.5, **Node.js supporté** » ; certificat SSL Let's Encrypt inclus ; connexion SFTP (port 22) documentée | iglao.com/store/plesk-webhosting, documentation Iglao |

**Ce que je ne peux pas faire depuis ma session :**
- je n'ai aucun accès au panneau Plesk ;
- ma session ne sort que par un proxy HTTPS, donc pas de SSH ni de SFTP vers le serveur ;
- je ne peux pas modifier les environnements et secrets GitHub (API bloquée).

Le déploiement passe donc par GitHub Actions (workflow **Production (Iglao Plesk)**), après tes réglages ci-dessous.

## 2. Compatibilité de Tamurt Jobs avec cet hébergement

Plesk exécute les applications Node.js avec **Phusion Passenger** : le serveur autonome de Next.js (`server.js`) y tourne sans modification, démarré à la première requête et relancé quand `tmp/restart.txt` change.

| Besoin de l'application | Solution sur Plesk | À vérifier dans le panneau (je ne peux pas le voir) |
| --- | --- | --- |
| Node.js ≥ 20.9 (Next.js 16) | Node.js → version **22.x** | la liste des versions proposées |
| Serveur permanent | Passenger (démarrage à la demande, redémarrage automatique) | que l'extension Node.js est active pour l'abonnement |
| Mémoire | 300 à 850 Mo mesurés (850 Mo en charge sur un serveur dédié) | **limite de mémoire de l'offre mutualisée** : si elle est inférieure à 1 Go, des redémarrages sont possibles sous charge ; dans ce cas, seul un VPS conviendrait |
| Tâches planifiées (e-mails toutes les 10 min, maintenance horaire, alertes quotidiennes) | Plesk → Tâches planifiées → « Exécuter une commande » (`curl` avec le secret) | fréquence minimale autorisée et disponibilité de `curl` |
| Déploiement | SFTP depuis GitHub Actions, bascule par renommage, retour arrière automatique | que l'accès SFTP est activé pour l'utilisateur de l'abonnement |
| Variables et secrets | Node.js → variables d'environnement personnalisées (jamais dans le dépôt) | — |
| HTTPS | Let's Encrypt (inclus) | — |
| Envoi de CV (10 Mo) | limite par défaut de Plesk (largement suffisante) | — |
| Webhooks entrants (Stripe, plus tard) | requêtes HTTPS ordinaires | — |
| **Sauvegardes de la base** | il n'y a pas de `pg_dump` sur un hébergement mutualisé : les scripts de `deploy/iglao` ne peuvent pas y tourner | voir § 6 : décision nécessaire |

Verdict :
- l'offre actuelle peut faire tourner Tamurt Jobs si Node.js 22, SFTP et les tâches planifiées sont actifs et si la limite de mémoire est suffisante ;
- aucun VPS n'est à commander tant que ces quatre points ne sont pas démentis ;
- si l'un d'eux échoue, la configuration minimale de repli est le VPS Linux décrit dans [deploy/iglao/README.md](../iglao/README.md) (2 vCPU, 4 Go, Ubuntu 24.04), après ton accord.

## 3. Disposition sur l'hébergement

```
/ (racine de l'abonnement, accès SFTP)
└── tamurt-jobs/
    ├── current/        version en ligne : racine de l'application Node.js (server.js)
    │   ├── public/     racine du document (fichiers statiques servis par Plesk)
    │   ├── tmp/restart.txt
    │   └── RELEASE     commit de la version
    ├── rollback/       version précédente (retour arrière)
    └── releases/       envoi en cours (vide hors déploiement)
```

## 4. Réglages à faire une fois dans Plesk (propriétaire, 20 minutes environ)

1. **HTTPS** : Sites Web & Domaines → `tamurtjobs.com` → **Certificats SSL/TLS** → Let's Encrypt.
   - Cocher `tamurtjobs.com` et `www.tamurtjobs.com`.
   - Puis Paramètres d'hébergement → **Redirection SEO permanente 301** : HTTP → HTTPS, `www` → sans `www`.
2. **Accès SFTP** : Sites Web & Domaines → `tamurtjobs.com` → **Accès FTP** (ou Paramètres d'hébergement → accès SSH).
   - Vérifier que l'utilisateur système peut se connecter en SFTP.
   - Noter l'hôte (`plesk01-eu-lim1.iglao.net` d'après le DNS) et le nom d'utilisateur.
3. **Node.js** : Sites Web & Domaines → `tamurtjobs.com` → **Node.js** → Activer :

   | Champ | Valeur |
   | --- | --- |
   | Version de Node.js | 22.x (la plus récente proposée ≥ 20.9) |
   | Gestionnaire de paquets | npm (aucune installation n'est nécessaire : le paquet contient ses dépendances) |
   | Racine du document | `/tamurt-jobs/current/public` |
   | Mode d'application | production |
   | Racine de l'application | `/tamurt-jobs/current` |
   | Fichier de démarrage | `server.js` |
   | Variables personnalisées | celles de [env.production.example](env.production.example), avec les vraies valeurs |
4. **Tâches planifiées** : Sites Web & Domaines → **Tâches planifiées** → Ajouter, type « Exécuter une commande ».
   - Remplacer `<CRON_SECRET>` par la même valeur que dans Node.js.
   - Fuseau : celui du serveur.

   | Fréquence | Commande |
   | --- | --- |
   | toutes les heures (minute 7) | `curl -fsS -m 300 -H "Authorization: Bearer <CRON_SECRET>" https://tamurtjobs.com/api/cron/maintenance` |
   | toutes les 10 minutes | `curl -fsS -m 300 -H "Authorization: Bearer <CRON_SECRET>" https://tamurtjobs.com/api/cron/emails` |
   | chaque jour à 6 h 35 | `curl -fsS -m 300 -H "Authorization: Bearer <CRON_SECRET>" https://tamurtjobs.com/api/cron/alerts` |
5. **GitHub** → Settings → Environments → **production** (relecteur obligatoire : toi) :
   - variables :
     - `NEXT_PUBLIC_SITE_URL` = `https://tamurtjobs.com` ;
     - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ;
     - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ;
     - `PLESK_SFTP_HOST`, `PLESK_SFTP_USER` ;
   - secrets :
     - `PLESK_SFTP_PASSWORD` (mot de passe de l'accès SFTP) ;
     - `PLESK_KNOWN_HOSTS`, la clé du serveur : sur ton ordinateur, `ssh-keyscan -p 22 plesk01-eu-lim1.iglao.net`, puis compare l'empreinte avec celle affichée par Iglao ou par Plesk.

## 5. Déployer, vérifier, revenir en arrière

- **Déployer** : GitHub → Actions → **Production (Iglao Plesk)** → Run workflow.
  - Branche `main`, saisir `production`, puis approuver.
  - Le workflow enchaîne les tests complets et le contrôle juridique (`npm run legal:check`), puis la construction et l'envoi SFTP dans `releases/<commit>`.
  - Il bascule ensuite (`current` → `rollback`, nouvelle version → `current`) et relance Passenger.
  - Il attend enfin que `https://tamurtjobs.com/api/health` réponde avec **le nouveau commit** et une base de données joignable.
- **Échec** : la version précédente est remise en place automatiquement. La version fautive reste dans `releases/failed-<commit>` pour le diagnostic.
- **Retour arrière manuel**, au choix :
  - depuis un poste avec `lftp`, avec les mêmes variables que le workflow : `deploy/plesk/bin/sftp-rollback.sh` ;
  - dans le gestionnaire de fichiers de Plesk : renommer `current` ↔ `rollback`, puis Node.js → Restart App.
- **Testé le 02/12/2026** contre un vrai serveur SFTP (OpenSSH), avec un faux point de santé qui lit la version réellement en place :
  - première version ;
  - mise à jour ;
  - échec suivi d'un retour automatique ;
  - retour manuel aller-retour ;
  - clé de serveur inconnue refusée sans rien modifier ;
  - fichiers `.env` jamais envoyés.

## 6. Sauvegardes (décision nécessaire)

| Solution | Coût | Ce que ça couvre |
| --- | --- | --- |
| **Supabase Pro** (recommandé) | 25 $/mois par organisation | sauvegarde quotidienne de la base conservée 7 jours, restauration depuis le tableau de bord ; pas de mise en pause du projet |
| Scripts du dépôt (`deploy/iglao/bin/backup-db.sh`, `backup-files.sh`), exécutés depuis un autre poste ou une tâche GitHub | gratuit | base et fichiers chiffrés avec ta clé publique `age` ; il faut un lieu de stockage et, pour GitHub, l'ajouter aux sous-traitants de la politique de confidentialité |

La restauration de ces scripts a été testée le 01/12/2026 (base et fichiers). Sans l'une de ces deux solutions, la production n'a pas de sauvegarde de la base : c'est un motif de NO GO.
