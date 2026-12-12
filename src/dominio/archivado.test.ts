import { describe, expect, it } from "vitest";
import {
  eventosQueArchivan,
  listasParaElAnioEnCurso,
  resolucionAlRetirar,
  sePuedeArmarElAnio,
  textoAlRetirarDivision,
  textoAlRetirarDeporte,
} from "./archivado";

describe("archivar un deporte del club o una división", () => {
  it("con jugadores, staff o historial se archiva", () => {
    expect(resolucionAlRetirar({ jugadores: 1, staff: 0, eventos: 0 })).toBe("archivar");
    expect(resolucionAlRetirar({ jugadores: 0, staff: 2, eventos: 0 })).toBe("archivar");
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos: 1 })).toBe("archivar");
  });

  it("sin plantel se borra, aunque la división-año exista vacía", () => {
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos: 0 })).toBe("borrar");
  });

  it("después de excluir, reincorporar y quitar, la exclusión cerrada no archiva", () => {
    const eventos = eventosQueArchivan(0, [
      { reincorporadoEn: "2026-07-15T15:00:00.000Z" },
    ]);
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos })).toBe("borrar");
  });

  it("una exclusión que sigue abierta archiva, aunque no quede plantel", () => {
    const eventos = eventosQueArchivan(0, [{ reincorporadoEn: null }]);
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos })).toBe("archivar");
  });

  it("el historial de eventos sigue archivando junto con una exclusión cerrada", () => {
    const eventos = eventosQueArchivan(1, [
      { reincorporadoEn: "2026-07-15T15:00:00.000Z" },
    ]);
    expect(resolucionAlRetirar({ jugadores: 0, staff: 0, eventos })).toBe("archivar");
  });

  it("lo archivado no está en la lista para armar el año en curso", () => {
    const listas = listasParaElAnioEnCurso(
      [
        { id: "m18", archivado: false },
        { id: "charitos", archivado: true },
      ],
      false,
    );
    expect(listas.paraArmar.map((item) => item.id)).toEqual(["m18"]);
    expect(listas.archivados.map((item) => item.id)).toEqual(["charitos"]);
  });

  it("si el deporte del club está archivado, ninguna división se arma", () => {
    const listas = listasParaElAnioEnCurso(
      [
        { id: "m18", archivado: false },
        { id: "charitos", archivado: true },
      ],
      true,
    );
    expect(listas.paraArmar).toEqual([]);
    expect(listas.archivados.map((item) => item.id)).toEqual(["m18", "charitos"]);
  });

  it("un archivado es solo lectura, también en el año en curso; un pasado ya lo era", () => {
    expect(sePuedeArmarElAnio({ anio: 2026, anioEnCurso: 2026, archivado: false })).toBe(true);
    expect(sePuedeArmarElAnio({ anio: 2027, anioEnCurso: 2026, archivado: false })).toBe(true);
    expect(sePuedeArmarElAnio({ anio: 2025, anioEnCurso: 2026, archivado: false })).toBe(false);
    expect(sePuedeArmarElAnio({ anio: 2025, anioEnCurso: 2026, archivado: true })).toBe(false);
    expect(sePuedeArmarElAnio({ anio: 2026, anioEnCurso: 2026, archivado: true })).toBe(false);
  });

  it("el aviso dice archivar si hubo plantel y borrar si no", () => {
    expect(textoAlRetirarDivision(true)).toBe(
      "Se archiva. Deja de aparecer para armar el año en curso. El historial y los años pasados quedan, en solo lectura.",
    );
    expect(textoAlRetirarDivision(false)).toBe(
      "Se borra del todo: nunca tuvo jugadores ni staff.",
    );
    expect(textoAlRetirarDeporte(true)).toBe(
      "Se archiva. Deja de aparecer para armar el año en curso. El historial y los años pasados quedan, en solo lectura.",
    );
    expect(textoAlRetirarDeporte(false)).toBe(
      "Se borra del club: nunca tuvo jugadores ni staff.",
    );
  });
});
