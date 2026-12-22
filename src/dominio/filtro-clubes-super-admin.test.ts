import { describe, expect, it } from "vitest";
import {
  clubesDelListado,
  contarClubes,
  esFiltroClubesSuperAdmin,
  filtroMuestraEliminados,
  FILTROS_CLUBES_SUPER_ADMIN,
} from "./filtro-clubes-super-admin";

describe("clubesDelListado", () => {
  it("Todos junta afiliados, no afiliados y propuestos en orden alfabético", () => {
    const listado = clubesDelListado(
      [{ nombre: "Sportivo Norte" }, { nombre: "Atlético Sur" }],
      [
        { nombre: "Once Unidos", estado: "aprobado" },
        { nombre: "Club del Valle", estado: "propuesto" },
      ],
      "todos",
    );

    expect(listado.map(({ tipo, club }) => [club.nombre, tipo])).toEqual([
      ["Atlético Sur", "afiliado"],
      ["Club del Valle", "no-afiliado"],
      ["Once Unidos", "no-afiliado"],
      ["Sportivo Norte", "afiliado"],
    ]);
  });

  it("ordena sin distinguir mayúsculas ni acentos, con la ñ después de la n", () => {
    const listado = clubesDelListado(
      [{ nombre: "Ñandú" }, { nombre: "olimpia" }, { nombre: "Águilas" }],
      [
        { nombre: "Nueva Era", estado: "aprobado" },
        { nombre: "atlanta", estado: "aprobado" },
      ],
      "todos",
    );

    expect(listado.map(({ club }) => club.nombre)).toEqual([
      "Águilas",
      "atlanta",
      "Nueva Era",
      "Ñandú",
      "olimpia",
    ]);
  });

  it("cada filtro deja solo lo suyo, y No afiliados no trae los propuestos", () => {
    const afiliados = [{ nombre: "Atlético Sur" }];
    const noAfiliados = [
      { nombre: "Once Unidos", estado: "aprobado" as const },
      { nombre: "Club del Valle", estado: "propuesto" as const },
    ];
    const nombres = (filtro: "afiliados" | "no-afiliados" | "propuestos") =>
      clubesDelListado(afiliados, noAfiliados, filtro).map(({ club }) => club.nombre);

    expect(nombres("afiliados")).toEqual(["Atlético Sur"]);
    expect(nombres("no-afiliados")).toEqual(["Once Unidos"]);
    expect(nombres("propuestos")).toEqual(["Club del Valle"]);
  });

  it("un club descartado no aparece en ningún filtro", () => {
    const descartado = [{ nombre: "Los Pumas", estado: "descartado" as const }];

    for (const filtro of FILTROS_CLUBES_SUPER_ADMIN) {
      expect(clubesDelListado([], descartado, filtro)).toEqual([]);
    }
  });
});

describe("filtroMuestraEliminados", () => {
  it("los eliminados son afiliados: se ofrecen solo con Todos y Afiliados", () => {
    expect(FILTROS_CLUBES_SUPER_ADMIN.filter(filtroMuestraEliminados)).toEqual([
      "todos",
      "afiliados",
    ]);
  });
});

describe("contarClubes", () => {
  it("cuenta afiliados, no afiliados aprobados y propuestos", () => {
    const conteo = contarClubes(
      [{ nombre: "Atlético Sur" }, { nombre: "Sportivo Norte" }],
      [
        { estado: "aprobado" },
        { estado: "aprobado" },
        { estado: "aprobado" },
        { estado: "propuesto" },
        { estado: "descartado" },
      ],
    );

    expect(conteo).toEqual({ afiliados: 2, noAfiliados: 3, propuestos: 1 });
  });
});

describe("esFiltroClubesSuperAdmin", () => {
  it("rechaza un valor que no es del filtro", () => {
    expect(esFiltroClubesSuperAdmin("todos")).toBe(true);
    expect(esFiltroClubesSuperAdmin("eliminados")).toBe(false);
  });
});
