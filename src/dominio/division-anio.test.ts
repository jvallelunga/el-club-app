import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  anioPedido,
  anioSoloLectura,
  aniosDelSelector,
  candidatosDeDivisionAnio,
  vistaDeDivisionAnio,
} from "./division-anio";
import type { SocioParaJugar } from "./jugadores";

const masculino: Condicion = { conector: "Y", items: [{ campo: "sexo", valor: "M" }] };
const desde6: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 6 }] };
const hasta12: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 12 }] };

function socio(
  parcial: Pick<SocioParaJugar, "id" | "nombre" | "apellido" | "nacimiento"> &
    Partial<Pick<SocioParaJugar, "sexo">>,
): SocioParaJugar {
  return { sexo: "M", ...parcial };
}

describe("año de la división-año", () => {
  it("por defecto es el año en curso, y un año pedido válido se respeta", () => {
    expect(anioPedido(undefined, 2026)).toBe(2026);
    expect(anioPedido("", 2026)).toBe(2026);
    expect(anioPedido("2024", 2026)).toBe(2024);
    expect(anioPedido("2027", 2026)).toBe(2027);
    expect(anioPedido("no-es-año", 2026)).toBe(2026);
    expect(anioPedido("1899", 2026)).toBe(2026);
  });

  it("un año pasado es solo lectura; el en curso y los futuros se pueden editar", () => {
    expect(anioSoloLectura(2025, 2026)).toBe(true);
    expect(anioSoloLectura(2026, 2026)).toBe(false);
    expect(anioSoloLectura(2027, 2026)).toBe(false);
  });

  it("el selector ofrece unos años alrededor del en curso e incluye el elegido", () => {
    expect(aniosDelSelector(2026, 2026)).toEqual([
      2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028,
    ]);
    expect(aniosDelSelector(2026, 2019)).toEqual([
      2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028,
    ]);
  });
});

describe("candidatos de la división-año", () => {
  // En 2026: nacido 2016 → 10 años; 2015 → 11; 2014 → 12; 2010 → 16; 2022 → 4.
  const bruno = socio({
    id: "s-bruno",
    nombre: "Bruno",
    apellido: "Acosta",
    nacimiento: "2016-02-01",
  });
  const tomi = socio({
    id: "s-tomi",
    nombre: "Tomi",
    apellido: "Álvarez",
    nacimiento: "2016-04-02",
  });
  const lola = socio({
    id: "s-lola",
    nombre: "Lola",
    apellido: "Álvarez",
    sexo: "F",
    nacimiento: "2016-04-02",
  });
  const nico = socio({
    id: "s-nico",
    nombre: "Nico",
    apellido: "Pérez",
    nacimiento: "2022-01-15",
  });
  const mateo = socio({
    id: "s-mateo",
    nombre: "Mateo",
    apellido: "Ruiz",
    nacimiento: "2010-06-01",
  });
  const teo = socio({
    id: "s-teo",
    nombre: "Teo",
    apellido: "Gómez",
    nacimiento: "2015-08-20",
  });

  const condiciones = {
    condicionDeporte: masculino,
    condicionClub: desde6,
    condicionDivision: hasta12,
  };

  it("lista quien cumple deporte, club y división en ese año, y no está en el plantel", () => {
    const candidatos = candidatosDeDivisionAnio({
      socios: [teo, lola, mateo, tomi, nico, bruno],
      ...condiciones,
      anio: 2026,
      socioIdsEnPlantel: [teo.id],
    });

    expect(candidatos).toEqual([
      { socioId: "s-bruno", nombre: "Bruno Acosta", sexo: "M", edad: 10 },
      { socioId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10 },
    ]);
  });

  it("evalúa la edad contra el año elegido, no contra el año en curso", () => {
    const benja = socio({
      id: "s-benja",
      nombre: "Benja",
      apellido: "Díaz",
      nacimiento: "2014-01-01",
    });
    const base = {
      socios: [benja],
      condicionDeporte: CONDICION_VACIA,
      condicionClub: CONDICION_VACIA,
      condicionDivision: hasta12,
      socioIdsEnPlantel: [],
    };

    expect(candidatosDeDivisionAnio({ ...base, anio: 2026 }).map((c) => c.edad)).toEqual([12]);
    expect(candidatosDeDivisionAnio({ ...base, anio: 2027 })).toEqual([]);
  });

  it("con condiciones vacías sugiere a todo socio que no esté en el plantel", () => {
    const nombres = candidatosDeDivisionAnio({
      socios: [teo, tomi],
      condicionDeporte: CONDICION_VACIA,
      condicionClub: CONDICION_VACIA,
      condicionDivision: CONDICION_VACIA,
      anio: 2026,
      socioIdsEnPlantel: [teo.id],
    }).map((candidato) => candidato.nombre);

    expect(nombres).toEqual(["Tomi Álvarez"]);
  });
});

describe("vista de la división-año", () => {
  const tomi = socio({
    id: "s-tomi",
    nombre: "Tomi",
    apellido: "Álvarez",
    nacimiento: "2016-04-02",
  });

  it("el año en curso se ve editable, con plantel vacío y sus candidatos", () => {
    const vista = vistaDeDivisionAnio({
      anio: 2026,
      anioEnCurso: 2026,
      socios: [tomi],
      condicionDeporte: masculino,
      condicionClub: desde6,
      condicionDivision: hasta12,
      socioIdsEnPlantel: [],
    });

    expect(vista.soloLectura).toBe(false);
    expect(vista.plantel).toEqual([]);
    expect(vista.candidatos).toEqual([
      { socioId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10 },
    ]);
    expect(vista.anios).toContain(2026);
  });

  it("un año pasado es solo lectura y no muestra en candidatos a quien ya está en el plantel", () => {
    const vista = vistaDeDivisionAnio({
      anio: 2025,
      anioEnCurso: 2026,
      socios: [tomi],
      condicionDeporte: CONDICION_VACIA,
      condicionClub: CONDICION_VACIA,
      condicionDivision: CONDICION_VACIA,
      socioIdsEnPlantel: [tomi.id],
    });

    expect(vista.soloLectura).toBe(true);
    expect(vista.plantel).toEqual([
      { socioId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 9 },
    ]);
    expect(vista.candidatos).toEqual([]);
  });
});
