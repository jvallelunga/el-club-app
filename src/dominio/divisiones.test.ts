import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  divisionParaGuardar,
  jugadoresPorDivisiones,
  LARGO_MAXIMO_NOMBRE_DIVISION,
  MENSAJE_NOMBRE_DIVISION_REPETIDO,
  moverDivision,
  ordenarDivisiones,
  siguienteOrden,
  textoAvisoSinDivision,
  textoCantidadDivisiones,
  validarDivision,
  type Division,
} from "./divisiones";
import type { SocioParaJugar } from "./jugadores";

const condicionEdad: Condicion = {
  conector: "Y",
  items: [{ campo: "edad", hasta: 6 }],
};

const hasta6: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 6 }] };
const desde16: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 16 }] };
const masculino: Condicion = { conector: "Y", items: [{ campo: "sexo", valor: "M" }] };

const anio = 2026;

function division(parcial: Partial<Division> & Pick<Division, "id" | "nombre" | "orden">): Division {
  return {
    clubId: "club-1",
    deporteId: "dep-1",
    actividadId: "act-1",
    condicion: CONDICION_VACIA,
    ...parcial,
  };
}

function socio(
  parcial: Partial<SocioParaJugar> & Pick<SocioParaJugar, "id">,
): SocioParaJugar {
  return {
    nombre: "Juan",
    apellido: "Pérez",
    sexo: "M",
    nacimiento: "2000-05-10",
    ...parcial,
  };
}

describe("validarDivision", () => {
  const valido = { nombre: "Los Charitos", condicion: CONDICION_VACIA };

  it("acepta nombre y condición vacía", () => {
    expect(validarDivision(valido)).toEqual({});
  });

  it("acepta una condición con chequeos", () => {
    expect(validarDivision({ ...valido, condicion: condicionEdad })).toEqual({});
  });

  it("pide el nombre", () => {
    expect(validarDivision({ ...valido, nombre: "   " }).nombre).toBeTruthy();
  });

  it(`limita el nombre a ${LARGO_MAXIMO_NOMBRE_DIVISION} caracteres`, () => {
    expect(
      validarDivision({ ...valido, nombre: "a".repeat(LARGO_MAXIMO_NOMBRE_DIVISION) }),
    ).toEqual({});
    expect(
      validarDivision({ ...valido, nombre: "a".repeat(LARGO_MAXIMO_NOMBRE_DIVISION + 1) }).nombre,
    ).toBeTruthy();
  });

  it("rechaza una condición inválida", () => {
    expect(validarDivision({ ...valido, condicion: { conector: "Y", items: "x" } }).condicion).toBeTruthy();
  });

  it("detecta nombre repetido en el mismo deporte del club (sin importar mayúsculas)", () => {
    const errores = validarDivision(valido, {
      nombresExistentes: ["los charitos", "M18"],
    });
    expect(errores.nombre).toBe(MENSAJE_NOMBRE_DIVISION_REPETIDO);
  });

  it("al editar, permite el mismo nombre de la división", () => {
    expect(
      validarDivision(valido, {
        nombresExistentes: ["Los Charitos", "M18"],
        nombreActual: "Los Charitos",
      }),
    ).toEqual({});
  });
});

describe("divisionParaGuardar", () => {
  it("recorta el nombre y tipa la condición vacía", () => {
    expect(
      divisionParaGuardar({ nombre: "  Los Charitos  ", condicion: CONDICION_VACIA }),
    ).toEqual({ nombre: "Los Charitos", condicion: CONDICION_VACIA });
  });
});

describe("ordenar y reordenar", () => {
  const lista = [
    division({ id: "a", nombre: "A", orden: 2 }),
    division({ id: "b", nombre: "B", orden: 1 }),
    division({ id: "c", nombre: "C", orden: 3 }),
  ];

  it("ordena por orden ascendente", () => {
    expect(ordenarDivisiones(lista).map((d) => d.id)).toEqual(["b", "a", "c"]);
  });

  it("sube y baja una división un lugar", () => {
    const ordenada = ordenarDivisiones(lista);
    expect(moverDivision(ordenada, "a", -1).map((d) => d.id)).toEqual(["a", "b", "c"]);
    expect(moverDivision(ordenada, "a", 1).map((d) => d.id)).toEqual(["b", "c", "a"]);
  });

  it("no mueve si ya está en el extremo", () => {
    const ordenada = ordenarDivisiones(lista);
    expect(moverDivision(ordenada, "b", -1)).toEqual(ordenada);
    expect(moverDivision(ordenada, "c", 1)).toEqual(ordenada);
  });

  it("renumera el orden 1..n después de mover", () => {
    const movida = moverDivision(ordenarDivisiones(lista), "c", -1);
    expect(movida.map((d) => d.orden)).toEqual([1, 2, 3]);
    expect(movida.map((d) => d.id)).toEqual(["b", "c", "a"]);
  });

  it("siguiente orden es el máximo + 1, o 1 si no hay ninguna", () => {
    expect(siguienteOrden([])).toBe(1);
    expect(siguienteOrden(lista)).toBe(4);
  });
});

describe("textoCantidadDivisiones", () => {
  it("singular y plural", () => {
    expect(textoCantidadDivisiones(0)).toBe("0 divisiones");
    expect(textoCantidadDivisiones(1)).toBe("1 división");
    expect(textoCantidadDivisiones(3)).toBe("3 divisiones");
  });
});

describe("jugadoresPorDivisiones", () => {
  const charitos = division({
    id: "d1",
    nombre: "Los Charitos",
    orden: 1,
    condicion: hasta6,
  });
  const m18 = division({
    id: "d2",
    nombre: "M18",
    orden: 2,
    condicion: desde16,
  });
  const todos = division({
    id: "d3",
    nombre: "Todos",
    orden: 3,
    condicion: CONDICION_VACIA,
  });

  // En 2026: nacido 2020 → 6 años; 2010 → 16; 2008 → 18; 2015 → 11.
  const nene = socio({ id: "s1", nombre: "Tomi", apellido: "Álvarez", nacimiento: "2020-03-01" });
  const juvenil = socio({
    id: "s2",
    nombre: "Leo",
    apellido: "Benítez",
    sexo: "M",
    nacimiento: "2010-06-15",
  });
  const mayor = socio({ id: "s3", nombre: "Ana", apellido: "Cruz", sexo: "F", nacimiento: "2008-01-01" });
  const medio = socio({
    id: "s4",
    nombre: "Sol",
    apellido: "Díaz",
    sexo: "F",
    nacimiento: "2015-08-20",
  });

  it("lista en cada división a los jugadores del deporte que cumplen su condición", () => {
    const resultado = jugadoresPorDivisiones([charitos, m18], [nene, juvenil, mayor], anio);
    expect(resultado.porDivision.map((fila) => fila.division.id)).toEqual(["d1", "d2"]);
    expect(resultado.porDivision[0]!.jugadores.map((j) => j.personaId)).toEqual(["s1"]);
    expect(resultado.porDivision[1]!.jugadores.map((j) => j.personaId)).toEqual(["s2", "s3"]);
  });

  it("un jugador que cumple varias divisiones aparece en todas", () => {
    const varones = division({
      id: "d4",
      nombre: "Varones",
      orden: 3,
      condicion: masculino,
    });
    // Leo (s2): M18 y Varones. Ana (s3): solo M18. Nadie sin división.
    const resultado = jugadoresPorDivisiones([m18, varones], [juvenil, mayor], anio);
    expect(resultado.porDivision.map((fila) => fila.division.id)).toEqual(["d2", "d4"]);
    expect(resultado.porDivision[0]!.jugadores.map((j) => j.personaId)).toEqual(["s2", "s3"]);
    expect(resultado.porDivision[1]!.jugadores.map((j) => j.personaId)).toEqual(["s2"]);
    expect(resultado.sinDivision).toEqual([]);
  });

  it("condición vacía incluye a todos los jugadores del deporte", () => {
    const resultado = jugadoresPorDivisiones([todos], [nene, medio], anio);
    expect(resultado.porDivision[0]!.jugadores.map((j) => j.personaId)).toEqual(["s1", "s4"]);
    expect(resultado.sinDivision).toEqual([]);
  });

  it("quien no cumple ninguna queda sin división", () => {
    const resultado = jugadoresPorDivisiones([charitos, m18], [nene, medio, juvenil], anio);
    expect(resultado.sinDivision.map((j) => j.personaId)).toEqual(["s4"]);
    expect(resultado.sinDivision[0]).toMatchObject({
      personaId: "s4",
      nombre: "Sol Díaz",
      sexo: "F",
      edad: 11,
    });
  });

  it("sin divisiones, todos los jugadores quedan sin división", () => {
    const resultado = jugadoresPorDivisiones([], [nene, juvenil], anio);
    expect(resultado.porDivision).toEqual([]);
    expect(resultado.sinDivision.map((j) => j.personaId)).toEqual(["s1", "s2"]);
  });

  it("al cambiar el año de evaluación, entran y salen solos", () => {
    // Nacido 2020: en 2026 tiene 6 (entra a Charitos); en 2027 tiene 7 (sale).
    const en2026 = jugadoresPorDivisiones([charitos], [nene], 2026);
    const en2027 = jugadoresPorDivisiones([charitos], [nene], 2027);
    expect(en2026.porDivision[0]!.jugadores.map((j) => j.personaId)).toEqual(["s1"]);
    expect(en2026.sinDivision).toEqual([]);
    expect(en2027.porDivision[0]!.jugadores).toEqual([]);
    expect(en2027.sinDivision.map((j) => j.personaId)).toEqual(["s1"]);
  });

  it("respeta el orden de visualización de las divisiones", () => {
    const desordenadas = [m18, charitos];
    const resultado = jugadoresPorDivisiones(desordenadas, [], anio);
    expect(resultado.porDivision.map((fila) => fila.division.id)).toEqual(["d1", "d2"]);
  });

  it("mantiene el orden de los socios anotados dentro de cada lista", () => {
    const resultado = jugadoresPorDivisiones([m18], [mayor, juvenil], anio);
    expect(resultado.porDivision[0]!.jugadores.map((j) => j.personaId)).toEqual(["s3", "s2"]);
  });
});

describe("textoAvisoSinDivision", () => {
  it("es null si nadie queda sin división", () => {
    expect(textoAvisoSinDivision(0, 2)).toBeNull();
  });

  it("es null si todavía no hay divisiones, aunque haya jugadores", () => {
    expect(textoAvisoSinDivision(5, 0)).toBeNull();
  });

  it("avisa en singular y plural cuando hay divisiones", () => {
    expect(textoAvisoSinDivision(1, 1)).toBe(
      "1 jugador del deporte no entra en ninguna división: revisá las condiciones.",
    );
    expect(textoAvisoSinDivision(3, 2)).toBe(
      "3 jugadores del deporte no entran en ninguna división: revisá las condiciones.",
    );
  });
});
