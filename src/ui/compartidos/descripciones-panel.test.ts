import { describe, expect, it } from "vitest";
import {
  DESCRIPCION_ADMINS,
  DESCRIPCION_CLUBES,
  DESCRIPCION_DEPORTES_CATALOGO,
  DESCRIPCION_INICIO_CLUB,
  DESCRIPCION_INICIO_SUPER_ADMIN,
  DESCRIPCION_ROLES_CLUB,
  DESCRIPCION_ROLES_SUPER_ADMIN,
  DESCRIPCION_TORNEOS_CLUB,
  DESCRIPCION_TORNEOS_SUPER_ADMIN,
} from "./descripciones-panel";

describe("descripciones aprobadas del panel", () => {
  it("usa el texto de cada sección", () => {
    expect(DESCRIPCION_INICIO_SUPER_ADMIN).toBe(
      "Este es el inicio del Panel del Super Admin. Desde acá se administran los clubes, el catálogo de deportes, los torneos y los roles y permisos.",
    );
    expect(DESCRIPCION_CLUBES).toBe(
      "Los clubes que usan la app y los clubes no afiliados. Los no afiliados que propone un club quedan marcados hasta que el Super Admin los revisa.",
    );
    expect(DESCRIPCION_DEPORTES_CATALOGO).toBe(
      "El catálogo que ven todos los clubes. El Super Admin habilita los deportes de cada club.",
    );
    expect(DESCRIPCION_TORNEOS_SUPER_ADMIN).toBe(
      "Los torneos que organiza el Super Admin. Desde acá se crean, se invitan clubes y se suman clubes no afiliados.",
    );
    expect(DESCRIPCION_ROLES_SUPER_ADMIN).toBe(
      "El Super Admin es el único rol fijo. Los roles de cada club se arman adentro del club: entrá al club y abrí Club, pestaña Accesos.",
    );
    expect(DESCRIPCION_INICIO_CLUB).toBe(
      "El inicio del club, con un resumen y las próximas sesiones.",
    );
    expect(DESCRIPCION_TORNEOS_CLUB).toBe(
      "Los torneos que organiza el club y aquellos a los que fue invitado.",
    );
    expect(DESCRIPCION_ADMINS).toBe(
      "Las personas que administran el club y las invitaciones pendientes.",
    );
    expect(DESCRIPCION_ROLES_CLUB).toBe(
      "Los roles del club, con su nivel y sus permisos. Los crean y los cambian el Admin del club y el Super Admin.",
    );
  });
});
