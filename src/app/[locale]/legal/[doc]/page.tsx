import { readFile } from "node:fs/promises";
import type { ReactNode } from "react";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Languages } from "lucide-react";
import { getLanguageNamer } from "@/lib/i18n/names-server";
import { fillLegalTemplate } from "@/lib/legal/publisher";

const DOCS = ["terms", "employer-terms", "privacy", "cookies", "notice", "applications"] as const;
type Doc = (typeof DOCS)[number];

/**
 * Legal texts exist in French and English. Spanish, German, Portuguese, Italian and Dutch fall back
 * to English, Arabic and Tamazight to French: legal texts are not machine-translated, because an
 * approximate legal translation would be misleading.
 */
const FALLBACKS: Record<string, readonly string[]> = {
  fr: ["fr"],
  en: ["en", "fr"],
  es: ["es", "en", "fr"],
  de: ["de", "en", "fr"],
  pt: ["pt", "en", "fr"],
  it: ["it", "en", "fr"],
  nl: ["nl", "en", "fr"],
  ar: ["ar", "fr"],
  kab: ["fr"],
  "kab-tfng": ["fr"],
};

async function loadDoc(doc: Doc, locale: string): Promise<{ content: string; shownLocale: string }> {
  const base = path.join(process.cwd(), "content", "legal");
  for (const l of FALLBACKS[locale] ?? ["fr"]) {
    try {
      return { content: fillLegalTemplate(await readFile(path.join(base, l, `${doc}.md`), "utf8")), shownLocale: l };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
  notFound();
}

/** Stable anchor for a heading (« 4. Signaler une offre » → « signaler-une-offre »). */
function slug(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/^[\d.\s]+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) return textOf((node as { props: { children?: ReactNode } }).props.children);
  return "";
}

function markdownComponents(tableLabel: string): Components {
  return {
    h2: ({ children }) => <h2 id={slug(textOf(children))}>{children}</h2>,
    h3: ({ children }) => <h3 id={slug(textOf(children))}>{children}</h3>,
    // Wide tables scroll inside their own frame on small screens instead of widening the page.
    table: ({ children }) => (
      <div className="legal-table" role="region" tabIndex={0} aria-label={tableLabel}>
        <table>{children}</table>
      </div>
    ),
  };
}

export function generateStaticParams() {
  return DOCS.map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; doc: string }> }): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!(DOCS as readonly string[]).includes(doc)) return {};
  const t = await getTranslations({ locale, namespace: "legal" });
  return { title: t(`titles.${doc as Doc}`) };
}

export default async function LegalPage({ params }: { params: Promise<{ locale: string; doc: string }> }) {
  const { locale, doc } = await params;
  setRequestLocale(locale);
  if (!(DOCS as readonly string[]).includes(doc)) notFound();
  const [{ content, shownLocale }, t, languageName] = await Promise.all([loadDoc(doc as Doc, locale), getTranslations("legal"), getLanguageNamer(locale)]);
  const fallback = shownLocale !== locale;
  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      {fallback && (
        <p className="mb-6 flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          <Languages aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{t("fallbackNotice", { language: languageName(shownLocale) })}</span>
        </p>
      )}
      <article className="prose-tj" lang={shownLocale} dir={shownLocale === "ar" ? "rtl" : "ltr"}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents(t("tableLabel"))} skipHtml>
          {content}
        </ReactMarkdown>
      </article>
    </div>
  );
}
