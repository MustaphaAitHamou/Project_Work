import { describe, expect, it } from "vitest";
import { neutralJobTitle } from "@/lib/privacy/neutral-title";

describe("neutralJobTitle", () => {
  it("gives the same neutral title for the feminine, masculine and inclusive forms", () => {
    for (const t of ["Développeuse web", "Développeur web", "Développeur·se web", "Développeur(se) web", "développeuse web"]) {
      expect(neutralJobTitle(t), t).toBe("Développement web");
    }
    expect(neutralJobTitle("Développeuse React / TypeScript")).toBe("Développement React / TypeScript");
    expect(neutralJobTitle("Ingénieure DevOps senior")).toBe("Ingénierie DevOps senior");
    expect(neutralJobTitle("Infirmière")).toBe("Soins infirmiers");
    expect(neutralJobTitle("Infirmier de bloc opératoire")).toBe("Soins infirmiers de bloc opératoire");
    expect(neutralJobTitle("Serveuse")).toBe("Service en salle");
    expect(neutralJobTitle("Cheffe de projet")).toBe("Responsable de projet");
    expect(neutralJobTitle("Chef de projet")).toBe("Responsable de projet");
    expect(neutralJobTitle("Cheffe d'équipe")).toBe("Responsable d'équipe");
    expect(neutralJobTitle("Agente d'accueil")).toBe("Accueil");
    expect(neutralJobTitle("Conseillère clientèle")).toBe("Conseil clientèle");
  });

  it("agrees the adjective that followed the job with the domain", () => {
    expect(neutralJobTitle("Directeur commercial")).toBe("Direction commerciale");
    expect(neutralJobTitle("Directrice commerciale")).toBe("Direction commerciale");
    expect(neutralJobTitle("Directeur·rice financier·ère")).toBe("Directeur·rice financier·ère"); // unsure: kept
    expect(neutralJobTitle("Éducatrice spécialisée")).toBe("Éducation spécialisée");
    expect(neutralJobTitle("Directrice technique")).toBe("Direction technique");
  });

  it("other languages", () => {
    expect(neutralJobTitle("Desarrolladora web")).toBe("Desarrollo web");
    expect(neutralJobTitle("Enfermera")).toBe("Enfermería");
    expect(neutralJobTitle("Directora financiera")).toBe("Dirección financiera");
    expect(neutralJobTitle("Waitress")).toBe("Food service");
    expect(neutralJobTitle("Senior Software Engineer")).toBe("Senior Software Engineer");
    expect(neutralJobTitle("مطورة ويب")).toBe("تطوير ويب");
    expect(neutralJobTitle("مهندس برمجيات")).toBe("هندسة برمجيات");
  });

  it("leaves the title alone when it is already neutral or when the change is not safe", () => {
    for (const t of ["Comptable", "Data analyst", "Architecte", "Assistante administrative", "Développeuse confirmée", "Directorat des ventes", "Infirmière diplômée d'État", "مديرية", ""]) {
      expect(neutralJobTitle(t), t).toBe(t);
    }
    expect(neutralJobTitle(null)).toBe("");
  });
});
