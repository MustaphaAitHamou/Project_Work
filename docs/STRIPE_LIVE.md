# Stripe live — préparation pour Tamurt Services LLC

> **Rien n'est activé.** Aucun paiement réel, aucun compte créé, aucune entité modifiée. Ce
> document prépare tes décisions et l'échange avec le support de Stripe. Les points juridiques et
> fiscaux sont à faire valider par ton conseil et ton comptable.

## 1. État du compte actuel (lu le 01/12/2026 avec la clé de test, sans donnée personnelle)

| Propriété | Valeur | Conséquence |
| --- | --- | --- |
| Pays du compte | **FR** (France) | compte prévu pour une entreprise établie en France |
| Activation (`details_submitted`) | **non** : aucune information envoyée | paiements et virements réels désactivés |
| Type d'entreprise | non renseigné | — |
| Devise par défaut | EUR | — |

## 2. Contrainte de pays

- D'après Stripe, **le pays d'un compte ne peut plus être changé après son activation** ([support Stripe](https://support.stripe.com/questions/change-the-country-my-stripe-account-is-registered-in), [activation](https://docs.stripe.com/get-started/account/activate)).
- Tamurt Services LLC est une société **américaine**. Un compte Stripe est ouvert dans le pays où l'entreprise est établie. Une LLC américaine sans établissement en France ne correspond pas à un compte FR.
- Ton compte n'est **pas encore activé**. Je n'ai pas trouvé de source officielle claire sur un changement de pays **avant** activation. Pour garder ce compte, la démarche est donc :
  1. **avant toute activation**, contacter le support Stripe (Dashboard → Aide → Contacter le support) avec le message du § 5. Leur demander si le pays de ce compte non activé peut passer aux États-Unis ;
  2. **ne pas remplir le formulaire d'activation avec les informations françaises** en attendant : une fois activé en FR, le pays est définitivement figé.
- Si Stripe refuse, il faudra un compte **US** distinct, rattaché au même identifiant Stripe (plusieurs comptes par identifiant sont possibles). C'est ta décision, et je ne le crée pas. Le code ne change pas : seules les clés changent.

**Intervention du support Stripe : indispensable** pour conserver le compte actuel avec Tamurt Services LLC.

## 3. Ce qu'il faudra pour activer un compte US au nom de Tamurt Services LLC

À confirmer par Stripe pendant l'activation :
- l'**EIN** de la LLC (en cours de traitement à l'IRS) : sans lui, pas d'activation ;
- les statuts ou l'acte d'enregistrement de la LLC (État d'immatriculation, date, adresse aux États-Unis) ;
- le représentant : identité (passeport), fonction, adresse, et éventuellement les associés à 25 % ou plus ;
- un **compte bancaire américain en USD** au nom de la LLC pour les virements. Les clients paient en euros ; Stripe convertit en USD au versement (frais de conversion à vérifier) ;
- le site public avec CGV, politique de remboursement, contact et description de l'activité (abonnement mensuel à la publication d'annonces d'emploi). Tout cela est déjà dans le site, `[À VALIDER]` par ton conseil ;
- le libellé de relevé bancaire, par exemple `TAMURT JOBS`, et un e-mail ou téléphone de support.

## 4. Mise en route live (le jour où tu l'autorises)

1. Dans le compte live :
   - Back-office Tamurt Jobs → Tarifs → **« Créer le prix Stripe »** : 5,95 € HT par mois, taxe en sus ;
   - webhook live vers `https://tamurtjobs.com/api/stripe/webhook`, avec ces 18 événements :
     - `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` ;
     - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` ;
     - `invoice.created`, `invoice.finalized`, `invoice.updated`, `invoice.paid`, `invoice.payment_failed`, `invoice.voided`, `invoice.marked_uncollectible` ;
     - `refund.created`, `refund.updated`.
2. Portail client live : `node scripts/stripe-setup-portal.mjs --site-url https://tamurtjobs.com`. Il configure :
   - la résiliation en fin de période ;
   - le changement de carte ;
   - l'accès aux factures ;
   - aucun changement d'offre.
3. Sur le serveur Iglao, dans `/etc/tamurt-jobs/env` : `STRIPE_SECRET_KEY` (`sk_live_…`), `STRIPE_WEBHOOK_SECRET` et `STRIPE_AUTOMATIC_TAX`, selon la décision fiscale du § 6. Puis `systemctl restart tamurt-jobs`.
4. Contrôle : `/api/health` (avec le secret des tâches) ne doit plus signaler `stripe_not_live`. Faire ensuite un paiement réel de contrôle sur une annonce interne, puis le rembourser depuis le back-office (rôle finance).

**Calendrier** : pas nécessaire pour ouvrir la bêta gratuite. En revanche, il est nécessaire **avant le 31/12/2026** pour que les recruteurs puissent souscrire avant la fin de la gratuité ; sinon, leurs annonces passeront en pause le 1er janvier.

## 5. Message proposé au support Stripe

> Bonjour, mon compte Stripe (pays France) n'a pas encore été activé et aucun paiement réel n'y a été
> effectué. L'entreprise qui exploitera ce compte est Tamurt Services LLC, société immatriculée aux
> États-Unis (EIN en cours d'attribution par l'IRS). Est-il possible de changer le pays de ce compte
> non activé vers les États-Unis, ou faut-il ouvrir un compte US distinct rattaché à mon identifiant ?
> Activité : abonnement mensuel de 5,95 € HT par annonce d'emploi publiée sur la plateforme
> Tamurt Jobs (clients professionnels en Europe et en Amérique du Nord).

## 6. Questions fiscales et juridiques à faire valider

Pour ton comptable et ton conseil ; je ne tranche rien :
- **TVA UE** : vente B2B de services électroniques par une société hors UE à des entreprises de l'UE. L'autoliquidation par le client est le cas général, avec collecte et contrôle du numéro de TVA. Le code collecte déjà le numéro de TVA au paiement.
- **Royaume-Uni, Suisse, Canada** : règles propres de TVA, TPS ou TVH sur les services numériques B2B.
- **États-Unis** : imposition des services numériques selon les États, et seuils.
- **Stripe Tax** : prêt dans le code (`STRIPE_AUTOMATIC_TAX`), désactivé. À activer après la décision fiscale.
- **Factures** : mentions obligatoires (vendeur Tamurt Services LLC, adresse, numéro de TVA du client, mention d'autoliquidation).
- **CGV** : les clauses de l'offre de lancement et de remboursement sont `[À VALIDER]`. Le vendeur nommé dans les textes doit être Tamurt Services LLC, comme sur le compte Stripe.

## 7. Vérifié en mode test le 01/12/2026

Suite réelle `tests/e2e/stripe-real.spec.ts`, 6 sur 6 :
- prix créé depuis le back-office, Checkout à 5,95 € HT ;
- carte 4242 sur horloge de test : publication, renouvellement, échec, délai de grâce, régularisation, résiliation, remboursement ;
- 3D Secure, carte refusée, portail client ;
- conversion de l'offre de lancement : essai jusqu'au 31/12, rien de prélevé avant.

Webhooks signés et refus des appels non signés : `stripe-webhook.spec.ts`, 4 sur 4 sur le serveur standard.
