import type { Socio } from "@/dominio/socios";
import type { PersonaDemo } from "./tipos";

/**
 * PROTOTIPO #141 — arma Personas de demo.
 * Mezcla socios reales del club (para densidad) con fichas inventadas
 * (ex-socios y externos) tipo «Club Atlético Ejemplo».
 */
export function personasDesdeSocios(socios: Socio[]): PersonaDemo[] {
  const reales: PersonaDemo[] = socios.map((s, i) => {
    // Algunos reales se muestran como si tuvieran historial de baja/re-alta.
    if (i % 7 === 3) {
      return {
        id: s.id,
        nombre: s.nombre,
        apellido: s.apellido,
        documento: s.documento,
        nacimiento: s.nacimiento.slice(0, 10),
        email: null,
        telefono: null,
        fotoUrl: s.fotoUrl,
        periodos: [
          {
            id: `${s.id}-p1`,
            alta: "2015-03-01",
            baja: "2018-06-30",
            motivoBaja: "Mudanza",
          },
          {
            id: `${s.id}-p2`,
            alta: "2020-02-01",
            baja: null,
            motivoBaja: null,
          },
        ],
        comoJugador: [
          {
            id: `${s.id}-j1`,
            etiqueta: "Rugby · M16 · 2012",
            desde: "2012-03-01",
            hasta: "2012-12-31",
          },
          {
            id: `${s.id}-j2`,
            etiqueta: "Rugby · M18 · 2014",
            desde: "2014-03-01",
            hasta: "2014-12-31",
          },
        ],
        comoStaff: [],
      };
    }
    return {
      id: s.id,
      nombre: s.nombre,
      apellido: s.apellido,
      documento: s.documento,
      nacimiento: s.nacimiento.slice(0, 10),
      email: null,
      telefono: null,
      fotoUrl: s.fotoUrl,
      periodos: [
        {
          id: `${s.id}-p0`,
          alta: s.nacimiento.slice(0, 4) < "2005" ? "2019-08-01" : "2023-03-01",
          baja: null,
          motivoBaja: null,
        },
      ],
      comoJugador:
        i % 3 === 0
          ? [
              {
                id: `${s.id}-j`,
                etiqueta: "Rugby · M18 · 2026",
                desde: "2026-02-01",
                hasta: null,
              },
            ]
          : [],
      comoStaff:
        i % 11 === 2
          ? [
              {
                id: `${s.id}-s`,
                etiqueta: "PF · Rugby M18 · 2026",
                desde: "2026-01-15",
                hasta: null,
              },
            ]
          : [],
    };
  });

  const inventadas: PersonaDemo[] = [
    {
      id: "demo-ex-1",
      nombre: "Lucía",
      apellido: "Martínez",
      documento: "28.111.222",
      nacimiento: "1990-04-12",
      email: "lucia@ejemplo.com",
      telefono: null,
      fotoUrl: null,
      periodos: [
        {
          id: "demo-ex-1-p",
          alta: "2012-01-10",
          baja: "2022-12-31",
          motivoBaja: "Dejó el club",
        },
      ],
      comoJugador: [
        {
          id: "demo-ex-1-j",
          etiqueta: "Hockey · 1ª · 2018",
          desde: "2018-03-01",
          hasta: "2018-11-30",
        },
      ],
      comoStaff: [],
    },
    {
      id: "demo-ext-1",
      nombre: "Ana",
      apellido: "Gómez",
      documento: "33.456.789",
      nacimiento: "1985-09-02",
      email: "ana@ejemplo.com",
      telefono: "11 5555-0101",
      fotoUrl: null,
      periodos: [],
      comoJugador: [],
      comoStaff: [
        {
          id: "demo-ext-1-s",
          etiqueta: "Manager · Rugby M18 · 2026",
          desde: "2026-01-10",
          hasta: null,
        },
      ],
    },
    {
      id: "demo-ext-2",
      nombre: "Pedro",
      apellido: "Ruiz",
      documento: "29.987.654",
      nacimiento: "1988-01-20",
      email: null,
      telefono: null,
      fotoUrl: null,
      periodos: [],
      comoJugador: [],
      comoStaff: [
        {
          id: "demo-ext-2-s",
          etiqueta: "Entrenador · Rugby M17 · 2026",
          desde: "2026-02-01",
          hasta: null,
        },
      ],
    },
  ];

  return [...reales, ...inventadas].sort((a, b) =>
    `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"),
  );
}
