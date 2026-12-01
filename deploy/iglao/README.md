# Production sur Iglao (VPS Linux)

La production de Tamurt Jobs tourne sur un **VPS Linux chez Iglao**. Vercel ne sert qu'à la préproduction. Ce dossier contient tout ce qu'il faut pour le serveur :

| Fichier | Rôle |
| --- | --- |
| `nginx/tamurt-jobs.conf` | HTTPS, redirection HTTP → HTTPS, proxy vers Node.js, fichiers statiques, taille des envois |
| `nginx/tamurt-jobs-bootstrap.conf` | premier démarrage, avant le certificat Let's Encrypt |
| `systemd/tamurt-jobs.service` | serveur Node.js, redémarré automatiquement, droits réduits |
| `cron/tamurt-jobs` | tâches planifiées (maintenance horaire, file d'e-mails, alertes) |
| `bin/deploy.sh` | installe une version, bascule dessus, vérifie qu'elle répond, sinon revient à la précédente |
| `bin/rollback.sh` | retour à la version précédente (ou à une version donnée) |
| `bin/run-cron.sh` | appelle une tâche planifiée sur le serveur local |
| `env.production.example` | modèle des réglages et secrets du serveur |

Le déploiement passe par GitHub Actions (`.github/workflows/deploy-iglao.yml`) : tests complets, construction, envoi, bascule. **Il ne se lance qu'à la main, après ton approbation.**

## 1. L'offre Iglao à choisir (à commander par toi, rien n'est commandé)

| Caractéristique | Minimum | Recommandé | Pourquoi |
| --- | --- | --- | --- |
| Type | VPS Linux **KVM** | idem | les hébergements mutualisés cPanel ou Plesk ne conviennent pas : processus Node.js permanent, tâches toutes les 10 minutes, webhooks Stripe |
| Processeur | 2 vCPU | 4 vCPU | la compilation se fait dans GitHub Actions ; le VPS ne fait qu'exécuter Node.js et Nginx |
| Mémoire | 4 Go | 4 à 8 Go | environ 830 Mo mesurés sous charge (25/11), plus Nginx, le système et une marge |
| Disque | 40 Go SSD | 80 Go NVMe | système, 5 versions de l'application (30 Mo chacune), 14 sauvegardes de la base et 4 archives de fichiers |
| Système | **Ubuntu 24.04 LTS** 64 bits | idem | procédure testée sur cette version (Debian 12 possible) |
| Réseau | 1 IPv4 dédiée | IPv4 + IPv6, trafic ≥ 1 To par mois | le domaine pointe sur l'IPv4 |
| Emplacement | le plus proche de Supabase | même pays que le projet Supabase de production (Paris si région `eu-west-3`) | chaque page interroge la base plusieurs fois : la latence s'additionne |
| Options | console d'urgence dans le panneau Iglao | instantanés du VPS | console : pour reprendre la main si SSH est fermé par erreur |

**Accès nécessaires à l'installation (à préparer par toi) :**
1. l'**adresse IP** du VPS et un accès **root** :
   - de préférence par **clé SSH**, ta clé publique saisie à la commande ;
   - sinon par le mot de passe root initial, que tu taperas toi-même, jamais dans une conversation ;
2. l'accès au **panneau Iglao** (console, redémarrage, pare-feu du fournisseur s'il existe, avec les ports 22, 80 et 443 ouverts) ;
3. l'accès à la **zone DNS** de `tamurtjobs.com` : enregistrements A et AAAA, CAA, Resend ;
4. GitHub → environnement `production` (§ 6) : la clé de déploiement générée par toi ;
5. les valeurs de `/etc/tamurt-jobs/env` :
   - Supabase production ;
   - Resend ;
   - Turnstile production ;
   - `CRON_SECRET`, généré sur le serveur ;
   - Stripe, plus tard.

   Tu les saisis toi-même sur le serveur.

**À demander à Iglao** (réponses introuvables dans leurs offres publiques) :
- l'emplacement du centre de données ;
- les sauvegardes ou instantanés du VPS ;
- l'IPv6 ;
- le comportement de la protection anti-DDoS envers les webhooks de Stripe ;
- leurs coordonnées complètes (raison sociale, adresse, téléphone), obligatoires dans les mentions légales en tant qu'hébergeur.

## 2. Ce qui tourne où

```
Visiteur ──HTTPS──> Nginx (443, Let's Encrypt) ──> Node.js 22 (127.0.0.1:3000, systemd)
                                                        │
cron ──> bin/run-cron.sh ──> /api/cron/* ───────────────┤
                                                        ├──> Supabase (base, comptes, fichiers)
                                                        ├──> Stripe (paiements) <── webhooks
                                                        └──> Resend (e-mails)
```

- Le serveur ne garde **aucune donnée métier**. La base, les comptes et les fichiers (CV, justificatifs, logos) sont chez Supabase. Le serveur peut donc être reconstruit à tout moment.
- Le code est construit par GitHub Actions avec `NEXT_OUTPUT=standalone`. Le résultat est un serveur autonome (`server.js` et les seuls modules nécessaires), sans `npm install` sur le VPS.
- La construction n'a besoin d'**aucun secret** : seulement les réglages publics `NEXT_PUBLIC_*` et `APP_ENV`. Les secrets restent dans `/etc/tamurt-jobs/env`, sur le serveur.

Arborescence sur le serveur :

```
/srv/tamurt-jobs/
  releases/<date>-<commit>/   une version complète (5 versions conservées)
  current -> releases/…       version en ligne (lien symbolique)
  shared/_next/static/        fichiers de construction de toutes les versions (servis par Nginx)
  incoming/                   archives reçues de GitHub Actions
  bin/                        deploy.sh, rollback.sh, run-cron.sh
/etc/tamurt-jobs/env          réglages et secrets (root:tamurt, 640)
```

## 3. Préparer le VPS (une seule fois, en root)

```bash
timedatectl set-timezone UTC
```

```bash
apt-get update && apt-get -y upgrade && apt-get install -y nginx certbot curl ufw unattended-upgrades
```

Node.js 22 (dépôt officiel NodeSource : Ubuntu 24.04 ne fournit que Node.js 18) :

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource_setup.sh && bash /tmp/nodesource_setup.sh && apt-get install -y nodejs && node --version
```

Utilisateur de l'application et dossiers :

```bash
useradd --system --create-home --home-dir /srv/tamurt-jobs --shell /bin/bash tamurt
```

Le dossier doit rester lisible par Nginx (utilisateur `www-data`), qui sert les fichiers de `shared/`. `useradd` le crée en 750 : sans cette commande, toutes les pages s'affichent sans leurs scripts (constaté lors de la simulation).

```bash
chmod 755 /srv/tamurt-jobs
```

```bash
install -d -o tamurt -g tamurt /srv/tamurt-jobs/releases /srv/tamurt-jobs/shared /srv/tamurt-jobs/incoming /srv/tamurt-jobs/bin && install -d -m 700 -o tamurt -g tamurt /srv/tamurt-jobs/.ssh && install -d -m 750 -o root -g tamurt /etc/tamurt-jobs && install -d /var/www/letsencrypt
```

Copier les fichiers de ce dossier sur le serveur (par exemple avec `scp -r deploy/iglao root@<ip>:/root/`), puis :

```bash
install -m 755 -o tamurt -g tamurt /root/iglao/bin/*.sh /srv/tamurt-jobs/bin/
```

```bash
install -m 644 /root/iglao/systemd/tamurt-jobs.service /etc/systemd/system/ && install -m 644 /root/iglao/cron/tamurt-jobs /etc/cron.d/tamurt-jobs
```

Autoriser l'utilisateur `tamurt` à redémarrer le service, et rien d'autre :

```bash
echo 'tamurt ALL=(root) NOPASSWD: /usr/bin/systemctl restart tamurt-jobs' > /etc/sudoers.d/tamurt-jobs && chmod 440 /etc/sudoers.d/tamurt-jobs && visudo -c
```

Pare-feu (SSH, HTTP, HTTPS ; Node.js n'écoute que sur 127.0.0.1) :

```bash
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable
```

SSH par clé uniquement. Avant d'appliquer, vérifier que ta propre clé fonctionne :

```bash
sed -i -e 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' -e 's/^#\?PermitRootLogin .*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config && systemctl reload ssh
```

## 4. Réglages et secrets du serveur

```bash
install -m 640 -o root -g tamurt /root/iglao/env.production.example /etc/tamurt-jobs/env
```

```bash
nano /etc/tamurt-jobs/env
```

- Remplir chaque valeur **directement sur le serveur**, jamais dans le dépôt ni dans une conversation.
- `CRON_SECRET` se génère sur le serveur :

```bash
openssl rand -hex 32
```

- `APP_ENV=production`, `CLIENT_IP_HEADER=x-real-ip` (adresse du visiteur transmise par Nginx), clés Stripe **live seulement après ton accord**.

## 5. HTTPS (Let's Encrypt)

1. Le domaine **et** `www.<domaine>` pointent vers l'IP du VPS (enregistrements A, et AAAA si le VPS a une IPv6). `www` redirige ensuite vers le domaine principal, en une seule redirection (vérifié le 28/11 avec Nginx 1.24 et un certificat de test).
2. Configuration de démarrage, puis certificat (remplacer `jobs.example.com`) :

```bash
sed 's/jobs.example.com/<domaine>/g' /root/iglao/nginx/tamurt-jobs-bootstrap.conf > /etc/nginx/sites-available/tamurt-jobs && ln -sf /etc/nginx/sites-available/tamurt-jobs /etc/nginx/sites-enabled/tamurt-jobs && rm -f /etc/nginx/sites-enabled/default && nginx -t && systemctl reload nginx
```

```bash
certbot certonly --webroot -w /var/www/letsencrypt -d <domaine> -d www.<domaine> --deploy-hook "systemctl reload nginx"
```

3. Configuration définitive :

```bash
sed 's/jobs.example.com/<domaine>/g' /root/iglao/nginx/tamurt-jobs.conf > /etc/nginx/sites-available/tamurt-jobs && nginx -t && systemctl reload nginx
```

- Si `nginx -t` refuse les lignes `listen [::]:…` (VPS sans IPv6), les supprimer.
- Le renouvellement est automatique (minuteur installé avec certbot). Pour le tester :

```bash
certbot renew --dry-run
```

## 6. Clé de déploiement et GitHub Actions

Sur ton ordinateur (pas sur le serveur), une clé réservée au déploiement :

```bash
ssh-keygen -t ed25519 -N "" -C "tamurt-jobs-deploy" -f tamurt-deploy
```

- `tamurt-deploy.pub` → sur le serveur, dans `/srv/tamurt-jobs/.ssh/authorized_keys` (propriétaire `tamurt`, droits 600).
- `tamurt-deploy` (clé privée) → GitHub, secret `IGLAO_SSH_KEY` (voir ci-dessous), puis supprimer le fichier de ton ordinateur.
- Empreinte du serveur, à vérifier dans la console Iglao avant de la copier dans le secret `IGLAO_KNOWN_HOSTS` :

```bash
ssh-keyscan -t ed25519 <ip-du-vps>
```

Dans GitHub → Settings → Environments → **New environment** `production` :

| Type | Nom | Valeur |
| --- | --- | --- |
| Protection | Required reviewers | toi : chaque déploiement attend ton approbation |
| Variable | `IGLAO_HOST` | IP ou nom du VPS |
| Variable | `IGLAO_USER` | `tamurt` |
| Variable | `NEXT_PUBLIC_SITE_URL` | `https://<domaine>` |
| Variable | `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase de production |
| Variable | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé publique du projet de production |
| Variable | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | clé de site Turnstile (publique) |
| Variable | `NEXT_PUBLIC_ADSENSE_CLIENT` | `ca-pub-…` (facultatif) |
| Variable | `NEXT_PUBLIC_SENTRY_DSN` | DSN Sentry (facultatif) |
| Secret | `IGLAO_SSH_KEY` | clé privée de déploiement |
| Secret | `IGLAO_KNOWN_HOSTS` | ligne de `ssh-keyscan` vérifiée |

Les valeurs `NEXT_PUBLIC_*` sont publiques par nature (elles sont visibles dans le navigateur). Les mêmes valeurs doivent figurer dans `/etc/tamurt-jobs/env`.

## 7. Déployer

1. Appliquer d'abord les migrations de base de données, depuis un poste de confiance. Voir `docs/DEPLOYMENT.md` ; jamais `--include-seed`.
2. GitHub → Actions → **Production (Iglao)** → Run workflow sur `main`, en saisissant `production`.
3. Approuver le déploiement quand GitHub le demande.

Le workflow :
1. lance la CI complète : typage, lint, tests unitaires, d'intégration et E2E ;
2. construit le serveur autonome ;
3. l'envoie sur le VPS ;
4. exécute `deploy.sh`.

`deploy.sh` :
- refuse une archive qui contiendrait un fichier `.env` ;
- bascule sur la nouvelle version, redémarre et attend que `/api/health` réponde avec la base accessible ;
- **revient automatiquement à la version précédente** si ce n'est pas le cas.

Enfin, le workflow vérifie `https://<domaine>/api/health` depuis l'extérieur.

## 8. Revenir en arrière

```bash
ssh tamurt@<ip> /srv/tamurt-jobs/bin/rollback.sh
```

- Ramène la version précédente en quelques secondes.
- Pour une version précise : `rollback.sh <identifiant>`. La liste s'obtient avec `ls /srv/tamurt-jobs/releases`.
- La base n'est pas modifiée. Les migrations sont additives, donc la version précédente du code continue de fonctionner.

## 9. Journaux et surveillance

Application :

```bash
journalctl -u tamurt-jobs -f
```

Tâches planifiées (code HTTP et résumé de chaque exécution) :

```bash
journalctl -t tamurt-jobs-cron --since today
```

- **Nginx :** `/var/log/nginx/`. Ces journaux contiennent des adresses IP : régler leur conservation à 14 jours (`/etc/logrotate.d/nginx` : `daily` et `rotate 14`).
- **Erreurs :** Sentry, si `NEXT_PUBLIC_SENTRY_DSN` est défini.
- **Disponibilité :** sonde externe sur `https://<domaine>/api/health`. En production, la réponse publique se limite à `{"status","database"}`.
- **Tâches planifiées qui ne tournent plus :** facultatif, avec un service de « signal de vie » (par exemple Healthchecks.io, offre gratuite). Créer trois contrôles nommés `maintenance` (toutes les heures), `emails` (toutes les 10 minutes) et `alerts` (tous les jours), puis ajouter dans `/etc/tamurt-jobs/env` :

  ```
  CRON_HEARTBEAT_URL=https://hc-ping.com/<clé du projet>
  ```

  `run-cron.sh` appelle `<CRON_HEARTBEAT_URL>/<tâche>` après chaque exécution réussie. Le service alerte par e-mail si un signal manque (vérifié le 01/12 avec un faux service).

## 10. Sauvegardes

| Donnée | Sauvegarde | Fréquence, conservation |
| --- | --- | --- |
| Base (comptes, offres, candidatures) | Supabase Pro (automatique) | quotidienne, 7 jours |
| Base, copie indépendante | `bin/backup-db.sh` : export `pg_dump` chiffré | chaque nuit, 14 jours sur le serveur (+ copie externe facultative) |
| Fichiers (CV, justificatifs, logos), absents des sauvegardes de la base | `bin/backup-files.sh` : archive chiffrée de Supabase Storage | chaque dimanche, 4 semaines |
| Serveur | `/etc/tamurt-jobs/env` et `backup.env` dans un gestionnaire de mots de passe ; instantané du VPS si Iglao le propose | à chaque changement |

Les sauvegardes sont **chiffrées à la source** avec `age`. Le serveur ne détient que la clé
**publique** : il peut chiffrer mais jamais relire une sauvegarde. Les fichiers (données
personnelles) ne sont jamais écrits en clair sur le disque : l'archive est chiffrée au fil de l'eau.

**Mise en place (une fois) :**

1. Sur **ton ordinateur**, créer la paire de clés et ranger la clé privée hors ligne (gestionnaire de mots de passe) ; elle seule permet de restaurer :

   ```bash
   age-keygen -o tamurt-backup.key
   ```

   La ligne `# public key: age1…` affichée est la clé publique.
2. Sur le serveur : `age` et le client PostgreSQL **17** (Supabase utilise PostgreSQL 17 ; Ubuntu 24.04 ne fournit que la version 16, refusée par `pg_dump`) :

   ```bash
   apt-get install -y age postgresql-common && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y && apt-get install -y postgresql-client-17
   ```

3. Réglages, lisibles par root seulement :

   ```bash
   install -m 600 -o root -g root /dev/null /etc/tamurt-jobs/backup.env && nano /etc/tamurt-jobs/backup.env
   ```

   ```
   PGHOST=<hôte du « Session pooler » : Supabase → Connect>
   PGPORT=5432
   PGUSER=postgres.<ref du projet>
   PGPASSWORD=<mot de passe de la base>
   PGDATABASE=postgres
   PGSSLMODE=require
   PG_DUMP=/usr/lib/postgresql/17/bin/pg_dump
   BACKUP_AGE_RECIPIENT=age1…
   # facultatif : copie externe (rclone configuré par root) et signaux de vie
   # BACKUP_RCLONE_REMOTE=<remote>:tamurt-jobs-backups
   # BACKUP_HEARTBEAT_URL=https://hc-ping.com/<clé>/backup-db
   # BACKUP_FILES_HEARTBEAT_URL=https://hc-ping.com/<clé>/backup-files
   ```

4. Planification et premier essai :

   ```bash
   install -m 644 /root/iglao/cron/tamurt-jobs-backup /etc/cron.d/tamurt-jobs-backup && /srv/tamurt-jobs/bin/backup-db.sh && /srv/tamurt-jobs/bin/backup-files.sh && ls -la /var/backups/tamurt-jobs/*/
   ```

**Restaurer (et tester la restauration une fois par mois)**, sur un poste de confiance, jamais
sur la base de production :

- base : déchiffrer, puis restaurer dans une base PostgreSQL 17 vide (un projet Supabase de test, ou un conteneur local), en tant que super-utilisateur :

  ```bash
  age -d -i tamurt-backup.key tamurt-jobs-db-<date>.dump.age > base.dump && pg_restore --no-owner --no-privileges --clean --if-exists -d "<base de test>" base.dump
  ```

- fichiers : `age -d -i tamurt-backup.key tamurt-jobs-files-<date>.tar.age | tar -xf - -C <dossier>` (un dossier par compartiment).

Test réalisé le 01/12/2026 sur la pile locale (base de test) :
- sauvegarde de la base (3,3 Mo chiffrés), puis restauration dans un PostgreSQL 17 vide : 0 erreur ;
- comptes identiques pour chaque table, de `auth.users` à `storage.objects`, et 54 politiques RLS rétablies ;
- sauvegarde des fichiers : 222 sur 222 archivés, et un échantillon identique octet pour octet au stockage.

Les fichiers d'une personne qui a demandé l'effacement de son compte disparaissent des archives
au bout de 4 semaines (durée de conservation des archives) : à mentionner dans la politique de
confidentialité ([docs/DATA_RETENTION.md](../docs/DATA_RETENTION.md)).

## 11. Mettre à jour le serveur

- Les mises à jour de sécurité du système s'installent seules (`unattended-upgrades`).
- Pour Node.js, une mise à jour de la version 22 se fait avec `apt-get upgrade`, puis :

```bash
systemctl restart tamurt-jobs
```

## 12. Ce qui a été vérifié sans le VPS

Dans un conteneur Ubuntu 24.04 (Nginx 1.24, Node.js 22), le 25/11/2026 :
- construction du serveur autonome **sans aucun secret** : 30 Mo ;
- contenu de l'archive : textes juridiques présents, module d'images natif Linux x64, aucun fichier `.env` ;
- les deux configurations Nginx sont acceptées par `nginx -t` (sans les lignes IPv6, absentes du conteneur) ;
- installation par `deploy.sh` dans une arborescence `/srv/tamurt-jobs` simulée, avec Nginx devant ;
- suite E2E complète passée à travers Nginx (résultats dans `docs/LAUNCH_LOG.md`) ;
- tâches planifiées appelées par `run-cron.sh` ;
- retour arrière, et retour automatique quand la nouvelle version ne répond pas.

**Non vérifiable ici** (à faire sur le VPS) :
- systemd ;
- certbot avec le vrai domaine ;
- pare-feu ;
- performances réelles du VPS.
