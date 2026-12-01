"use client";
import { useActionState, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Eye, Loader2, OctagonX, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { initialActionState, type ActionState } from "@/lib/action-state";
import type { IdentitySuspect } from "@/lib/privacy/identity-detect";
import type { DirectIdentifier } from "@/lib/privacy/redact";
import { ActionForm } from "@/components/forms/action-form";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { AnonymizedCvView } from "@/components/privacy/anonymized-cv-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { regenerateAnonymizedCvAction, saveAnonymizedCvAction, type AnonymizedSaveData } from "@/app/[locale]/candidate/actions";
import type { AnonymizedStatus } from "./resume-manager";

export interface AnonymizedCvFormProps {
  versionId: string;
  initialText: string;
  status: AnonymizedStatus;
  /** Contrôles du serveur sur le texte enregistré (recalculés à chaque validation). */
  initialSuspects: IdentitySuspect[];
  initialFingerprint: string;
  initialDirect: DirectIdentifier[];
}

/**
 * Relecture de la version anonyme : le texte à gauche, à droite l'aperçu exact de ce que lira le
 * recruteur. Ce qui ressemble encore à un nom doit être corrigé ou confirmé explicitement ;
 * un identifiant direct (coordonnées, « Nom : … ») empêche la validation.
 */
export function AnonymizedCvForm({ versionId, initialText, status, initialSuspects, initialFingerprint, initialDirect }: AnonymizedCvFormProps) {
  const t = useTranslations("anonymity");
  const locale = useLocale();
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [suspects, setSuspects] = useState(initialSuspects);
  const [fingerprint, setFingerprint] = useState(initialFingerprint);
  const [direct, setDirect] = useState(initialDirect);
  const [confirmed, setConfirmed] = useState(false);
  const [regenerating, startRegenerate] = useTransition();
  const [state, action] = useActionState(async (prev: ActionState<AnonymizedSaveData>, formData: FormData) => {
    const result = await saveAnonymizedCvAction(prev, formData);
    // Ce qui a réellement été enregistré (les données personnelles retrouvées sont masquées dans le champ aussi).
    if (result.data) {
      setText(result.data.text);
      setSuspects(result.data.suspects);
      setFingerprint(result.data.fingerprint);
      setDirect(result.data.direct);
      setConfirmed(false);
    }
    return result;
  }, initialActionState as ActionState<AnonymizedSaveData>);
  return (
    <div className="space-y-5">
      {status === "unavailable" && <p className="text-sm">{t("cv.unreadable")}</p>}
      {direct.length > 0 && (
        <Alert variant="destructive">
          <OctagonX aria-hidden />
          <AlertTitle>{t("cv.directTitle")}</AlertTitle>
          <AlertDescription>
            <p>{t("cv.directText")}</p>
            <ul className="mt-1 list-disc ps-5">
              {direct.map((d) => (
                <li key={d}>{t(`cv.direct.${d}`)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {suspects.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle aria-hidden />
          <AlertTitle>{t("cv.suspectsTitle", { count: suspects.length })}</AlertTitle>
          <AlertDescription>
            <p>{t("cv.suspectsText")}</p>
            <ul className="mt-2 space-y-1">
              {suspects.map((s, i) => (
                <li key={i}>
                  <span className="font-medium">{t("cv.suspectLine", { line: s.line })}</span> « <span dir="auto">{s.excerpt}</span> » —{" "}
                  {t(`cv.suspectKind.${s.kind}`)}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <ActionForm action={action} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="versionId" value={versionId} />
        <FormMessage state={state} />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="anonymized-text" className="text-sm font-medium">
              {t("cv.textLabel")}
            </label>
            <Textarea
              id="anonymized-text"
              name="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={30000}
              rows={24}
              aria-describedby="anonymized-text-hint"
              className="font-mono text-[13px] leading-relaxed"
              dir="auto"
            />
            <p id="anonymized-text-hint" className="text-xs text-muted-foreground">
              {t("cv.textHint")}
            </p>
          </div>
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <Eye className="size-4 text-primary" aria-hidden />
              {t("cv.previewTitle")}
            </h2>
            <div
              tabIndex={0}
              role="region"
              aria-label={t("cv.previewTitle")}
              className="max-h-[42rem] overflow-y-auto rounded-lg border bg-card p-4 shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
              dir="auto"
            >
              {text.trim() ? <AnonymizedCvView text={text} /> : <p className="text-sm text-muted-foreground">{t("cv.previewEmpty")}</p>}
            </div>
            <p className="text-xs text-muted-foreground">{t("cv.previewHint")}</p>
          </div>
        </div>
        {suspects.length > 0 && (
          <label className="flex items-start gap-3 rounded-md border border-warning/40 bg-warning/5 p-3 text-sm">
            <Checkbox name="confirm" value={fingerprint} checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
            <span>{t("cv.confirmLabel", { count: suspects.length })}</span>
          </label>
        )}
        <div className="flex flex-wrap gap-3">
          <SubmitButton pendingLabel={t("cv.checking")}>
            <CheckCircle2 aria-hidden />
            {t("cv.approve")}
          </SubmitButton>
          <Button
            type="button"
            variant="outline"
            disabled={regenerating}
            onClick={() =>
              startRegenerate(async () => {
                const r = await regenerateAnonymizedCvAction(locale, versionId);
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
                if (r.data) {
                  setText(r.data.text);
                  setSuspects(r.data.suspects);
                  setFingerprint(r.data.fingerprint);
                  setDirect(r.data.direct);
                  setConfirmed(false);
                }
                router.refresh();
              })
            }
          >
            {regenerating ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
            {t("cv.regenerate")}
          </Button>
        </div>
      </ActionForm>
    </div>
  );
}
