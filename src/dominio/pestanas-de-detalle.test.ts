import { describe, expect, it } from "vitest";
import {
  PESTANAS_DEL_DEPORTE,
  PESTANAS_DEL_TORNEO,
  pestanaPedida,
  pestanasConLink,
} from "./pestanas-de-detalle";

describe("pestañas de un detalle", () => {
  it("abre la que pide la URL", () => {
    expect(pestanaPedida(PESTANAS_DEL_TORNEO, "partidos")).toBe("partidos");
  });

  it("sin pestaña, o con una que no existe, abre la primera", () => {
    expect(pestanaPedida(PESTANAS_DEL_TORNEO, undefined)).toBe("general");
    expect(pestanaPedida(PESTANAS_DEL_DEPORTE, "partidos")).toBe("general");
    expect(pestanaPedida(PESTANAS_DEL_TORNEO, ["equipos", "partidos"])).toBe("general");
  });

  it("la primera es la ruta sola; las demás llevan ?pestana=", () => {
    expect(pestanasConLink(PESTANAS_DEL_DEPORTE, "/super-admin/deportes/1")).toEqual([
      { clave: "general", etiqueta: "General", href: "/super-admin/deportes/1" },
      {
        clave: "posiciones",
        etiqueta: "Posiciones",
        href: "/super-admin/deportes/1?pestana=posiciones",
      },
    ]);
  });

  it("el torneo tiene las cuatro pestañas en orden", () => {
    expect(PESTANAS_DEL_TORNEO.map((pestana) => pestana.etiqueta)).toEqual([
      "General",
      "Puntuación y desempate",
      "Equipos participantes",
      "Partidos",
    ]);
  });
});
