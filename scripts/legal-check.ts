/**
 * Contrôle de complétude des textes juridiques avant une mise en production publique.
 *
 *   npm run legal:check
 *
 * Liste les informations légalement obligatoires encore inconnues (content/legal/publisher.json)
 * et échoue tant qu'il en manque : le déploiement de production (.github/workflows/deploy-iglao.yml)
 * l'exécute avant toute mise en ligne. La préproduction n'est pas concernée.
 */
import { LAUNCH_REQUIRED, missingLaunchFacts } from "../src/lib/legal/publisher";

const missing = missingLaunchFacts();
if (missing.length === 0) {
  console.log(`Textes juridiques complets (${LAUNCH_REQUIRED.length} informations obligatoires renseignées).`);
  process.exit(0);
}
console.error(`Textes juridiques incomplets : ${missing.length} information(s) obligatoire(s) manquante(s) dans content/legal/publisher.json :`);
for (const m of missing) console.error(`  - ${m.key} : ${m.why}`);
console.error("Voir docs/JURIDIQUE.md (section « Bloquant »).");
process.exit(1);
