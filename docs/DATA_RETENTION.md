# Conservation des données

Ce document recense les durées **effectivement appliquées par le code**.
- Elles sont appliquées par la tâche planifiée `/api/cron/maintenance`, qui appelle `public.run_maintenance()` toutes les heures.
- Elles correspondent à la section 7 de la politique de confidentialité (`content/legal/*/privacy.md`, mise à jour du 2 décembre 2026).
- Les durées réglables se modifient dans `/admin/settings` (`platform_settings`).
- Toute modification d'une durée doit être reportée dans la politique de confidentialité.

| Données | Règle appliquée | Mécanisme |
|---|---|---|
| Compte, profil, préférences | jusqu'à la suppression par l'utilisateur, ou sur demande traitée par l'équipe | suppression de l'utilisateur d'authentification et cascade sur les données liées |
| CV (versions) | effacés à la suppression du compte ; versions remplacées ou supprimées effacées dès qu'aucune candidature en cours ne les utilise | maintenance (étape 5) et suppression du compte |
| Candidatures | anonymisées **24 mois** après la clôture, l'expiration ou le refus de l'annonce, et au plus tard **36 mois** après leur envoi (`retention.applications_months`) ; inaccessibles au recruteur dès le retrait ou la suppression du compte | maintenance (étape 4), RLS |
| Identité transmise avec une candidature (nom, e-mail, téléphone, ville) | conservée à part du profil professionnel (`application_identities`) et communiquée au recruteur seulement après acceptation ; **effacée** dès l'anonymisation de la candidature (24 ou 36 mois ci-dessus, ou suppression du compte) | déclencheur `applications_purge_identity` |
| Demandes de levée de l'anonymat | une demande sans réponse **expire après 14 jours** (`anonymity.request_ttl_days`) ; nouvelle demande possible **30 jours** après un refus ou un retrait (`anonymity.request_cooldown_days`) ; l'historique (statut et dates, sans donnée du candidat) reste avec la candidature comme trace du consentement | maintenance horaire (`expire_identity_requests`) |
| Version anonymisée d'un CV | conservée avec la version du CV ; effacée en même temps que le fichier (versions purgées) et à la suppression du compte | `resume_mark_files_deleted`, cascade |
| Vivier de candidats | **aucun** : une candidature n'est jamais réutilisée pour une autre offre | — |
| Justificatifs de vérification | supprimés **90 jours** après le dépôt (`retention.verification_documents_days`) | maintenance (étape 6) |
| Rapports de vérification | supprimés **365 jours** après leur création (`retention.verification_days`) | maintenance (étape 7) |
| Journal technique des e-mails | e-mails envoyés : 90 jours ; échecs définitifs : 30 jours | maintenance (étape 7) |
| Notifications lues | 180 jours | maintenance (étape 7) |
| Événements Stripe | contenu brut effacé après 90 jours ; identifiant et type conservés (idempotence) | maintenance (étape 7) |
| Compteurs anti-abus | 2 jours (empreintes d'IP, jamais d'IP en clair) | maintenance (étape 7) |
| **Journal des accès aux données** (téléchargements de CV, exports, levées d'anonymat) | **12 mois** | maintenance (étape 8) |
| **Journal des actions d'administration** | **3 ans** ; la table reste en ajout seul : seule la purge peut supprimer (réglage `app.retention_purge` limité à sa transaction) | maintenance (étape 8), déclencheur `admin_audit_logs_append_only` |
| **Signalements** | **anonymisés 12 mois après la décision** (auteur, e-mail, texte libre et note de décision effacés ; motif et décision conservés) ; un signalement non traité reste intact | maintenance (étape 8) |
| **Demandes d'exercice des droits** | **3 ans** après la réponse (preuve du traitement) | maintenance (étape 8) |
| **Paiements, factures, remboursements** | **10 ans** (obligations comptables et fiscales ; c'est la durée française du code de commerce, art. L123-22, la plus longue des pays concernés : à confirmer avec le comptable selon l'entité qui facture) | maintenance (étape 8) |

## Suppression d'un compte et journaux

- La suppression d'un compte vide l'auteur des lignes des deux journaux (`actor_id` mis à `NULL` par la clé étrangère). Les lignes restent jusqu'à leur durée de conservation.
- C'est la seule modification permise sur une ligne existante, et seulement si le compte de l'auteur n'existe plus (migration `20261202120000_account_deletion_journals.sql`).
- **Correction du 2 décembre 2026** : auparavant, les déclencheurs « ajout seul » refusaient cette mise à jour. La suppression échouait donc pour tout compte présent dans un journal, par exemple après un export de données ou le téléchargement d'un CV.

## Tests

| Test | Ce qu'il vérifie |
| --- | --- |
| `tests/integration/db/retention-and-erasure.test.ts` | Purges de l'étape 8 (lignes au-delà et en deçà de chaque durée). Suppression d'un compte présent dans les deux journaux. Refus de toute autre modification. |
| `tests/integration/db/anonymous-applications.test.ts`, `launch-free-period.test.ts` | Étapes 0 à 7. |

## Non implémenté (décision du propriétaire)

| Données | État |
|---|---|
| Comptes inactifs | Aucune suppression automatique : la politique indique une conservation « tant que le compte existe ». Une règle est possible, par exemple une suppression après 24 mois sans connexion, précédée d'un e-mail. Elle demande une décision, la mise à jour de la politique et une étape de maintenance testée. Voir JURIDIQUE.md. |
