# CV anonymisé : détection, contrôles du serveur et correction des versions existantes

> L'anonymisation automatique **ne peut pas être garantie à 100 %**. Un intitulé rare, un petit
> employeur ou une combinaison de détails peuvent encore orienter vers une personne. Les contrôles
> ci-dessous réduisent fortement le risque d'identification directe ; ils ne remplacent ni la
> relecture du candidat ni la prudence des recruteurs.

## 1. Le défaut constaté en recette (01/12/2026)

Un compte de test fictif a importé un CV portant **une autre identité**. Dans la version
« anonymisée », le prénom et le nom du CV restaient en clair.

Cause : seuls le prénom et le nom **du compte** étaient masqués. Le CV lui-même n'était pas
analysé pour y trouver un nom de personne.

## 2. Ce qui est détecté maintenant

Code : `src/lib/privacy/identity-detect.ts`, `redact.ts`, `anonymized-cv.ts`.

| Source | Exemple fictif | Niveau |
| --- | --- | --- |
| Nom et prénom du compte | toutes formes : casse, accents, trait d'union ou espace | certain |
| Libellés | « Nom : … », « Prénom : … », « Name: … », « Apellidos: … », « الاسم: … » | certain |
| En-tête du CV | segment en forme de nom avec un prénom connu ou la convention « Prénom NOM » (« Amélie DURANDEAU ») | certain |
| Adresse e-mail et liens de profil | `amelie.durandeau@…`, `linkedin.com/in/amelie-durandeau` : le nom écrit dans l'adresse | certain |
| Ligne isolée « Prénom NOM » ailleurs (CV sur deux colonnes, signature) | « Karim HADDOUMI » | certain |
| Première ligne en forme de nom, sans prénom connu | « Tiwizi Amrar » | probable |
| « Prénom Nom » dans le texte, civilité suivie d'un nom | « avec Karim Haddoumi », « M. Lefébrault » | masqué dans la première version, signalé ensuite |

Les noms composés, les particules (« de La », « Aït », « Ben ») et les variantes d'écriture sont
pris en compte. Une particule seule n'est jamais masquée dans le reste du texte : « des »,
« van » ou « de » restent lisibles.

Ne sont **pas** pris pour des noms :
- les établissements et lieux (« Université Claude Bernard », « rue Victor Hugo ») ;
- les marques célèbres (« Louis Vuitton ») ;
- les intitulés de poste, rubriques et technologies.

Restent aussi masqués, comme avant :
- e-mails, téléphones et longs numéros, liens et pseudonymes ;
- adresse, date et lieu de naissance, âge ;
- civilité, nationalité, situation familiale, numéros d'identité.

Correction annexe : le filet de sécurité de la base prenait une période « 01/2019-06/2021 » pour un
numéro de téléphone et la masquait. Ce n'est plus le cas (migration `20261201090000`).

## 3. Les contrôles avant toute présentation aux recruteurs

1. **Première version** (à l'import) : tout ce qui est certain ou probable est masqué, ainsi que
   les « Prénom Nom » trouvés dans le texte. Masquer un peu trop est voulu : le candidat peut
   rétablir ce qui n'est pas un nom.
2. **Validation par le candidat** : le serveur relit le fichier d'origine pour retrouver
   l'identité écrite dans le CV, puis il contrôle le texte validé.
   - Les noms **certains**, ceux du compte et les coordonnées sont masqués à nouveau, même retapés
     autrement. Le candidat doit alors relire et revalider.
   - Un **identifiant direct** encore visible (e-mail, téléphone, lien, ligne « Nom : … » ou
     « Date de naissance : … » non masquée) **bloque** la validation, avec la liste des éléments
     en cause.
   - Ce qui **ressemble encore à un nom** (en-tête, « Prénom Nom ») est listé avec le numéro de
     ligne. La validation exige de le corriger, ou de **confirmer explicitement** que ce n'est
     pas un nom. Cette confirmation ne vaut que pour la liste affichée : un nouvel élément
     demande une nouvelle confirmation. Seul le nombre d'éléments confirmés est conservé, jamais
     leur contenu.
   - Si le fichier d'origine ne peut pas être relu, la validation est refusée et la version reste
     non validée.
3. **Base de données** :
   - la validation n'est possible que par le serveur, après ses contrôles (fonction
     `resume_review_anonymized_text`, rôle service) ;
   - le candidat ne peut plus valider directement par l'API ;
   - la base masque une dernière fois le texte et refuse la validation si ce masquage change
     quelque chose.
4. **Affichage au recruteur** (`recruiter_get_application`) : le texte n'est fourni que s'il a été
   validé avec la **version actuelle des contrôles** (`app.anonymization_engine_version()` = 2).
   La page recruteur refait un dernier contrôle des identifiants directs. Si un problème est
   trouvé, le texte n'est pas affiché ; seul un message technique sans contenu est journalisé.

Le candidat voit à côté du texte un **aperçu exact** de ce que lira le recruteur : le même
composant, présenté par rubriques (voir § 5).

## 4. Correction des versions validées avant ces contrôles

Procédure sûre, sans exposition pendant la correction :

1. Dès la migration `20261201090000`, toute version validée avec des contrôles plus anciens
   **n'est plus montrée aux recruteurs**. Ils voient « en cours de nouvelle vérification » et
   évaluent le profil professionnel en attendant.
2. La tâche de maintenance quotidienne (`/api/cron/maintenance`) contrôle à nouveau ces versions
   par lots de 20 :
   - **propre** : la version redevient visible ;
   - **sinon** : le texte est masqué à nouveau et repasse « à vérifier ». Le candidat reçoit une
     notification et un e-mail sans aucune donnée personnelle (identifiant technique de la
     version seulement), qui l'invitent à relire et revalider.
3. À la main, après une mise à jour des contrôles, avec la clé secrète du projet. Le script
   n'affiche que des nombres. En simulation d'abord :

```bash
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=<clé secrète> npx tsx scripts/recheck-anonymized-cvs.ts --dry-run
```

   Puis sans `--dry-run`, à relancer tant que `remaining` est supérieur à 0.

Journaux : identifiants techniques et nombres uniquement, jamais de texte de CV ni de nom.

### Préproduction, 01/12/2026

- Migration appliquée.
- Une seule version validée existait : celle de la recette. Elle est masquée aux recruteurs depuis
  la migration.
- La simulation du re-contrôle donne : 1 examinée, 0 validée telle quelle, 1 à renvoyer au
  candidat (le nom écrit dans le CV est détecté).

## 5. Présentation du CV anonymisé

Code : `src/lib/privacy/cv-structure.ts`, `src/components/privacy/anonymized-cv-view.tsx`.

- **Rubriques reconnues** dans le CV (français, anglais, espagnol, arabe) : profil professionnel,
  compétences, expériences, formation, diplômes et certifications, autres informations
  professionnelles. Elles sont présentées dans cet ordre.
- **Mise en forme** :
  - les lignes commençant par une période deviennent le titre d'une expérience ou d'une
    formation ;
  - les puces deviennent des listes ;
  - les compétences courtes deviennent des étiquettes ;
  - les mentions masquées apparaissent en étiquettes discrètes.
- **Rien n'est inventé ni reformulé.** Chaque ligne validée apparaît une fois, telle quelle (vérifié
  par un test). Sans rubrique reconnue, le texte est montré tel quel, par paragraphes.

## 6. Intitulés neutres pendant la phase anonyme

Code : `src/lib/privacy/neutral-title.ts`.

Le titre du profil et les intitulés d'expérience montrés au recruteur avant la levée de l'anonymat
sont présentés sans marque de genre. Par exemple, « Développeuse web » et « Développeur web »
deviennent « Développement web ».

- La transformation ne s'applique que lorsqu'elle est sûre. Si un mot accordé la rendrait
  incorrecte, l'intitulé est laissé tel quel.
- Le profil du candidat, ses diplômes et le texte de son CV ne sont jamais modifiés.

## 7. Limites connues

- **Heuristique** : un nom absent du dictionnaire de prénoms, écrit au milieu d'une phrase et sans
  autre indice peut ne pas être repéré. D'où la relecture du candidat et la confirmation explicite.
- **CV scanné (image)** : aucun texte n'est lu. Le candidat rédige lui-même la version anonyme,
  contrôlée de la même façon.
- **Détails indirects** : employeur très petit, intitulé rare, dates combinées… Ils ne sont pas
  évalués : ce n'est pas un identifiant direct.
- **Langues de détection** : français, anglais, espagnol et arabe (libellés et rubriques). Les CV
  en tamazight sont traités par les règles générales (forme d'un nom, e-mail, libellé « Isem : »).
