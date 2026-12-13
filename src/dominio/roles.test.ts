import { describe, expect, it } from "vitest";
import { todosLosCodigosDePermiso } from "./catalogo-permisos";
import {
  CLAVE_SUPER_ADMIN,
  NOMBRE_SUPER_ADMIN,
  errorAlEliminarRol,
  errorAlModificarRolFijo,
  permisosEfectivosDelRol,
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
