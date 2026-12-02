# Recette manuelle du lancement — préproduction (45 minutes environ)

Site : https://tamurt-jobs-preprod.vercel.app. Il faut être connecté à ton compte Vercel :
Vercel Authentication reste active.

Comptes de recette : fichier `preprod-accounts.local.txt`, sur la machine de développement, jamais
versionné ; leurs identifiants t'ont été communiqués le 28/11 :
- `recette.candidat@example.test` (candidat) ;
- `recette.recruteur@example.test` (recruteur, entreprise vérifiée) ;
- `recette.admin@example.test` (super-administrateur) ;
- `recette.moderation@example.test` et `recette.finance@example.test`.

Ces adresses en `example.test` ne reçoivent jamais d'e-mail. Les essais d'e-mails réels (§ E) se
font avec **ton** adresse, seulement quand le SMTP est configuré et avec ton accord.

Pour chaque étape : ✅ si le résultat attendu est obtenu, sinon note l'étape, l'appareil et le
message affiché. En cas de refus anti-robot, la préproduction affiche un « Détail technique » :
recopie-le.

## 0. Prérequis (5 minutes, une seule fois)

1. **CAPTCHA** (sinon aucune connexion ne passe) :
   - Cloudflare → Turnstile → widget dont la clé de site commence par `0x4AAAAAAG` → copier la **Secret Key** ;
   - Supabase → projet `tamurt-jobs-preprod` → Authentication → Attack Protection → Turnstile → coller → Save ;
   - me prévenir : je vérifie que les empreintes correspondent.
2. **Ouvrir la France à la publication, en préproduction seulement**. Sinon aucune annonce ne peut être publiée, même gratuitement :
   - se connecter avec `recette.admin` (à la première connexion, ajouter le code de l'application d'authentification) ;
   - Back-office → Pays → FR → checklist, ou dérogation motivée « recette de préproduction ».

   Cette décision ne vaut pas pour la production.

## A. Connexion et anti-robot (5 minutes), fenêtre privée

| # | Action | Résultat attendu |
| --- | --- | --- |
| A1 | Ouvrir `/fr/login` | Bouton « Se connecter » grisé sous « Vérification anti-robot en cours… », puis actif au « Succès ! » du widget |
| A2 | Mauvais mot de passe pour `recette.candidat` | « E-mail ou mot de passe incorrect. », le widget se relance |
| A3 | Bon mot de passe | Espace candidat |
| A4 | Déconnexion (menu du compte), connexion `recette.recruteur` | Espace recruteur |
| A5 | Connexion `recette.admin`, puis `/fr/admin` | Code de l'application d'authentification demandé, puis back-office |

## B. Candidat (10 minutes)

| # | Action | Résultat attendu |
| --- | --- | --- |
| B1 | Profil : titre, ville, compétences, puis Enregistrer | « Profil enregistré » |
| B2 | CV : importer un PDF, puis valider la version anonyme | « Version anonyme validée » |
| B3 | Recherche : mot-clé, pays, contrat ; puis langue EN et AR | Résultats filtrés, arabe de droite à gauche |
| B4 | Fiche d'une offre « (démo) » → « Postuler en 1 clic » | Information préalable, puis « Candidature envoyée » |
| B5 | Mes candidatures, puis tableau de bord | Candidature « Envoyée », notification « Candidature envoyée : … » |
| B6 | Téléphone : accueil, recherche, fiche, candidature | Lisible, aucun défilement horizontal |

## C. Recruteur (15 minutes)

| # | Action | Résultat attendu |
| --- | --- | --- |
| C1 | Nouvelle annonce en France → « Soumettre pour publication » | « Annonce publiée gratuitement », gratuite jusqu'au 31 décembre 2026, aucune carte demandée |
| C2 | Modifier l'annonce en ligne → « Enregistrer les modifications » | « Modifications enregistrées. » ; si le texte contient un e-mail ou un téléphone : retour en modération |
| C3 | Candidatures reçues (après B4 sur cette annonce) | Candidat sous alias, CV anonyme ; statut « Présélectionné » notifié au candidat |
| C4 | « Garder en ligne après l'offre » (entreprise française de la recette) | Depuis le 02/12, le profil fiscal de la préproduction est « non déterminé », comme le sera la production avant la décision du comptable. Affichage attendu : « Souscription payante indisponible pour votre entreprise », motif « traitement de la TVA […] en cours de détermination », « Aucune somme ne vous est demandée », bouton désactivé. |
| C4 bis | (facultatif) Pour tester le Checkout : variable `BILLING_TAX_PROFILE=fr_established` dans Vercel (préproduction uniquement), redéployer, puis recommencer C4 avec la carte **de test** `4242 4242 4242 4242` | Récapitulatif : prix hors taxes 5,95 €, TVA (20 %) 1,19 €, total à payer 7,14 €, premier prélèvement le 1er janvier 2027 ; puis « Abonnement souscrit ». Retirer ensuite la variable. |
| C5 | Facturation → portail client | Carte, factures, résiliation en fin de période |
| C6 | Clôturer puis rouvrir une annonce gratuite | Messages « rouvrir gratuitement jusqu'au 31 décembre 2026 », puis « Annonce rouverte » |

## D. Administration (10 minutes) : `recette.admin`, puis `recette.moderation`

| # | Action | Résultat attendu |
| --- | --- | --- |
| D1 | Tableau de bord | Compteurs (annonces en modération, signalements, vérifications) |
| D2 | Modération : approuver l'annonce de C2 si elle y est passée | Annonce de nouveau en ligne, recruteur notifié |
| D3 | Signalements : traiter le signalement d'une offre (fait en visiteur anonyme avant) | Statut « Traité », journal d'audit |
| D4 | Utilisateurs : suspendre puis réactiver `recette.candidat` avec un motif | Accès refusé pendant la suspension |
| D5 | Paramètres : `ads.enabled` reste `false` ; une date invalide pour `billing.free_publication_until` | « Données invalides. » |
| D6 | `recette.moderation` | Ne voit que ses sections (pas Paiements ni Paramètres) |

## B bis. Corrections du 02/12 (10 minutes)

| # | Action | Résultat attendu |
| --- | --- | --- |
| B7 | Candidat : ouvrir « Mes CV » | Le CV de la recette porte « Version anonyme à vérifier » : le nom du CV est masqué, 2 éléments sont signalés |
| B8 | Corriger ou confirmer les éléments signalés, puis « Valider cette version » | « Version anonyme validée » ; l'aperçu montre les rubriques du CV |
| B9 | Importer un CV au nom d'une autre personne fictive | Ce nom est masqué partout, même retapé en majuscules ou sans accents |
| B10 | Recruteur : ouvrir la candidature | Titre neutre (« Développement web »), CV par rubriques ; « Confirmer l'embauche » demande une confirmation |
| B11 | Menu des langues : « Tamazight — latin », puis « Tamazight — tifinagh » (sur téléphone, le bouton affiche ⵣ) | Interface traduite ; dates en tifinagh ; textes juridiques en français avec avis ; plus aucun « KAB » |
| B12 | Pied de page, sur téléphone puis sur ordinateur | Barre bleu, vert, jaune ; marque rouge de 16 px exactement au centre de l'écran |
| B13 | Logo, en clair et en sombre | Mention « BETA » en jaune sous « Jobs », légèrement décalée à droite, dans l'en-tête et le pied de page |
| B14 | Pages juridiques (mentions, CGU, CGV, confidentialité, cookies, candidatures) | Aucun bandeau « projet » ni mention entre crochets ; « Dernière mise à jour : 2 décembre 2026 » ; adresse d'Albuquerque dans les mentions légales ; tableaux lisibles sur téléphone |
| B15 | Langues « Deutsch », « Italiano », « Português », « Nederlands (België) » | Interface traduite ; textes juridiques en anglais avec avis |

## E. E-mails réels : seulement quand le SMTP Resend est configuré, et avec ton accord

| # | Action | Résultat attendu |
| --- | --- | --- |
| E1 | Inscription candidat avec **ton** adresse | E-mail dans ta langue, à l'identité Tamurt (si les modèles sont appliqués), lien → « Activer mon compte » → espace |
| E2 | « Mot de passe oublié » pour ce compte | Lien → « Choisir un nouveau mot de passe » → connexion avec le nouveau |

Avec les modèles Supabase par défaut (en anglais), les liens fonctionnent aussi depuis le
01/12 : le lien est d'abord vérifié par Supabase, puis la même page demande un clic.

## Ce que les tests automatiques couvrent déjà

Voir [RECETTE.md](RECETTE.md), « Déjà couvert par les tests automatiques ». Cette recette manuelle
vérifie ce qu'ils ne peuvent pas faire : le vrai widget Cloudflare, les vrais appareils, les
e-mails reçus et le Checkout Stripe saisi à la main.
