import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  actividadMigradaDesdeDeporteDelClub,
  actividadParaGuardar,
  formatoElegible,
  puedeCrearActividadEnDeporte,
  validarActividad,
  type FormatoDelDeporte,
} from "./actividades";
import { puedeHabilitarDeportesDelClub } from "./deportes";
import { candidatosDeDivisionAnio } from "./division-anio";
import type { SocioParaJugar } from "./jugadores";
import { resolucionAlRetirar, textoAlRetirarActividad } from "./archivado";

const hasta12: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 12 }] };
const desde6: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 6 }] };
const masculino: Condicion = { conector: "Y", items: [{ campo: "sexo", valor: "M" }] };

const formatos: FormatoDelDeporte[] = [
  { id: "f-15", deporteId: "rugby", nombre: "Rugby 15", tipoCancha: null },
  { id: "f-7", deporteId: "rugby", nombre: "Rugby 7", tipoCancha: "Cancha de rugby 7" },
];

describe("validarActividad", () => {
  const valido = {
    nombre: "Rugby infantil",
    condicion: hasta12,
    formatoId: "f-15",
  };

  it("acepta nombre, condición y un formato del deporte", () => {
    expect(validarActividad(valido, { formatosDelDeporte: formatos })).toEqual({});
  });

  it("el formato es opcional", () => {
    expect(
      validarActividad({ ...valido, formatoId: null }, { formatosDelDeporte: formatos }),
    ).toEqual({});
  });

  it("pide el nombre", () => {
    expect(
      validarActividad({ ...valido, nombre: "  " }, { formatosDelDeporte: formatos }).nombre,
    ).toBeTruthy();
  });

  it("rechaza un formato que no es de ese deporte", () => {
    expect(
      validarActividad(
        { ...valido, formatoId: "f-otro" },
        { formatosDelDeporte: formatos },
      ).formato,
    ).toBeTruthy();
  });

  it("rechaza una condición mal formada", () => {
    expect(
      validarActividad({ ...valido, condicion: "no" }, { formatosDelDeporte: formatos })
        .condicion,
    ).toBeTruthy();
  });
});

describe("actividadParaGuardar", () => {
  it("recorta el nombre y guarda la condición leída", () => {
    expect(
      actividadParaGuardar({
        nombre: "  Rugby infantil  ",
        condicion: desde6,
        formatoId: null,
      }),
    ).toEqual({ nombre: "Rugby infantil", condicion: desde6, formatoId: null });
  });
});

describe("formatoElegible", () => {
  it("solo ofrece formatos del deporte de la actividad", () => {
    expect(formatoElegible("f-7", formatos, "rugby")).toBe(true);
    expect(formatoElegible("f-7", formatos, "hockey")).toBe(false);
    expect(formatoElegible(null, formatos, "rugby")).toBe(true);
  });
});

describe("puedeCrearActividadEnDeporte", () => {
  it("solo en un deporte habilitado y no archivado del club", () => {
    expect(puedeCrearActividadEnDeporte({ enClub: true, archivado: false })).toBe(true);
    expect(puedeCrearActividadEnDeporte({ enClub: false, archivado: false })).toBe(false);
    expect(puedeCrearActividadEnDeporte({ enClub: true, archivado: true })).toBe(false);
  });
});

describe("puedeHabilitarDeportesDelClub", () => {
  it("solo el Super Admin habilita o quita deportes del club", () => {
    expect(puedeHabilitarDeportesDelClub(true)).toBe(true);
    expect(puedeHabilitarDeportesDelClub(false)).toBe(false);
  });
});

describe("actividadMigradaDesdeDeporteDelClub", () => {
  it("toma el nombre del deporte y solo la condición que el club le había sumado", () => {
    expect(actividadMigradaDesdeDeporteDelClub("Rugby", desde6)).toEqual({
      nombre: "Rugby",
      condicion: desde6,
      formatoId: null,
    });
  });

  it("si el club no había sumado condición, la actividad queda sin chequeos", () => {
    expect(actividadMigradaDesdeDeporteDelClub("Hockey", CONDICION_VACIA).condicion).toEqual(
      CONDICION_VACIA,
    );
  });
});

describe("condición efectiva de actividad y división", () => {
  const nico: SocioParaJugar = {
    id: "s-nico",
    nombre: "Nico",
    apellido: "Paz",
    sexo: "M",
    nacimiento: "2018-03-01",
  };
  const lola: SocioParaJugar = {
    id: "s-lola",
    nombre: "Lola",
    apellido: "Díaz",
    sexo: "F",
    nacimiento: "2018-03-01",
  };

  it("sugiere a quien cumple la actividad y la división, no la del catálogo", () => {
    const candidatos = candidatosDeDivisionAnio({
      socios: [nico, lola],
      condicionActividad: masculino,
      condicionDivision: desde6,
      anio: 2026,
      personaIdsEnPlantel: [],
    });
    expect(candidatos.map((c) => c.personaId)).toEqual(["s-nico"]);
  });

  it("quien no cumple la actividad queda afuera aunque cumpla la división", () => {
    const candidatos = candidatosDeDivisionAnio({
      socios: [lola],
      condicionActividad: masculino,
      condicionDivision: CONDICION_VACIA,
      anio: 2026,
      personaIdsEnPlantel: [],
    });
    expect(candidatos).toEqual([]);
  });
});

describe("quitar una actividad", () => {
  it("se archiva si ya tuvo plantel y se borra si nunca tuvo jugadores ni staff", () => {
    expect(resolucionAlRetirar({ jugadores: 1, staff: 0, eventos: 0 })).toBe("archivar");
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos: 0 })).toBe("borrar");
  });

  it("el texto de confirmación dice que las divisiones siguen a la actividad", () => {
    expect(textoAlRetirarActividad(true)).toMatch(/archivan/);
    expect(textoAlRetirarActividad(false)).toMatch(/borran/);
  });
});
