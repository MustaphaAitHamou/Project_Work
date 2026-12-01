/**
 * Vocabulaire commun à la détection des noms dans un CV (identity-detect.ts) et à sa mise en
 * sections (cv-structure.ts). Tous les mots sont en minuscules et sans accents.
 */

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

export const stripAccents = (s: string) => s.normalize("NFD").replace(/\p{M}+/gu, "");
/** Minuscules sans accents, apostrophes typographiques ramenées à « ' ». */
export const fold = (s: string) => stripAccents(s).toLowerCase().replace(/[’`´]/g, "'");

/** Particules des noms composés (« de La Fontaine », « Aït Ahmed », « Ben Ali », « van Damme »). */
export const PARTICLES = words(`
  de du des del della dei der den di da das do dos van von ter te le la les el al ben bin bent ibn ait
  ou oul ould mac st ste y e at nait
`);

/** Civilités (révèlent le genre ; un nom les suit souvent). */
export const CIVILITIES = words(`m mr mrs ms mme mlle monsieur madame mademoiselle sr sra srta dr pr`);

/**
 * Mots qui ne sont pas des noms de personne : titres de rubriques, mots fréquents d'un CV,
 * métiers usuels qui ne sont pas aussi des patronymes courants, technologies, lieux des
 * marchés, mois. (Les métiers qui sont aussi des noms de famille — Boulanger, Charpentier,
 * Mercier… — n'y figurent pas exprès.)
 */
export const NOT_NAME_WORDS = words(`
  curriculum vitae cv resume hoja vida lettre motivation  profil profile profiles perfil sommaire
  summary objectif objectifs objective objetivo apropos about propos presentation experience experiences
  experiencia experiencias professionnelle professionnelles professionnel professionnels professional
  professionnal profesional profesionales laborale laboral parcours carriere career historique
  emploi emplois employment work works formation formations education educacion etudes studies estudios
  scolarite cursus diplome diplomes diploma diplomas degree degrees titulo titulos certification
  certifications certificat certificats certificates competence competences skills skill habilidades
  habilidad aptitudes aptitude atouts qualites qualities savoir etre faire soft hard cles cle key
  techniques technique technical tecnicas informatique informatiques computer outils tools herramientas
  logiciels software langues langue languages language idiomas idioma linguistiques loisirs hobbies
  interets interests intereses centres activites activities extra benevolat volunteering voluntariado
  references reference referencias projets projet projects project proyectos realisations achievements
  logros publications prix awards distinctions informations information personnelles personal personales
  details datos contact contacts contacto coordonnees divers autres other others otros additional
  complementaires complementary mobilite mobility disponible disponibilite disponibilidad available
  availability immediate immediatement permis license licence licencia vehicule vehiculee conduite driving
  nationale national internationale international internacional recherche searching busco alternance
  stage stages internship pasantia apprentissage poste position puesto cdi cdd interim freelance
  developpeur developpeuse developer developers desarrollador desarrolladora programmeur programmeuse
  programmer ingenieur ingenieure engineer engineering ingeniero ingeniera manager managers management
  gestionnaire gestion responsable directeur directrice director directora dirigeant dirigeante gerant
  gerante chef cheffe head lead leader principal senior junior confirme confirmee expert experte
  stagiaire intern alternant alternante apprenti apprentie consultant consultante consultor consultora
  analyste analyst analista architecte architect arquitecto arquitecta designer designers disenador
  disenadora graphiste graphic technicien technicienne technician tecnico tecnica assistant assistante
  assistants asistente secretaire secretary secretaria commercial commerciale commerciaux sales vente ventes
  ventas vendeur vendeuse seller comptable comptabilite accountant accounting contable infirmier infirmiere
  nurse enfermero enfermera aide soignant soignante auxiliaire medecin doctor medico pharmacien
  pharmacienne professeur professeure enseignant enseignante teacher profesor profesora formateur
  formatrice trainer educateur educatrice animateur animatrice chauffeur driver conductor cuisinier
  cuisiniere cook serveur serveuse waiter waitress camarero camarera receptionniste receptionist hote
  hotesse agent agente operateur operatrice operator ouvrier ouvriere worker electricien electricienne
  electrician plombier plumber mecanicien mecanicienne mechanic soudeur welder magasinier magasiniere
  cariste preparateur preparatrice logisticien logisticienne juriste avocat avocate lawyer abogado abogada
  notaire auditeur auditrice auditor controleur controleuse controller acheteur acheteuse buyer charge
  chargee officer administrateur administratrice administrator administrador administradora specialist
  specialiste especialista coordinateur coordinatrice coordinator coordinador coordinadora superviseur
  superviseure supervisor conseiller conseillere advisor adviser asesor ambassadeur ambassadrice
  ambassador associate associe associee partner fondateur fondatrice founder cofondateur ceo cto cfo coo
  cio vp president presidente owner entrepreneur independant independante agence agency office bureau
  account product produit scrum master full stack front back end web mobile cloud devops data big
  scientist science sciences ia ai machine learning reseau reseaux network networks systeme systemes
  system systems securite security cybersecurite cybersecurity marketing communication communications
  digital numerique ux ui business finance finances financier financiere juridique legal rh hr ressources
  humaines human resources recursos humanos client clients customer customers service services support
  helpdesk logistique logistics production qualite quality maintenance industriel industrielle
  industrial methodes methods achats purchasing approvisionnement supply chain transport transports
  commerce international btp construction batiment immobilier banque bank assurance insurance sante
  health social sociale education enfance petite hotellerie restauration tourisme evenementiel
  react typescript javascript java python php sql node angular vue docker kubernetes linux windows
  excel word office powerpoint sap salesforce figma photoshop html css
    lyon marseille toulouse nice nantes strasbourg montpellier bordeaux lille rennes reims
  grenoble dijon angers nimes brest tours limoges amiens metz besancon perpignan orleans rouen mulhouse
  caen  avignon belgique belgium bruxelles brussels liege anvers antwerpen gand gent charleroi namur
  suisse switzerland schweiz geneve geneva lausanne zurich berne bern bale basel luxembourg canada quebec
  montreal toronto ottawa vancouver calgary gatineau sherbrooke  espagne spain espana madrid
  barcelona barcelone valencia valence sevilla seville malaga bilbao zaragoza royaume uni united kingdom
  uk london londres manchester birmingham edinburgh glasgow algerie algeria alger algiers oran constantine
  annaba bejaia tizi ouzou setif blida batna boumerdes bouira kabylie maroc morocco casablanca rabat
  marrakech fes tanger agadir tunisie tunisia tunis sfax sousse portugal lisbonne lisboa porto italie
  italia italy rome roma  milano allemagne germany berlin munich etats unis usa europe afrique
  africa amerique america ile iles region normandie bretagne occitanie provence alpes  azur auvergne
  rhone hauts grand est ouest nord sud centre val loire pays nouvelle aquitaine bourgogne franche comte
  janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre january february
  march april may june july august september october november december enero febrero marzo abril mayo
  junio julio agosto septiembre octubre noviembre diciembre lundi mardi mercredi jeudi vendredi samedi
  dimanche tel telephone phone movil mobile portable email mail courriel adresse address direccion
  linkedin github gitlab portfolio site internet www
  sas sarl sasu eurl sa inc ltd llc gmbh sl slu sau spa srl bv nv corp corporation group groupe holding
  consulting conseil solutions technologies technology tech studio studios labs lab partners associates
  compagnie company cie fils
  avec pour chez dans sur par mais donc puis ensuite depuis aussi tres plus moins tout tous toute toutes
  je nous vous il elle ils elles mon mes notre votre leur leurs cette ces the and with for from into
  our your their this that these those con para por sin sobre desde hasta entre como
`);

/** Mots arabes qui ne sont pas des noms (rubriques et métiers fréquents). */
export const NOT_NAME_WORDS_AR = new Set(
  `سيرة ذاتية السيرة الذاتية الخبرة الخبرات المهنية التعليم التكوين المؤهلات الشهادات المهارات اللغات الاتصال
  معلومات شخصية الشخصية مهندس مهندسة مطور مطورة مدير مديرة محاسب محاسبة ممرض ممرضة أستاذ أستاذة تقني تقنية
  مساعد مساعدة مسؤول مسؤولة رئيس مشروع برمجيات الويب الهاتف البريد الإلكتروني العنوان الهوايات المراجع`
    .split(/\s+/)
    .filter(Boolean),
);

/**
 * Lieux et établissements : sur une ligne qui en contient un, « Prénom Nom » désigne le plus
 * souvent une université, un lycée, une rue ou un hôpital (« Université Claude Bernard »).
 */
export const INSTITUTION_WORDS = words(`
  universite university universidad universitat universita univ ecole school escuela escola lycee
  college colegio institut institute instituto faculte faculty facultad iut ufr chu hopital hospital
  clinique clinic centre center fondation foundation fundacion academie academy rue avenue boulevard bd
  allee place plaza calle aeroport airport stade stadium gare station prix award bourse musee museum
  campus residence quartier cite
`);
export const INSTITUTION_WORDS_AR = ["جامعة", "معهد", "مدرسة", "ثانوية", "مستشفى", "شارع"];

/**
 * Noms de personnes célèbres devenus des marques, des établissements ou des lieux : jamais
 * signalés comme le nom d'une personne.
 */
export const FAMOUS_NAMES = new Set(
  `louis vuitton|christian dior|christian louboutin|yves rocher|yves saint|pierre fabre|pierre cardin|hugo boss|
  ralph lauren|calvin klein|tommy hilfiger|thomas cook|jean coutu|marcel dassault|victor hugo|jules ferry|
  jean moulin|jean jaures|marie curie|louis pasteur|louis lumiere|paul sabatier|claude bernard|jean monnet|
  paul valery|blaise pascal|joseph fourier|gustave eiffel|henri poincare|albert einstein|thomas edison|
  benjamin franklin|george washington|johns hopkins|juan carlos|pompeu fabra|ramon llull|mouloud mammeri|
  abderrahmane mira|houari boumediene|ferhat abbas|mohamed khider|saad dahlab|badji mokhtar|kasdi merbah|
  mohamed boudiaf|djillali liabes|ziane achour|mustapha stambouli|hadj lakhdar|abdelhamid mehri|
  salah boubnider|abdelmalek essaadi|cadi ayyad|moulay ismail|ibn khaldoun|ibn sina|ibn tofail|ibn zohr|
  hassan ii|mohammed v|charles de|jean paul|pierre et|marie et|bill gates|steve jobs|elon musk`
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean),
);

/** Parties d'adresses e-mail qui ne sont pas des noms (« contact@ », « cv.jobs@ »). */
export const GENERIC_EMAIL_PARTS = words(`
  contact contacts info infos information cv job jobs emploi mail email courriel hello bonjour hola admin
  rh hr recrutement recruitment candidature candidat candidate pro perso personal work travail me moi dev
  developer web office support sales team noreply test demo user utilisateur official officiel gmail
  hotmail yahoo outlook icloud
`);
