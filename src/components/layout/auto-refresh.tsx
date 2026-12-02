"use client";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Rafraîchissement léger des données d'une page (compteurs, listes de candidatures) : relit les
 * données du serveur à intervalle régulier tant que l'onglet est visible, et dès qu'il le
 * redevient. Pas de rechargement complet : l'état des formulaires et des fenêtres ouvertes est
 * conservé. Rien n'est fait en arrière-plan ni hors connexion.
 */
export function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const visible = () => document.visibilityState === "visible" && navigator.onLine !== false;
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    };
    const start = () => {
      stop();
      timer = setInterval(() => visible() && router.refresh(), seconds * 1000);
    };
    const onVisibility = () => {
      if (visible()) {
        router.refresh();
        start();
      } else stop();
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router, seconds]);
  return null;
}
