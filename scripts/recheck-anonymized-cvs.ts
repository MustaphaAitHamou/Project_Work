/**
 * Tamurt Jobs — re-contrôle des CV anonymisés validés avant la version actuelle des contrôles.
 *
 * Même traitement que la tâche de maintenance quotidienne (/api/cron/maintenance), à lancer à la
 * main après une mise à jour des contrôles. N'affiche que des nombres : aucun texte de CV, aucun
 * nom, aucun identifiant de personne.
 *
 *   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=<clé secrète> npx tsx scripts/recheck-anonymized-cvs.ts --dry-run
 *   … puis sans --dry-run (par lots de --limit, 50 par défaut, à relancer tant que « remaining » > 0).
 *
 * Pendant la correction, rien n'est exposé : une version validée avec des contrôles plus anciens
 * n'est pas montrée aux recruteurs tant qu'elle n'a pas été contrôlée à nouveau.
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import { recheckApprovedAnonymizedCvs } from "../src/lib/privacy/anonymized-cv-checks";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const limitArg = args[args.indexOf("--limit") + 1];
const limit = args.includes("--limit") ? Math.max(1, Math.min(500, Number(limitArg) || 50)) : 50;
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("recheck-anonymized-cvs: SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(2);
}
const admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
// Quiet the per-version error lines (version ids only) unless asked.
if (!args.includes("--verbose")) console.error = () => {};
recheckApprovedAnonymizedCvs(admin, limit, { dryRun }).then(
  (report) => console.log(JSON.stringify({ dryRun, ...report })),
  (e: unknown) => {
    process.stderr.write(`recheck-anonymized-cvs: ${e instanceof Error ? e.message : "error"}\n`);
    process.exit(1);
  },
);
