"use client";
import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const LABELS: Record<string, string> = { fr: "Français", en: "English", es: "Español", ar: "العربية", kab: "Tamaziɣt", "kab-tfng": "ⵜⴰⵎⴰⵣⵉⵖⵜ" };
/** Code shown on the button (« ⵣ », the yaz, for Tamazight in Tifinagh). */
const SHORT: Record<string, string> = { "kab-tfng": "ⵣ" };

export function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* The accessible name contains the visible text (WCAG 2.5.3 Label in Name). */}
        <Button variant="ghost" size="sm" className="gap-1.5">
          <Languages aria-hidden />
          <span className="sr-only">{t("changeLanguage")}, </span>
          <span className="uppercase">{SHORT[locale] ?? locale}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {routing.locales.map((l) => (
          <DropdownMenuItem
            key={l}
            lang={l}
            aria-current={l === locale ? "true" : undefined}
            onSelect={() => {
              const qs = searchParams.toString();
              router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: l });
            }}
            className={l === locale ? "font-semibold" : undefined}
          >
            {LABELS[l]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
