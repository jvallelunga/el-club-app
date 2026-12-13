import { describe, expect, it } from "vitest";
import type { EventoHistorial, EventoNuevo } from "@/dominio/historial-socio";
import { MENSAJE_NO_HAY_EXCLUSION } from "@/dominio/historial-socio";
import {
  anotarExclusionEnHistorial,
  anotarReincorporacionEnHistorial,
  borrarRastroDeJugador,
  historialDelSocio,
  registrarAltaPlantel,
  registrarAltaPuesto,
  registrarBajaPuesto,
  registrarExclusion,
  registrarReincorporacion,
  type AlmacenHistorial,
  type PuertoPlantel,
} from "./historial-socio";

const CLUB = "club-1";
const RELOJ = () => "2026-03-12T15:00:00.000Z";

const PARTICIPACION = {
  clubId: CLUB,
  personaId: "s-tomi",
  divisionAnioId: "da-m18-2026",
  deporte: "Rugby masculino",
  division: "M18",
  anio: 2026,
};

function memoria() {
  const eventos: EventoHistorial[] = [];
  const plantel = new Set<string>();
  let n = 0;
  const clave = (divisionAnioId: string, personaId: string) => `${divisionAnioId}:${personaId}`;
  const almacen: AlmacenHistorial = {
    async dePersona(personaId) {
      return eventos.filter((evento) => evento.personaId === personaId);
    },
    async agregar(clubId, evento: EventoNuevo) {
      void clubId;
      const guardado = { ...evento, id: `h-${++n}` };
      eventos.push(guardado);
      return guardado;
    },
    async borrarEventosDeJugador(personaId, divisionAnioId) {
      for (let i = eventos.length - 1; i >= 0; i -= 1) {
        const evento = eventos[i]!;
        if (
          evento.personaId === personaId &&
          evento.divisionAnioId === divisionAnioId &&
          (evento.tipo === "alta_plantel" ||
            evento.tipo === "exclusion" ||
            evento.tipo === "reincorporacion")
        ) {
          eventos.splice(i, 1);
        }
      }
    },
  };
  const puerto: PuertoPlantel = {
    async anotarFila(divisionAnioId, clubId, personaId) {
      void clubId;
      plantel.add(clave(divisionAnioId, personaId));
    },
    async quitarFila(divisionAnioId, personaId) {
      plantel.delete(clave(divisionAnioId, personaId));
    },
  };
  return { almacen, puerto, plantel, clave };
}

describe("registro del historial", () => {
  it("el alta se lee en la ficha y quitar no deja rastro", async () => {
    const { almacen } = memoria();
    await registrarAltaPlantel(almacen, PARTICIPACION, RELOJ);

    const ficha = await historialDelSocio(almacen, "s-tomi");
    expect(ficha.jugador.map((linea) => linea.texto)).toEqual([
      "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
    ]);

    await borrarRastroDeJugador(almacen, "s-tomi", "da-m18-2026");
    expect(await historialDelSocio(almacen, "s-tomi")).toEqual({ jugador: [], staff: [] });
  });

  it("excluir saca del plantel y deja el motivo; reincorporar vuelve sin otra alta", async () => {
    const { almacen, puerto, plantel, clave } = memoria();
    await puerto.anotarFila("da-m18-2026", CLUB, "s-tomi");
    await registrarAltaPlantel(almacen, PARTICIPACION, RELOJ);

    const exclusion = await registrarExclusion(
      almacen,
      puerto,
      { ...PARTICIPACION, motivo: "No quiere jugar este año" },
      () => "2026-06-01T15:00:00.000Z",
    );
    expect(exclusion).toEqual({ ok: true });
    expect(plantel.has(clave("da-m18-2026", "s-tomi"))).toBe(false);

    const vuelta = await registrarReincorporacion(
      almacen,
      puerto,
      PARTICIPACION,
      () => "2026-07-15T15:00:00.000Z",
    );
    expect(vuelta).toEqual({ ok: true });
    expect(plantel.has(clave("da-m18-2026", "s-tomi"))).toBe(true);

    const ficha = await historialDelSocio(almacen, "s-tomi");
    expect(ficha.jugador.map((linea) => linea.texto)).toEqual([
      "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
      "01/06/2026 · Exclusión · Rugby masculino · M18 · 2026 · No quiere jugar este año",
      "15/07/2026 · Reincorporación · Rugby masculino · M18 · 2026",
    ]);
  });

  it("el alta y la baja de puesto de un socio quedan; una ficha no socia no", async () => {
    const { almacen } = memoria();
    await registrarAltaPuesto(
      almacen,
      { ...PARTICIPACION, puesto: "manager" },
      RELOJ,
    );
    const sinSocio = await registrarAltaPuesto(
      almacen,
      { ...PARTICIPACION, personaId: null, puesto: "entrenador" },
      RELOJ,
    );
    expect(sinSocio).toEqual({ ok: true });

    await registrarBajaPuesto(
      almacen,
      { ...PARTICIPACION, puesto: "manager" },
      () => "2026-11-01T15:00:00.000Z",
    );

    const ficha = await historialDelSocio(almacen, "s-tomi");
    expect(ficha.staff.map((linea) => linea.texto)).toEqual([
      "12/03/2026 · Alta de puesto · Manager · Rugby masculino · M18 · 2026",
      "01/11/2026 · Baja de puesto · Manager · Rugby masculino · M18 · 2026",
    ]);
    expect(ficha.jugador).toEqual([]);
  });

  it("anotar exclusión y reincorporación no mueve la fila del plantel", async () => {
    const { almacen, puerto, plantel, clave } = memoria();
    await puerto.anotarFila("da-m18-2026", CLUB, "s-tomi");
    await registrarAltaPlantel(almacen, PARTICIPACION, RELOJ);

    const exclusion = await anotarExclusionEnHistorial(
      almacen,
      { ...PARTICIPACION, motivo: "No quiere jugar este año" },
      () => "2026-06-01T15:00:00.000Z",
    );
    expect(exclusion).toEqual({ ok: true });
    expect(plantel.has(clave("da-m18-2026", "s-tomi"))).toBe(true);

    const sinExclusion = await anotarReincorporacionEnHistorial(
      almacen,
      { ...PARTICIPACION, divisionAnioId: "da-m18-2025", anio: 2025 },
      () => "2026-07-15T15:00:00.000Z",
    );
    expect(sinExclusion).toEqual({ ok: false, error: MENSAJE_NO_HAY_EXCLUSION });

    const vuelta = await anotarReincorporacionEnHistorial(
      almacen,
      PARTICIPACION,
      () => "2026-07-15T15:00:00.000Z",
    );
    expect(vuelta).toEqual({ ok: true });
    expect(plantel.has(clave("da-m18-2026", "s-tomi"))).toBe(true);

    const ficha = await historialDelSocio(almacen, "s-tomi");
    expect(ficha.jugador.map((linea) => linea.texto)).toEqual([
      "12/03/2026 · Alta al plantel · Rugby masculino · M18 · 2026",
      "01/06/2026 · Exclusión · Rugby masculino · M18 · 2026 · No quiere jugar este año",
      "15/07/2026 · Reincorporación · Rugby masculino · M18 · 2026",
    ]);
  });
});
