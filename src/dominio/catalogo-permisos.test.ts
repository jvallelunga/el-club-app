import { describe, expect, it } from "vitest";
import {
  CATALOGO_PERMISOS,
  MODULOS_PERMISOS,
  codigoPerteneceAlCatalogo,
  codigosPermitidosEnDivisionAnio,
  permisosDelModulo,
  permisoEsSoloClub,
} from "./catalogo-permisos";

describe("catálogo de permisos", () => {
  it("tiene códigos únicos y cada permiso pertenece a un módulo del catálogo", () => {
    const codigos = CATALOGO_PERMISOS.map((p) => p.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);

    const clavesModulo = new Set(MODULOS_PERMISOS.map((m) => m.clave));
    for (const permiso of CATALOGO_PERMISOS) {
      expect(clavesModulo.has(permiso.modulo)).toBe(true);
      expect(permiso.codigo.startsWith(`${permiso.modulo}.`)).toBe(true);
      expect(permiso.nombre.trim().length).toBeGreaterThan(0);
      expect(permiso.descripcion.trim().length).toBeGreaterThan(0);
    }
  });

  it("cubre los módulos y acciones definidos para el club", () => {
    expect(MODULOS_PERMISOS.map((m) => m.clave)).toEqual([
      "club",
      "deportes",
      "personas",
      "divisiones_anio",
      "entrenamientos",
      "lesiones",
      "torneos",
      "roles",
    ]);

    expect(CATALOGO_PERMISOS.map((p) => p.codigo)).toEqual([
      "club.ver",
      "club.editar",
      "deportes.ver",
      "deportes.crear_editar",
      "deportes.archivar",
      "personas.ver",
      "personas.crear_editar",
      "personas.gestionar_membresia",
      "divisiones_anio.ver",
      "divisiones_anio.gestionar_jugadores",
      "divisiones_anio.gestionar_staff",
      "divisiones_anio.gestionar_posiciones_de_juego",
      "entrenamientos.ver",
      "entrenamientos.gestionar_cronograma",
      "entrenamientos.tomar_asistencia",
      "entrenamientos.ver_contenidos",
      "entrenamientos.gestionar_contenidos",
      "entrenamientos.ver_plan",
      "entrenamientos.gestionar_plan",
      "lesiones.ver",
      "lesiones.gestionar",
      "torneos.ver",
      "torneos.gestionar",
      "torneos.elegir_jugadores",
      "roles.ver",
      "roles.asignar_revocar",
      "roles.habilitar_acceso",
    ]);
  });

  it("suma los permisos de lesiones y los deja asignables a roles de división-año", () => {
    expect(permisosDelModulo("lesiones").map((p) => p.codigo)).toEqual([
      "lesiones.ver",
      "lesiones.gestionar",
    ]);
    expect(permisoEsSoloClub("lesiones.ver")).toBe(false);
    expect(permisoEsSoloClub("lesiones.gestionar")).toBe(false);
    expect(codigosPermitidosEnDivisionAnio()).toContain("lesiones.gestionar");
  });

  it("suma los permisos de la base de contenidos y los deja asignables a roles de división-año", () => {
    expect(permisoEsSoloClub("entrenamientos.ver_contenidos")).toBe(false);
    expect(permisoEsSoloClub("entrenamientos.gestionar_contenidos")).toBe(false);
    expect(codigosPermitidosEnDivisionAnio()).toContain("entrenamientos.ver_contenidos");
    expect(codigosPermitidosEnDivisionAnio()).toContain("entrenamientos.gestionar_contenidos");
  });

  it("suma los permisos del plan del día y los deja asignables a roles de división-año", () => {
    expect(permisoEsSoloClub("entrenamientos.ver_plan")).toBe(false);
    expect(permisoEsSoloClub("entrenamientos.gestionar_plan")).toBe(false);
    expect(codigosPermitidosEnDivisionAnio()).toContain("entrenamientos.ver_plan");
    expect(codigosPermitidosEnDivisionAnio()).toContain("entrenamientos.gestionar_plan");
  });

  it("marca como solo-club los permisos que no caben en un rol division_anio", () => {
    expect(permisoEsSoloClub("club.editar")).toBe(true);
    expect(permisoEsSoloClub("roles.asignar_revocar")).toBe(true);
    expect(permisoEsSoloClub("roles.habilitar_acceso")).toBe(true);
    expect(permisoEsSoloClub("entrenamientos.tomar_asistencia")).toBe(false);
    expect(permisoEsSoloClub("divisiones_anio.gestionar_jugadores")).toBe(false);
    expect(permisoEsSoloClub("torneos.ver")).toBe(true);
    expect(permisoEsSoloClub("torneos.gestionar")).toBe(true);
    expect(permisoEsSoloClub("torneos.elegir_jugadores")).toBe(false);
  });

  it("agrupa por módulo y reconoce códigos del catálogo", () => {
    expect(permisosDelModulo("entrenamientos").map((p) => p.codigo)).toEqual([
      "entrenamientos.ver",
      "entrenamientos.gestionar_cronograma",
      "entrenamientos.tomar_asistencia",
      "entrenamientos.ver_contenidos",
      "entrenamientos.gestionar_contenidos",
      "entrenamientos.ver_plan",
      "entrenamientos.gestionar_plan",
    ]);
    expect(codigoPerteneceAlCatalogo("entrenamientos.tomar_asistencia")).toBe(true);
    expect(codigoPerteneceAlCatalogo("entrenamientos.volar")).toBe(false);
  });
});
