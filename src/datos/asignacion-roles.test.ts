import { describe, expect, it } from "vitest";
import {
  MENSAJE_ASIGNAR_ROL_PRIMERO,
  MENSAJE_NO_AUTO_REVOCAR,
  MENSAJE_SOLAPE_MISMO_ROL,
} from "@/dominio/asignacion-roles";
import { MENSAJE_STAFF_SOLO_LECTURA } from "@/dominio/staff-anio";
import {
  asignarRolPersona,
  habilitarAccesoPersona,
  revocarAccesoPersona,
  revocarAsignacionPersona,
  type AlmacenAsignacionRoles,
  type PersonaAcceso,
  type RolCatalogo,
} from "./asignacion-roles";
import type { PeriodoAsignacion } from "@/dominio/asignacion-roles";

const clubId = "club-1";
const ana = "persona-ana";
const actor = "user-admin";

function almacenVacio() {
  const roles: RolCatalogo[] = [
    {
      id: "rol-coord",
      nombre: "Secretaría",
      alcance: "club",
      clave: "secretaria",
      fijo: false,
    },
    {
      id: "rol-manager",
      nombre: "Manager",
      alcance: "division_anio",
      clave: "manager",
      fijo: false,
    },
    {
      id: "rol-rugby",
      nombre: "Coordinador de rugby",
      alcance: "deporte_club",
      clave: null,
      fijo: false,
    },
    {
      id: "rol-infantil",
      nombre: "Coordinador infantil",
      alcance: "actividad",
      clave: null,
      fijo: false,
    },
    {
      id: "rol-fijo",
      nombre: "Super Admin",
      alcance: "club",
      clave: "super_admin",
      fijo: true,
    },
  ];
  const periodos: PeriodoAsignacion[] = [];
  const personas = new Map<string, PersonaAcceso>([
    [ana, { id: ana, clubId, email: "ana@ejemplo.com", usuarioId: null }],
  ]);
  const usuarios = [{ id: "user-ana", email: "ana@ejemplo.com" }];
  const staff: { divisionAnioId: string; puesto: string; personaId: string }[] = [];
  const anios = new Map<string, number>([["da-2026", 2026], ["da-2020", 2020]]);
  let n = 0;

  const almacen: AlmacenAsignacionRoles = {
    async listarDePersona() {
      return [...periodos];
    },
    async buscarRol(rolId) {
      return roles.find((r) => r.id === rolId) ?? null;
    },
    async insertar(datos) {
      const id = `asig-${++n}`;
      periodos.push({
        id,
        rolId: datos.rolId,
        divisionAnioId: datos.divisionAnioId,
        deporteId: datos.deporteId,
        actividadId: datos.actividadId,
        alta: datos.alta,
        baja: null,
      });
      return { id };
    },
    async revocar(asignacionId, baja) {
      const p = periodos.find((x) => x.id === asignacionId);
      if (!p) return false;
      p.baja = baja;
      return true;
    },
    async persona(_club, personaId) {
      return personas.get(personaId) ?? null;
    },
    async emailsVinculados(_club, excluir) {
      return [...personas.values()]
        .filter((p) => p.id !== excluir && p.usuarioId && p.email)
        .map((p) => p.email as string);
    },
    async setUsuario(personaId, usuarioId) {
      const p = personas.get(personaId);
      if (p) p.usuarioId = usuarioId;
    },
    async buscarUsuarioPorEmail(email) {
      return usuarios.find((u) => u.email === email) ?? null;
    },
    async anioDeDivisionAnio(id) {
      return anios.get(id) ?? null;
    },
    async insertarStaff(datos) {
      staff.push({
        divisionAnioId: datos.divisionAnioId,
        puesto: datos.puesto,
        personaId: datos.personaId,
      });
    },
    async borrarStaff(datos) {
      const i = staff.findIndex(
        (s) =>
          s.divisionAnioId === datos.divisionAnioId &&
          s.puesto === datos.puesto &&
          s.personaId === datos.personaId,
      );
      if (i >= 0) staff.splice(i, 1);
    },
  };

  return { almacen, periodos, personas, staff };
}

describe("asignarRolPersona", () => {
  it("asigna un rol de club y queda en el historial", async () => {
    const { almacen, periodos } = almacenVacio();
    const r = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "",
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(r.ok).toBe(true);
    expect(periodos).toHaveLength(1);
    expect(periodos[0]?.rolId).toBe("rol-coord");
    expect(periodos[0]?.baja).toBeNull();
  });

  it("no solapa el mismo rol y sí permite reasignar tras revocar", async () => {
    const { almacen } = almacenVacio();
    await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "2026-01-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    const repetida = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "2026-06-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(repetida).toEqual({ ok: false, error: MENSAJE_SOLAPE_MISMO_ROL });

    await revocarAsignacionPersona(
      {
        clubId,
        personaId: ana,
        asignacionId: "asig-1",
        baja: "2026-05-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    const nueva = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "2026-06-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(nueva.ok).toBe(true);
  });

  it("sincroniza staff de división-año con el rol seed Manager", async () => {
    const { almacen, staff } = almacenVacio();
    const r = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-manager",
        divisionAnioId: "da-2026",
        alta: "2026-03-01",
        anioEnCurso: 2026,
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(r.ok).toBe(true);
    expect(staff).toEqual([
      { divisionAnioId: "da-2026", puesto: "manager", personaId: ana },
    ]);
  });

  it("deja en solo lectura un año pasado", async () => {
    const { almacen } = almacenVacio();
    const r = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-manager",
        divisionAnioId: "da-2020",
        alta: "2020-03-01",
        anioEnCurso: 2026,
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(r).toEqual({ ok: false, error: MENSAJE_STAFF_SOLO_LECTURA });
  });

  it("asigna un rol de deporte del club y uno de actividad", async () => {
    const { almacen, periodos } = almacenVacio();
    const rugby = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-rugby",
        divisionAnioId: null,
        deporteId: "rugby",
        alta: "2026-03-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    const infantil = await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-infantil",
        divisionAnioId: null,
        actividadId: "act-infantil",
        alta: "2026-03-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(rugby.ok).toBe(true);
    expect(infantil.ok).toBe(true);
    expect(periodos).toEqual([
      expect.objectContaining({
        rolId: "rol-rugby",
        deporteId: "rugby",
        actividadId: null,
        divisionAnioId: null,
      }),
      expect.objectContaining({
        rolId: "rol-infantil",
        actividadId: "act-infantil",
        deporteId: null,
        divisionAnioId: null,
      }),
    ]);
  });
});

describe("acceso por email", () => {
  it("no habilita sin rol activo", async () => {
    const { almacen } = almacenVacio();
    const r = await habilitarAccesoPersona(
      { clubId, personaId: ana, email: "ana@ejemplo.com", actorUsuarioId: actor },
      almacen,
    );
    expect(r).toEqual({ ok: false, error: MENSAJE_ASIGNAR_ROL_PRIMERO });
  });

  it("vincula la cuenta cuando hay rol activo y revocar corta el vínculo", async () => {
    const { almacen, personas } = almacenVacio();
    await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "2026-01-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    const ok = await habilitarAccesoPersona(
      { clubId, personaId: ana, email: "ana@ejemplo.com", actorUsuarioId: actor },
      almacen,
    );
    expect(ok.ok).toBe(true);
    expect(personas.get(ana)?.usuarioId).toBe("user-ana");

    const corte = await revocarAccesoPersona(
      { clubId, personaId: ana, actorUsuarioId: actor },
      almacen,
    );
    expect(corte.ok).toBe(true);
    expect(personas.get(ana)?.usuarioId).toBeNull();
  });

  it("si el email aún no tiene cuenta, deja el vínculo para el primer ingreso", async () => {
    const { almacen, personas } = almacenVacio();
    personas.set(ana, {
      id: ana,
      clubId,
      email: null,
      usuarioId: null,
    });
    await asignarRolPersona(
      {
        clubId,
        personaId: ana,
        rolId: "rol-coord",
        divisionAnioId: null,
        alta: "2026-01-01",
        actorUsuarioId: actor,
      },
      almacen,
    );
    // Email nuevo: buscarUsuarioPorEmail no encuentra cuenta.
    const original = almacen.buscarUsuarioPorEmail;
    almacen.buscarUsuarioPorEmail = async () => null;

    const ok = await habilitarAccesoPersona(
      {
        clubId,
        personaId: ana,
        email: "nueva@ejemplo.com",
        actorUsuarioId: actor,
      },
      almacen,
    );
    expect(ok).toEqual({ ok: true, email: "nueva@ejemplo.com" });
    expect(personas.get(ana)?.usuarioId).toBeNull();

    almacen.buscarUsuarioPorEmail = original;
  });

  it("no deja revocarse a sí mismo", async () => {
    const { almacen, personas } = almacenVacio();
    personas.get(ana)!.usuarioId = actor;
    const r = await revocarAccesoPersona(
      { clubId, personaId: ana, actorUsuarioId: actor },
      almacen,
    );
    expect(r).toEqual({ ok: false, error: MENSAJE_NO_AUTO_REVOCAR });
  });
});
