import { describe, expect, it } from "vitest";
import {
  altaDePlantel,
  altaDePuesto,
  bajaDePuesto,
  exclusionDelPlantel,
  gruposDeJugadorConAsistencia,
  historialEnFicha,
  historialesConAsistencia,
  quitarDelHistorial,
  reincorporacionAlPlantel,
  TIPOS_EVENTO_HISTORIAL,
  type EventoHistorial,
} from "./historial-socio";

const PARTICIPACION = {
  personaId: "s-tomi",
  divisionAnioId: "da-m18-2026",
  deporte: "Rugby masculino",
  division: "M18",
  anio: 2026,
};

const ALTA_EN = "2026-03-12T15:00:00.000Z";

function conId(evento: Omit<EventoHistorial, "id">, id: string): EventoHistorial {
  return { ...evento, id };
}

describe("historial del socio", () => {
  it("el alta al plantel queda fechada y no anota el conflicto", () => {
    const alta = altaDePlantel([], { ...PARTICIPACION, ocurridoEn: ALTA_EN });
    expect(alta.ok).toBe(true);
    if (!alta.ok || !alta.evento) return;

    expect(alta.evento.tipo).toBe("alta_plantel");
    expect(historialEnFicha([conId(alta.evento, "e1")])).toEqual({
      jugador: [
        {
          id: "e1",
          texto: "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
        },
      ],
      staff: [],
    });
    expect(TIPOS_EVENTO_HISTORIAL).toEqual([
      "alta_plantel",
      "exclusion",
      "reincorporacion",
      "alta_puesto",
      "baja_puesto",
    ]);
  });

  it("quitar borra el alta, la exclusión y la reincorporación, y deja el staff", () => {
    const alta = altaDePlantel([], { ...PARTICIPACION, ocurridoEn: ALTA_EN });
    const exclusion = exclusionDelPlantel(
      [conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1")],
      { ...PARTICIPACION, motivo: "No quiere jugar este año", ocurridoEn: "2026-06-01T15:00:00.000Z" },
    );
    const vuelta = reincorporacionAlPlantel(
      [
        conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1"),
        conId(exclusion.ok ? exclusion.evento! : ({} as EventoHistorial), "e2"),
      ],
      { ...PARTICIPACION, ocurridoEn: "2026-07-15T15:00:00.000Z" },
    );
    const puesto = altaDePuesto([], {
      ...PARTICIPACION,
      puesto: "entrenador",
      ocurridoEn: ALTA_EN,
    });
    const eventos = [
      conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1"),
      conId(exclusion.ok ? exclusion.evento! : ({} as EventoHistorial), "e2"),
      conId(vuelta.ok ? vuelta.evento! : ({} as EventoHistorial), "e3"),
      conId(puesto.ok ? puesto.evento! : ({} as EventoHistorial), "e4"),
    ];

    const queda = quitarDelHistorial(eventos, PARTICIPACION);

    expect(queda.map((evento) => evento.id)).toEqual(["e4"]);
    expect(historialEnFicha(queda).jugador).toEqual([]);
    expect(historialEnFicha(queda).staff).toEqual([
      {
        id: "e4",
        texto: "12/03/2026 · Alta de puesto · Entrenador · Rugby masculino · M18 · 2026",
      },
    ]);
  });

  it("la exclusión lleva motivo y fecha, y la reincorporación no abre otra alta", () => {
    const alta = altaDePlantel([], { ...PARTICIPACION, ocurridoEn: ALTA_EN });
    expect(alta.ok && alta.evento).toBeTruthy();
    const conAlta = [conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1")];

    const sinMotivo = exclusionDelPlantel(conAlta, {
      ...PARTICIPACION,
      motivo: "   ",
      ocurridoEn: "2026-06-01T15:00:00.000Z",
    });
    expect(sinMotivo).toEqual({ ok: false, error: "La exclusión necesita un motivo." });

    const exclusion = exclusionDelPlantel(conAlta, {
      ...PARTICIPACION,
      motivo: "  No quiere jugar este año  ",
      ocurridoEn: "2026-06-01T15:00:00.000Z",
    });
    expect(exclusion.ok && exclusion.evento?.tipo).toBe("exclusion");
    expect(exclusion.ok ? exclusion.evento?.motivo : null).toBe("No quiere jugar este año");

    const conExclusion = [
      ...conAlta,
      conId(exclusion.ok ? exclusion.evento! : ({} as EventoHistorial), "e2"),
    ];
    const otraAlta = altaDePlantel(conExclusion, {
      ...PARTICIPACION,
      ocurridoEn: "2026-07-15T15:00:00.000Z",
    });
    expect(otraAlta).toEqual({ ok: true, evento: null });

    const vuelta = reincorporacionAlPlantel(conExclusion, {
      ...PARTICIPACION,
      ocurridoEn: "2026-07-15T15:00:00.000Z",
    });
    expect(vuelta.ok && vuelta.evento?.tipo).toBe("reincorporacion");

    expect(
      historialEnFicha([
        ...conExclusion,
        conId(vuelta.ok ? vuelta.evento! : ({} as EventoHistorial), "e3"),
      ]).jugador.map((linea) => linea.texto),
    ).toEqual([
      "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
      "01/06/2026 · Exclusión · Rugby masculino · M18 · 2026 · No quiere jugar este año",
      "15/07/2026 · Reincorporación · Rugby masculino · M18 · 2026",
    ]);
  });

  it("sin exclusión previa no se puede reincorporar", () => {
    const alta = altaDePlantel([], { ...PARTICIPACION, ocurridoEn: ALTA_EN });
    const eventos = [conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1")];
    expect(
      reincorporacionAlPlantel(eventos, {
        ...PARTICIPACION,
        ocurridoEn: "2026-07-15T15:00:00.000Z",
      }),
    ).toEqual({ ok: false, error: "No hay una exclusión para reincorporar." });
  });

  it("el alta y la baja de un puesto quedan fechadas", () => {
    const alta = altaDePuesto([], {
      ...PARTICIPACION,
      puesto: "preparador_fisico",
      ocurridoEn: ALTA_EN,
    });
    const eventos = [conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "p1")];
    const baja = bajaDePuesto(eventos, {
      ...PARTICIPACION,
      puesto: "preparador_fisico",
      ocurridoEn: "2026-11-01T15:00:00.000Z",
    });

    expect(
      historialEnFicha([
        ...eventos,
        conId(baja.ok ? baja.evento! : ({} as EventoHistorial), "p2"),
      ]).staff.map((linea) => linea.texto),
    ).toEqual([
      "12/03/2026 · Alta de puesto · Preparador físico · Rugby masculino · M18 · 2026",
      "01/11/2026 · Baja de puesto · Preparador físico · Rugby masculino · M18 · 2026",
    ]);
  });

  it("quitar en otra división-año no toca esta", () => {
    const alta = altaDePlantel([], { ...PARTICIPACION, ocurridoEn: ALTA_EN });
    const eventos = [conId(alta.ok ? alta.evento! : ({} as EventoHistorial), "e1")];
    const queda = quitarDelHistorial(eventos, {
      personaId: PARTICIPACION.personaId,
      divisionAnioId: "da-primera-2026",
    });
    expect(queda).toEqual(eventos);
  });

  it("junto a cada división-año en la que jugó muestra su asistencia de ese año", () => {
    const m18 = { ...PARTICIPACION, ocurridoEn: ALTA_EN };
    const m17 = {
      personaId: "s-tomi",
      divisionAnioId: "da-m17-2025",
      deporte: "Rugby masculino",
      division: "M17",
      anio: 2025,
      ocurridoEn: "2025-04-02T15:00:00.000Z",
    };
    const altaM18 = altaDePlantel([], m18);
    const altaM17 = altaDePlantel([], m17);
    const puesto = altaDePuesto([], {
      personaId: "s-tomi",
      divisionAnioId: "da-staff-2026",
      deporte: "Hockey",
      division: "Primera",
      anio: 2026,
      puesto: "entrenador",
      ocurridoEn: ALTA_EN,
    });
    const eventos = [
      conId(altaM17.ok ? altaM17.evento! : ({} as EventoHistorial), "e-m17"),
      conId(altaM18.ok ? altaM18.evento! : ({} as EventoHistorial), "e-m18"),
      conId(puesto.ok ? puesto.evento! : ({} as EventoHistorial), "e-staff"),
    ];

    const grupos = gruposDeJugadorConAsistencia(
      eventos,
      [
        { id: "s-a", divisionAnioId: "da-m18-2026", fecha: "2026-03-03", suspendida: false },
        { id: "s-b", divisionAnioId: "da-m18-2026", fecha: "2026-03-10", suspendida: false },
        { id: "s-sus", divisionAnioId: "da-m18-2026", fecha: "2026-03-17", suspendida: true },
        { id: "s-vacia", divisionAnioId: "da-m18-2026", fecha: "2026-03-24", suspendida: false },
        { id: "s-25", divisionAnioId: "da-m17-2025", fecha: "2025-05-06", suspendida: false },
      ],
      [
        {
          sesionId: "s-a",
          personaId: "s-tomi",
          presencia: "presente",
          participacion: "normal",
          justificada: false,
        },
        {
          sesionId: "s-b",
          personaId: "s-tomi",
          presencia: "ausente",
          participacion: null,
          justificada: false,
        },
        {
          sesionId: "s-25",
          personaId: "s-tomi",
          presencia: "ausente",
          participacion: null,
          justificada: true,
        },
      ],
    );

    expect(grupos.map((grupo) => grupo.titulo)).toEqual([
      "2026 · Rugby masculino · M18",
      "2025 · Rugby masculino · M17",
    ]);
    expect(grupos[0]).toMatchObject({
      divisionAnioId: "da-m18-2026",
      asistencia:
        "50 % (1 de 2) · Presentes 1 (N 1 · D 0 · No 0) · Ausentes 1 (J 0 · S 1)",
      eventos: [
        {
          id: "e-m18",
          texto: "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
        },
      ],
    });
    expect(grupos[1]).toMatchObject({
      divisionAnioId: "da-m17-2025",
      asistencia:
        "0 % (0 de 1) · Presentes 0 (N 0 · D 0 · No 0) · Ausentes 1 (J 1 · S 0)",
    });
    expect(grupos.map((grupo) => grupo.divisionAnioId)).not.toContain("da-staff-2026");
  });

  it("dos socios de la misma división-año tienen cada uno su porcentaje", () => {
    const lugar = {
      divisionAnioId: "da-m18-2026",
      deporte: "Rugby masculino",
      division: "M18",
      anio: 2026,
    };
    const ana = altaDePlantel([], { ...lugar, personaId: "s-ana", ocurridoEn: ALTA_EN });
    const leo = altaDePlantel([], { ...lugar, personaId: "s-leo", ocurridoEn: ALTA_EN });
    const fichas = historialesConAsistencia(
      [
        conId(ana.ok ? ana.evento! : ({} as EventoHistorial), "e-ana"),
        conId(leo.ok ? leo.evento! : ({} as EventoHistorial), "e-leo"),
      ],
      [{ id: "s-1", divisionAnioId: "da-m18-2026", fecha: "2026-03-03", suspendida: false }],
      [
        {
          sesionId: "s-1",
          personaId: "s-ana",
          presencia: "presente",
          participacion: "normal",
          justificada: false,
        },
        {
          sesionId: "s-1",
          personaId: "s-leo",
          presencia: "ausente",
          participacion: null,
          justificada: false,
        },
      ],
    );

    expect(fichas["s-ana"]?.gruposJugador[0]?.asistencia).toBe(
      "100 % (1 de 1) · Presentes 1 (N 1 · D 0 · No 0) · Ausentes 0 (J 0 · S 0)",
    );
    expect(fichas["s-leo"]?.gruposJugador[0]?.asistencia).toBe(
      "0 % (0 de 1) · Presentes 0 (N 0 · D 0 · No 0) · Ausentes 1 (J 0 · S 1)",
    );
    expect(fichas["s-ana"]?.ficha.jugador).toHaveLength(1);
    expect(fichas["s-ana"]?.gruposJugador[0]?.deporte).toBe("Rugby masculino");
  });
});
