"use client";
import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { LANGUAGE_LABELS, LANGUAGE_SHORT } from "@/i18n/languages";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";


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
          {/* Full public name on large screens, short form otherwise (never a technical code). */}
          <span className="lg:hidden">{LANGUAGE_SHORT[locale as AppLocale]}</span>
          <span className="hidden lg:inline">{LANGUAGE_LABELS[locale as AppLocale]}</span>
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
            {LANGUAGE_LABELS[l]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
