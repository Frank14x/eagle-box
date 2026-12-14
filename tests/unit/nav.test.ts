import { describe, expect, it } from "vitest";
import { NAV_ITEMS, navForRole } from "@/lib/nav";
import { isIosDevice, isStandaloneMode, shouldOfferPwaInstall } from "@/lib/pwa";

const hrefs = (role: Parameters<typeof navForRole>[0]) => navForRole(role).map((item) => item.href);

describe("navegación por rol", () => {
  it("el atleta no ve administración ni usuarios", () => {
    expect(hrefs("atleta")).toContain("/membresias");
    expect(hrefs("atleta")).not.toContain("/usuarios");
  });

  it("el coach no ve membresías ni pagos", () => {
    expect(hrefs("coach")).toContain("/usuarios");
    expect(hrefs("coach")).not.toContain("/membresias");
  });

  it("el admin ve todos los módulos", () => {
    expect(hrefs("admin")).toEqual(NAV_ITEMS.map((item) => item.href));
  });

  it("ningún módulo muestra etiquetas de fase de construcción", () => {
    for (const item of NAV_ITEMS) {
      expect(Object.keys(item)).not.toContain("phase");
    }
  });
});

describe("instalación PWA", () => {
  it("no ofrece instalar si ya corre como aplicación", () => {
    expect(isStandaloneMode(true, false)).toBe(true);
    expect(isStandaloneMode(false, true)).toBe(true);
    expect(shouldOfferPwaInstall("/dashboard", true)).toBe(false);
  });

  it("solo ofrece el aviso dentro de páginas privadas de la app", () => {
    expect(shouldOfferPwaInstall("/dashboard", false)).toBe(true);
    expect(shouldOfferPwaInstall("/membresias", false)).toBe(true);
    expect(shouldOfferPwaInstall("/login", false)).toBe(false);
    expect(shouldOfferPwaInstall("/registro", false)).toBe(false);
    expect(shouldOfferPwaInstall("/pending", false)).toBe(false);
  });

  it("detecta iOS para mostrar las instrucciones de Safari", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
  });
});
