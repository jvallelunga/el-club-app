import { describe, expect, it } from "vitest";
import { CONDICION_VACIA, type Condicion } from "./condicion";
import {
  anioPedido,
  anioSoloLectura,
  aniosDelSelector,
  aniosDelSelectorDeDivision,
  candidatosDeDivisionAnio,
  errorAlAgregarAlPlantel,
  errorAlQuitarDelPlantel,
  filtrarParaAgregar,
  MENSAJE_SIN_JUGADORES_ANTERIOR,
  periodoEfectivoDeDivisionAnio,
  sociosParaAgregar,
  textoPeriodoDeActividades,
  traerJugadoresDelAnioAnterior,
  validarPeriodoDeActividades,
  puedeAbrirElAnioDeLaDivision,
  vistaDeDivisionAnio,
} from "./division-anio";
import type { SocioParaJugar } from "./jugadores";
import { resolverPermisosEfectivos, type RolActivoParaPermisos } from "./permisos-efectivos";

const masculino: Condicion = { conector: "Y", items: [{ campo: "sexo", valor: "M" }] };
const desde6: Condicion = { conector: "Y", items: [{ campo: "edad", desde: 6 }] };
const hasta12: Condicion = { conector: "Y", items: [{ campo: "edad", hasta: 12 }] };

function socio(
  parcial: Pick<SocioParaJugar, "id" | "nombre" | "apellido" | "nacimiento"> &
    Partial<Pick<SocioParaJugar, "sexo">>,
): SocioParaJugar {
  return { sexo: "M", ...parcial };
}

describe("abrir el año de la división", () => {
  const dtM17: RolActivoParaPermisos = {
    alcance: "division_anio",
    permisos: [
      "deportes.ver",
      "personas.ver",
      "divisiones_anio.ver",
      "divisiones_anio.gestionar_jugadores",
    ],
    divisionAnioId: "da-m17-2026",
    alta: "2026-01-01",
    baja: null,
  };

  it("el DT abre el año con ver o gestionar jugadores en alguna división-año", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [dtM17],
      hoy: "2026-06-01",
    });
    expect(puedeAbrirElAnioDeLaDivision(efectivos)).toBe(true);
  });

  it("alcanza con divisiones_anio.ver, sin gestionar jugadores", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [{ ...dtM17, permisos: ["divisiones_anio.ver"] }],
      hoy: "2026-06-01",
    });
    expect(puedeAbrirElAnioDeLaDivision(efectivos)).toBe(true);
  });

  it("alcanza con gestionar_jugadores, sin divisiones_anio.ver", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [{ ...dtM17, permisos: ["divisiones_anio.gestionar_jugadores"] }],
      hoy: "2026-06-01",
    });
    expect(puedeAbrirElAnioDeLaDivision(efectivos)).toBe(true);
  });

  it("quien no tiene esos permisos no abre el año", () => {
    const efectivos = resolverPermisosEfectivos({
      esSuperAdmin: false,
      rolesActivos: [{ ...dtM17, permisos: ["entrenamientos.ver"] }],
      hoy: "2026-06-01",
    });
    expect(puedeAbrirElAnioDeLaDivision(efectivos)).toBe(false);
  });
});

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

  it("el selector de jugadores ofrece unos años alrededor del en curso e incluye el elegido", () => {
    expect(aniosDelSelector(2026, 2026)).toEqual([
      2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028,
    ]);
    expect(aniosDelSelector(2026, 2019)).toEqual([
      2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028,
    ]);
  });

  it("el selector de una división lista los grabados, el en curso, el siguiente y el elegido", () => {
    expect(aniosDelSelectorDeDivision([], 2026, 2026)).toEqual([2026, 2027]);
    expect(aniosDelSelectorDeDivision([2024, 2025], 2026, 2026)).toEqual([
      2024, 2025, 2026, 2027,
    ]);
    expect(aniosDelSelectorDeDivision([2024], 2026, 2023)).toEqual([
      2023, 2024, 2026, 2027,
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
      personaIdsEnPlantel: [teo.id],
    });

    expect(candidatos).toEqual([
      { personaId: "s-bruno", nombre: "Bruno Acosta", sexo: "M", edad: 10 },
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10 },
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
      personaIdsEnPlantel: [],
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
      personaIdsEnPlantel: [teo.id],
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
      aniosGrabados: [2024],
      socios: [tomi],
      condicionDeporte: masculino,
      condicionClub: desde6,
      condicionDivision: hasta12,
      personaIdsEnPlantel: [],
    });

    expect(vista.soloLectura).toBe(false);
    expect(vista.plantel).toEqual([]);
    expect(vista.candidatos).toEqual([
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10 },
    ]);
    expect(vista.anios).toEqual([2024, 2026, 2027]);
  });

  it("un año pasado es solo lectura y no muestra en candidatos a quien ya está en el plantel", () => {
    const vista = vistaDeDivisionAnio({
      anio: 2025,
      anioEnCurso: 2026,
      socios: [tomi],
      condicionDeporte: CONDICION_VACIA,
      condicionClub: CONDICION_VACIA,
      condicionDivision: CONDICION_VACIA,
      personaIdsEnPlantel: [tomi.id],
    });

    expect(vista.soloLectura).toBe(true);
    expect(vista.plantel).toEqual([
      {
        personaId: "s-tomi",
        nombre: "Tomi Álvarez",
        sexo: "M",
        edad: 9,
        enConflicto: false,
        motivo: null,
      },
    ]);
    expect(vista.candidatos).toEqual([]);
  });

  it("si deja de cumplir la condición efectiva queda en conflicto, sin salir del plantel", () => {
    const mateo = socio({
      id: "s-mateo",
      nombre: "Mateo",
      apellido: "Ruiz",
      nacimiento: "2010-06-01",
    });
    const vista = vistaDeDivisionAnio({
      anio: 2026,
      anioEnCurso: 2026,
      socios: [mateo, tomi],
      condicionDeporte: CONDICION_VACIA,
      condicionClub: CONDICION_VACIA,
      condicionDivision: hasta12,
      personaIdsEnPlantel: [mateo.id, tomi.id],
    });

    expect(vista.plantel).toEqual([
      {
        personaId: "s-tomi",
        nombre: "Tomi Álvarez",
        sexo: "M",
        edad: 10,
        enConflicto: false,
        motivo: null,
      },
      {
        personaId: "s-mateo",
        nombre: "Mateo Ruiz",
        sexo: "M",
        edad: 16,
        enConflicto: true,
        motivo: "No cumple «hasta 12 años»",
      },
    ]);
    expect(vista.candidatos).toEqual([]);
  });
});

describe("alta y quita del plantel", () => {
  it("deja agregar a un candidato, y también a quien no cumple la condición", () => {
    const base = { anio: 2026, anioEnCurso: 2026, socioEnElClub: true, yaEnPlantel: false };
    expect(errorAlAgregarAlPlantel(base)).toBeNull();
  });

  it("no agrega en un año pasado, ni a quien no es del club, ni a quien ya está", () => {
    expect(
      errorAlAgregarAlPlantel({
        anio: 2025,
        anioEnCurso: 2026,
        socioEnElClub: true,
        yaEnPlantel: false,
      }),
    ).toBe("Ese año es solo lectura.");
    expect(
      errorAlAgregarAlPlantel({
        anio: 2026,
        anioEnCurso: 2026,
        socioEnElClub: false,
        yaEnPlantel: false,
      }),
    ).toBe("Esa persona no está en el club.");
    expect(
      errorAlAgregarAlPlantel({
        anio: 2026,
        anioEnCurso: 2026,
        socioEnElClub: true,
        yaEnPlantel: true,
      }),
    ).toBe("Esa persona ya está en el plantel de esta división-año.");
  });

  it("quitar exige un año editable y que esa persona esté en el plantel", () => {
    expect(
      errorAlQuitarDelPlantel({ anio: 2026, anioEnCurso: 2026, yaEnPlantel: true }),
    ).toBeNull();
    expect(
      errorAlQuitarDelPlantel({ anio: 2025, anioEnCurso: 2026, yaEnPlantel: true }),
    ).toBe("Ese año es solo lectura.");
    expect(
      errorAlQuitarDelPlantel({ anio: 2026, anioEnCurso: 2026, yaEnPlantel: false }),
    ).toBe("Esa persona no está en el plantel de esta división-año.");
  });
});

describe("buscador para agregar al plantel", () => {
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
  const mateo = socio({
    id: "s-mateo",
    nombre: "Mateo",
    apellido: "Ruiz",
    nacimiento: "2010-06-01",
  });
  const condiciones = {
    condicionDeporte: CONDICION_VACIA,
    condicionClub: CONDICION_VACIA,
    condicionDivision: hasta12,
    anio: 2026,
  };

  it("ofrece a quien no está en el plantel, con el motivo si no cumple", () => {
    const paraAgregar = sociosParaAgregar({
      ...condiciones,
      socios: [mateo, tomi, bruno],
      personaIdsEnPlantel: [bruno.id],
    });

    expect(paraAgregar).toEqual([
      { personaId: "s-tomi", nombre: "Tomi Álvarez", sexo: "M", edad: 10, motivo: null },
      {
        personaId: "s-mateo",
        nombre: "Mateo Ruiz",
        sexo: "M",
        edad: 16,
        motivo: "No cumple «hasta 12 años»",
      },
    ]);
  });

  it("filtra por nombre o apellido, sin distinguir mayúsculas ni acentos", () => {
    const paraAgregar = sociosParaAgregar({
      ...condiciones,
      socios: [mateo, tomi, bruno],
      personaIdsEnPlantel: [],
    });

    expect(filtrarParaAgregar(paraAgregar, "").map((socio) => socio.personaId)).toEqual([]);
    expect(filtrarParaAgregar(paraAgregar, "   ").map((socio) => socio.personaId)).toEqual([]);
    expect(filtrarParaAgregar(paraAgregar, "alva").map((socio) => socio.nombre)).toEqual([
      "Tomi Álvarez",
    ]);
    expect(filtrarParaAgregar(paraAgregar, "RUIZ").map((socio) => socio.nombre)).toEqual([
      "Mateo Ruiz",
    ]);
  });
});

describe("traer jugadores del año anterior", () => {
  it("copia el plantel y deja afuera a los excluidos, sin marca de conflicto", () => {
    const resultado = traerJugadoresDelAnioAnterior({
      anio: 2026,
      anioEnCurso: 2026,
      anterior: [
        { personaId: "s-tomi", excluido: false },
        { personaId: "s-teo", excluido: true },
        { personaId: "s-mateo", excluido: false },
      ],
      personaIdsActuales: [],
    });

    expect(resultado).toEqual({ ok: true, personaIds: ["s-tomi", "s-mateo"] });
    expect(resultado).not.toHaveProperty("enConflicto");
  });

  it("en un plantel ya parcial no vuelve a copiar a quien está", () => {
    expect(
      traerJugadoresDelAnioAnterior({
        anio: 2027,
        anioEnCurso: 2026,
        anterior: [
          { personaId: "s-tomi", excluido: false },
          { personaId: "s-mateo", excluido: false },
        ],
        personaIdsActuales: ["s-tomi"],
      }),
    ).toEqual({ ok: true, personaIds: ["s-mateo"] });
  });

  it("un año pasado no se puede traer", () => {
    expect(
      traerJugadoresDelAnioAnterior({
        anio: 2025,
        anioEnCurso: 2026,
        anterior: [{ personaId: "s-tomi", excluido: false }],
        personaIdsActuales: [],
      }),
    ).toEqual({ ok: false, error: "Ese año es solo lectura." });
  });

  it("si el año anterior no tiene jugadores en el plantel, no inventa socios", () => {
    expect(
      traerJugadoresDelAnioAnterior({
        anio: 2026,
        anioEnCurso: 2026,
        anterior: [],
        personaIdsActuales: [],
      }),
    ).toEqual({ ok: false, error: MENSAJE_SIN_JUGADORES_ANTERIOR });
    expect(
      traerJugadoresDelAnioAnterior({
        anio: 2026,
        anioEnCurso: 2026,
        anterior: [{ personaId: "s-teo", excluido: true }],
        personaIdsActuales: [],
      }),
    ).toEqual({ ok: false, error: MENSAJE_SIN_JUGADORES_ANTERIOR });
  });
});

describe("inicio y fin de actividades de la división-año", () => {
  it("sin configurar, el período efectivo es el año calendario completo", () => {
    expect(periodoEfectivoDeDivisionAnio({ anio: 2026, inicio: null, fin: null })).toEqual({
      inicio: "2026-01-01",
      fin: "2026-12-31",
      propio: false,
    });
  });

  it("con fechas propias, el período efectivo son esas fechas", () => {
    expect(
      periodoEfectivoDeDivisionAnio({
        anio: 2026,
        inicio: "2026-03-02",
        fin: "2026-11-28",
      }),
    ).toEqual({
      inicio: "2026-03-02",
      fin: "2026-11-28",
      propio: true,
    });
  });

  it("acepta un período válido dentro del año y permite limpiarlo", () => {
    expect(
      validarPeriodoDeActividades({
        anio: 2026,
        inicio: "2026-03-02",
        fin: "2026-11-28",
      }),
    ).toEqual({ ok: true, inicio: "2026-03-02", fin: "2026-11-28" });
    expect(
      validarPeriodoDeActividades({
        anio: 2026,
        inicio: "",
        fin: "",
      }),
    ).toEqual({ ok: true, inicio: null, fin: null });
  });

  it("rechaza fechas fuera del año, inválidas o con inicio posterior al fin", () => {
    expect(
      validarPeriodoDeActividades({
        anio: 2026,
        inicio: "2025-12-31",
        fin: "2026-11-28",
      }),
    ).toEqual({
      ok: false,
      error: "El inicio y el fin de actividades tienen que estar dentro de 2026.",
    });
    expect(
      validarPeriodoDeActividades({
        anio: 2026,
        inicio: "2026-11-28",
        fin: "2026-03-02",
      }),
    ).toEqual({
      ok: false,
      error: "El inicio de actividades no puede ser posterior al fin.",
    });
    expect(
      validarPeriodoDeActividades({
        anio: 2026,
        inicio: "2026-03-02",
        fin: "",
      }).ok,
    ).toBe(false);
  });

  it("describe el período como lo ve el Admin", () => {
    expect(textoPeriodoDeActividades("2026-03-02", "2026-11-28")).toBe(
      "Del 02/03/2026 al 28/11/2026",
    );
  });
});
