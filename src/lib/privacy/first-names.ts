/**
 * Prénoms courants (minuscules, sans accents) des marchés de Tamurt Jobs et des pays d'origine
 * fréquents des candidats : France, Belgique, Suisse, Luxembourg, Canada, Espagne, Royaume-Uni,
 * Maghreb et Kabylie (transcriptions latines usuelles), Portugal, Italie, Allemagne, Pays-Bas,
 * Turquie, Afrique de l'Ouest.
 *
 * Sert uniquement à reconnaître un nom de personne dans un CV (« Amélie DURAND », « Karim
 * Haddad ») ; la liste n'a pas à être complète : la forme de l'en-tête, les libellés « Nom : » et
 * l'adresse e-mail sont aussi utilisés.
 */
const LIST = `
aaron abdallah abdel abdelaziz abdelhak abdelkader abdellah abderrahim abderrahmane abdou abdoulaye abdul
achille adam adama adel adele adil adrian adrien agathe agnes agustin ahmad ahmed ahmet aicha aida aimee
aissatou akli aksel alain alan alba albane albert alberto alessandra alessandro alessia alex alexander
alexandra alexandre alexis alfie alfonso alfred ali alice alicia aline alix aliou alison allan alma amadou
amandine amanda amar amayas ambre amel amelia amelie amin amina aminata amine amir amira amy anais anas
anatole andre andrea andreas andres andrew ange angela angele angelique angelo ania anis anissa anita anna
annabelle anne annick annie anouk anthony antoine antoinette antonio anwar apolline archie ariane arezki
armand armelle arnaud arthur assia astrid audrey augustin aurelie aurelien aurore austin ava awa axel axelle
aya ayman aymen aymeric ayoub ayse aziz aziza badr baptiste barbara bastien beatrice beatriz belaid
benedicte benjamin benoit berangere bernadette bernard bertrand bilal binta blandine boubacar brahim brandon
brenda brian brigitte bruno bryan burak camila camille candela capucine carine carla carlos carmen carole
caroline cassandre catalina catarina catherine cecile cedric celia celine celya chafia chaima chantal charles
charlie charlotte cheikh cherif chiara chloe christelle christian christiane christine christophe
christopher claire clara clarisse claude claudia claudine clemence clementine clotilde colette coline
coralie corentin corinne cristian cristina cyril cyrielle dalia dalila damien dan dani daniel daniela
danielle danny daoud david deborah delphine denis denise didier diego dihya dimitri djamel djamila
dominique donald doria dorian doris driss dylan edgar edith edouard eduardo elena eleonore elias elif elina
elisa elisabeth elise eliott eliza elizabeth ella elodie eloise elsa emeline emilia emilie emilio emily
emine emma emmanuel emmanuelle emre enrique enzo eric erik erwan esteban estelle esther ethan etienne
eugene eugenie eva evan eve evelyne fabien fabienne fabio fabrice fadela fadila fadoua fahd faiza fanny
fares farid farida faroudja fatiha fatima fatma fatou faustine faycal fayssal federica federico
felipe felix ferhat fernanda fernando flavie florian florent florentin fouad francesca francesco franck
francis francisco francois francoise frank frederic frederique gabriel gabriela gabrielle gael gaelle gaetan
garance gaspard gaston gauthier gautier genevieve geoffrey george georges gerald gerard germain ghania
ghislaine gilbert gilles giorgia giovanni gisele giulia giuseppe gonzalo gregoire gregory guilhem guillaume
guillermo gustave guy habib hadia hafid hafida hafsa hakim hakima hamid hamza hanane hanna hannah harry
hassan hatice hayat hector helena helene heloise henri herve hicham hichem hocine hortense houari houcine
houda hugo hugues huseyin ibrahim ibrahima ibtissam idir idriss ikram ilan ilias ilona ilyas ilyes iman
imane imen ines ingrid irene isaac isabel isabella isabelle ismael ismail ivan jacqueline jacques jade
jamal jamel jamila jan jane janine jasmine javier jean jeanne jennifer jeremie jeremy jerome jesus jessica
joachim joana joanna joao joaquin jocelyne joel johan johanna john jonathan jordi jorge jose josef joseph
josephine josette josiane josue juan juba judith jugurtha jules julia julian juliane julie julien juliette
justin justine kader kadiatou kahina kamal kamel karen karim karima karine katarina katharina katia kelly
kenza kevin khadija khaled khalid kheira killian kim koceila kylian lakhdar lamia lamine lana lara lars
latifa laura laure laurence laurent lea leandre leila lena leo leon leonard leonie leyla liam lila lilian
lilou lina linda lionel lisa lise lola lorena lorenzo loic lou louane louis louisa louise louiza lounes
lounis luc luca lucas lucia luciano lucie lucien lucile ludivine ludovic luigi luis luisa lunja lydia
lydie lyes lyna lynda macarena madeleine madjid mael maelle maeva mahdi mahmoud majid malek malik malika
mamadou manon manuel manuela marc marcel marcela marco marcos margaux margot maria mariam mariama marian
mariana marianne marie marielle marina mario marion marius marjorie marlene marta marthe martin martina
martine marwa marwan mary maryam maryse massilia massin massinissa mathias mathieu mathilde mathis matteo
matthew matthias matthieu maud maurice max maxence maxime maya mazigh mehdi mehmet melanie melina melissa
melodie meline menad merve meriem messaoud mia michael michel michele michelle miguel mila milan miriam
mohamed mohammed mohand mokrane monica monique morgane mouloud mounia mounir mounira mourad moussa
muhammad murat murielle mustafa mustapha myriam nabil nabila nacer nacim nadia nadir nadine nadjat naima
nancy naomi nasser nassim nassima natalia natacha nathalie nathan nawal nawel nesrine nicolas nicole nina
noah noam noe noelia noemie nolan nora nordine nour noura noureddine nuria oceane octave odile olga olivia
olivier omar ophelie oriane oscar osman othmane ouardia ouarda oumou ourida oussama pablo paola pascal
pascale patricia patrick paul paula paulette pauline pedro perrine peter petra philippe pierre pietro
pilar priscilla quentin rabah rachel rachid rachida rafael rafik ramdane ramon ramzi rania raoul raphael
raphaelle raquel raul raymond rayan rebecca regine regis remi remy renaud rene riad richard rim roberto
robert robin rocio rodolphe rodrigo roger roland romain romane romuald ruben rui ryad ryan rym sabine
sabrina sacha safia said saida salah salem saliha salim salma salome salvador samia samir samira sami
samuel sandra sandrine sara sarah selma serge sergio severine sihem siham simon simone slimane smail
sofiane sofia sonia sophia sophie soraya souad soufiane souleymane soumia stefan stefano stella stephane
stephanie steve steven susana susanne suzanne sylia sylvain sylvie tahar tanguy tanina tannina taoufik
taous tarek tarik tassadit teresa thanina theo theophile therese thibault thibaut thierry thilelli thomas
tiago timothee tinhinane tiphaine tiziri thiziri titouan tom tomas toufik tristan ugo ursula valentin
valentina valerie valeria vanessa vera veronica veronique victor vincent virginie vivien wafa walid
warda wassila wassim wiam william wissam xavier ximena yacine yamina yanis yann yannick yannis yasmina
yasmine yassine yazid yidir youcef younes youssef yusuf yuba yves yvette yvonne zahia zahra zakaria zeynep
zineb zinedine zohra zoubir zoe zoulikha
`;

/**
 * Prénoms qui sont aussi des mots courants, des lieux ou des marques (« Rose », « Marine
 * nationale », « Florence », « Morgan Stanley ») : reconnus dans l'en-tête du CV, jamais seuls
 * dans le corps du texte.
 */
const AMBIGUOUS = `
amparo angel aurora blanca chance clement constance consuelo desire dolores esperanza fleur florence
france gloria grace hope iris jordan joy lourdes marine mercedes morgan nancy olive paris perle pilar
prune rocio rosa rose soledad victoire victoria violette
`;

const words = (s: string) => s.split(/\s+/).filter(Boolean);

export const AMBIGUOUS_FIRST_NAMES: ReadonlySet<string> = new Set(words(AMBIGUOUS));
export const FIRST_NAMES: ReadonlySet<string> = new Set([...words(LIST), ...AMBIGUOUS_FIRST_NAMES]);
