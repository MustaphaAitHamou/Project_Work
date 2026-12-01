import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { MASKED_MENTION, structureCv, type CvBlock, type CvEntryGroup, type CvSectionKind } from "@/lib/privacy/cv-structure";
import { cn } from "@/lib/utils";

/**
 * CV anonymisé tel que le recruteur le lit : rubriques reconnues dans le texte validé par le
 * candidat, dans un ordre habituel, sans rien inventer ni réécrire (voir cv-structure.ts). Le
 * même composant sert à l'aperçu du candidat : il voit exactement ce que verra le recruteur.
 */
export function AnonymizedCvView({ text, className }: { text: string; className?: string }) {
  const t = useTranslations("anonymity.cvView");
  const cv = structureCv(text);
  return (
    <div className={cn("space-y-6 text-sm leading-relaxed", className)}>
      {cv.header.length > 0 && (
        <div className="space-y-1 border-b pb-4">
          <Entries groups={cv.header} emphasizeFirst={!cv.plain} />
        </div>
      )}
      {cv.sections.map((section) => (
        <section key={section.kind} aria-labelledby={`cv-${section.kind}`} className="space-y-3">
          <h3 id={`cv-${section.kind}`} className="border-b border-primary/20 pb-1 text-xs font-semibold tracking-wider text-primary uppercase">
            {t(`sections.${section.kind}`)}
          </h3>
          {section.parts.map((part, i) => (
            <div key={i} className="space-y-2">
              {section.parts.length > 1 && <h4 className="font-semibold text-foreground/90">{withMasks(part.heading)}</h4>}
              <Entries groups={part.entries} kind={section.kind} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function Entries({ groups, kind, emphasizeFirst }: { groups: CvEntryGroup[]; kind?: CvSectionKind; emphasizeFirst?: boolean }) {
  return (
    <div className="space-y-3">
      {groups.map((g, i) => (
        <div key={i} className="space-y-1.5">
          {g.title && <p className="font-semibold text-foreground">{withMasks(g.title)}</p>}
          {g.blocks.map((b, j) => (
            <Block key={j} block={b} chips={kind === "skills"} strong={emphasizeFirst && i === 0 && j === 0} />
          ))}
        </div>
      ))}
    </div>
  );
}

const SHORT = 40;

function Block({ block, chips, strong }: { block: CvBlock; chips?: boolean; strong?: boolean }) {
  const items = block.type === "list" ? block.items : block.lines;
  // Compétences courtes, une par ligne : présentées en étiquettes.
  if (chips && items.length > 1 && items.every((x) => x.length <= SHORT && !/[.;]$/.test(x))) {
    return (
      <ul className="flex flex-wrap gap-1.5">
        {items.map((x, i) => (
          <li key={i} className="rounded-md border bg-muted/40 px-2 py-0.5 text-xs">
            {withMasks(x)}
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "list") {
    return (
      <ul className="list-disc space-y-0.5 ps-5 marker:text-primary/60">
        {block.items.map((x, i) => (
          <li key={i}>{withMasks(x)}</li>
        ))}
      </ul>
    );
  }
  return (
    <p className={cn("break-words", strong && "text-base font-medium text-foreground")}>
      {block.lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {withMasks(line)}
        </Fragment>
      ))}
    </p>
  );
}

/** « [nom masqué] » et les autres mentions masquées, en étiquette discrète. */
function withMasks(line: string) {
  return line.split(MASKED_MENTION).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="mx-0.5 inline-block rounded bg-muted px-1.5 text-xs whitespace-nowrap text-muted-foreground">
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
