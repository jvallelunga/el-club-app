import { describe, expect, it } from "vitest";
import { todosLosCodigosDePermiso } from "./catalogo-permisos";
import {
  CLAVE_SUPER_ADMIN,
  NOMBRE_SUPER_ADMIN,
  ROLES_SEED,
  errorAlEliminarRol,
  errorAlModificarRolFijo,
  permisosEfectivosDelRol,
  rolesSeedParaClub,
  validarRol,
  type RolInput,
} from "./roles";

function input(parcial: Partial<RolInput> = {}): RolInput {
  return {
    nombre: "Coordinador de inferiores",
    descripcion: "Visión global de las inferiores",
    alcance: "club",
    permisos: ["personas.ver", "deportes.ver"],
    ...parcial,
  };
}

describe("validarRol", () => {
  it("exige nombre, al menos un permiso y códigos del catálogo", () => {
    expect(validarRol(input({ nombre: "  " })).nombre).toMatch(/nombre/i);
    expect(validarRol(input({ permisos: [] })).permisos).toMatch(/permiso/i);
    expect(validarRol(input({ permisos: ["club.ver", "no.existe"] })).permisos).toMatch(
      /catálogo|no existen/i,
    );
    expect(validarRol(input())).toEqual({});
  });

  it("rechaza permisos solo-club en un rol de alcance division_anio", () => {
    const errores = validarRol(
      input({
        alcance: "division_anio",
        permisos: ["entrenamientos.tomar_asistencia", "club.editar", "roles.asignar_revocar"],
      }),
    );
    expect(errores.permisos).toMatch(/alcance|división-año|club/i);
  });

  it("acepta permisos de división-año en alcance division_anio", () => {
    expect(
      validarRol(
        input({
          alcance: "division_anio",
          permisos: [
            "divisiones_anio.ver",
            "divisiones_anio.gestionar_jugadores",
            "entrenamientos.tomar_asistencia",
          ],
        }),
      ),
    ).toEqual({});
  });

  it("acepta los cuatro niveles: club, deporte del club, actividad y división-año", () => {
    expect(validarRol(input({ alcance: "club" }))).toEqual({});
    expect(validarRol(input({ alcance: "deporte_club" }))).toEqual({});
    expect(validarRol(input({ alcance: "actividad" }))).toEqual({});
    expect(
      validarRol(
        input({
          alcance: "division_anio",
          permisos: ["divisiones_anio.ver"],
        }),
      ),
    ).toEqual({});
  });

  it("acepta permisos solo-club en roles de club, deporte del club y actividad", () => {
    const permisos = ["club.editar", "roles.asignar_revocar", "personas.ver"];
    expect(validarRol(input({ alcance: "club", permisos }))).toEqual({});
    expect(validarRol(input({ alcance: "deporte_club", permisos }))).toEqual({});
    expect(validarRol(input({ alcance: "actividad", permisos }))).toEqual({});
  });

  it("sigue rechazando permisos solo-club en un rol de división-año", () => {
    const errores = validarRol(
      input({
        alcance: "division_anio",
        permisos: ["divisiones_anio.ver", "club.editar"],
      }),
    );
    expect(errores.permisos).toMatch(/división-año|club/i);
  });

  it("rechaza un nivel que no es club, deporte del club, actividad ni división-año", () => {
    expect(
      validarRol(input({ alcance: "torneo" as RolInput["alcance"] })).alcance,
    ).toMatch(/nivel|alcance/i);
  });

  it("avisa nombre repetido cuando ya existe otro rol", () => {
    expect(
      validarRol(input({ nombre: "Admin de Club" }), {
        nombresExistentes: ["Admin de Club", "Secretaría"],
      }).nombre,
    ).toMatch(/ya hay|existe/i);
  });
});

describe("Super Admin fijo", () => {
  it("no se edita ni se elimina", () => {
    expect(errorAlModificarRolFijo({ fijo: true, nombre: NOMBRE_SUPER_ADMIN })).toMatch(
      /Super Admin|fijo/i,
    );
    expect(errorAlModificarRolFijo({ fijo: false, nombre: "Admin de Club" })).toBeNull();
  });

  it("siempre expone todos los permisos del catálogo", () => {
    expect(
      permisosEfectivosDelRol({
        fijo: true,
        clave: CLAVE_SUPER_ADMIN,
        permisos: [],
      }),
    ).toEqual(todosLosCodigosDePermiso());
    expect(
      permisosEfectivosDelRol({
        fijo: false,
        clave: null,
        permisos: ["club.ver"],
      }),
    ).toEqual(["club.ver"]);
  });
});

describe("roles seed de cada club", () => {
  it("deja Admin de Club, Secretaría, Entrenador, DT, Manager y PF", () => {
    expect(ROLES_SEED.map((rol) => rol.nombre)).toEqual([
      "Admin de Club",
      "Secretaría",
      "Entrenador",
      "DT",
      "Manager",
      "PF",
    ]);
    const delClub = rolesSeedParaClub("club-norte");
    expect(delClub).toHaveLength(6);
    expect(delClub.every((rol) => rol.clubId === "club-norte")).toBe(true);
    expect(delClub.every((rol) => rol.fijo === false)).toBe(true);
    expect(new Set(delClub.map((rol) => rol.clave))).toEqual(
      new Set(["admin_club", "secretaria", "entrenador", "dt", "manager", "pf"]),
    );
  });

  it("Admin de Club no es fijo: se puede editar y borrar", () => {
    expect(errorAlModificarRolFijo({ fijo: false, nombre: "Admin de Club" })).toBeNull();
    expect(
      errorAlEliminarRol({ fijo: false, asignacionesActivas: [] }),
    ).toBeNull();
  });
});

describe("errorAlEliminarRol", () => {
  it("bloquea el borrado si hay asignaciones activas", () => {
    expect(
      errorAlEliminarRol({
        fijo: false,
        asignacionesActivas: [
          { personaNombre: "Gómez, Ana", detalle: "Club Atlético Ejemplo" },
          { personaNombre: "Ruiz, Pedro", detalle: "Rugby M18 · 2026" },
        ],
      }),
    ).toMatch(/2 asignaciones|asignaciones activas/i);

    expect(
      errorAlEliminarRol({ fijo: false, asignacionesActivas: [] }),
    ).toBeNull();
  });

  it("prioriza el bloqueo del rol fijo", () => {
    expect(
      errorAlEliminarRol({
        fijo: true,
        asignacionesActivas: [],
      }),
    ).toMatch(/Super Admin|fijo/i);
  });
});
