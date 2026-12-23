import { describe, expect, it } from "vitest";
import { SECCIONES_FICHA } from "./personas";
import {
  consultaDePersonas,
  leerVistaPersonas,
  rutaPersonas,
  seccionDeLaFicha,
} from "./vista-personas";

const leer = (consulta: string) => leerVistaPersonas(new URLSearchParams(consulta));

describe("leerVistaPersonas", () => {
  it("sin parámetros no filtra nada", () => {
    expect(leer("")).toEqual({
      deporteId: null,
      divisionId: null,
      rol: null,
      vinculo: "todas",
      lesion: null,
      personaId: null,
      seccion: null,
    });
  });

  it("combina los filtros, la persona y la pestaña de la ficha", () => {
    expect(
      leer("deporte=rugby&division=m17&rol=Jugador&vinculo=con&lesion=reposo_total&persona=p1&ficha=lesiones"),
    ).toEqual({
      deporteId: "rugby",
      divisionId: "m17",
      rol: "Jugador",
      vinculo: "con",
      lesion: "reposo_total",
      personaId: "p1",
      seccion: "Lesiones",
    });
  });

  it("ignora los valores que no existen", () => {
    expect(leer("vinculo=otro&lesion=alta&ficha=nada")).toEqual(leer(""));
  });
});

describe("rutaPersonas", () => {
  it("arma los links que abren Personas ya filtrada", () => {
    expect(rutaPersonas("club-norte")).toBe("/c/club-norte/personas");
    expect(rutaPersonas("club-norte", { deporteId: "rugby" })).toBe(
      "/c/club-norte/personas?deporte=rugby",
    );
    expect(rutaPersonas("club-norte", { lesion: "activas" })).toBe(
      "/c/club-norte/personas?lesion=activas",
    );
    expect(rutaPersonas("club-norte", { personaId: "p1", seccion: "Lesiones" })).toBe(
      "/c/club-norte/personas?persona=p1&ficha=lesiones",
    );
  });

  it("lo que escribe se vuelve a leer igual", () => {
    for (const seccion of SECCIONES_FICHA) {
      const vista = { ...leer("deporte=rugby&vinculo=sin&lesion=diferenciado"), seccion };
      expect(leer(consultaDePersonas(vista))).toEqual(vista);
    }
  });
});

describe("seccionDeLaFicha", () => {
  it("abre Datos, o Lesiones con el filtro de lesión", () => {
    expect(seccionDeLaFicha({ seccion: null, lesion: null }, SECCIONES_FICHA)).toBe("Datos");
    expect(seccionDeLaFicha({ seccion: null, lesion: "activas" }, SECCIONES_FICHA)).toBe("Lesiones");
    expect(seccionDeLaFicha({ seccion: "Roles", lesion: "activas" }, SECCIONES_FICHA)).toBe("Roles");
  });

  it("no abre una pestaña que el usuario no ve", () => {
    expect(seccionDeLaFicha({ seccion: "Lesiones", lesion: null }, ["Datos", "Roles"])).toBe("Datos");
  });
});
