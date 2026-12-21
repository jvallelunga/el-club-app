import { describe, expect, it } from "vitest";
import {
  clubNoAfiliadoEditablePor,
  clubNoAfiliadoEnPicker,
  clubNoAfiliadoVisiblePara,
  fusionarClubNoAfiliado,
  rivalExternoParaGuardar,
  validarRivalExterno,
  type ClubNoAfiliadoParaFusion,
  type RivalExternoInput,
} from "./rival-externo";

function input(parcial: Partial<RivalExternoInput> = {}): RivalExternoInput {
  return {
    nombre: "Once Unidos",
    colorPrincipal: "",
    color2: "",
    telefono: "",
    email: "",
    direccion: "",
    web: "",
    ubicacion: "",
    redes: [],
    sedes: [],
    deporteIds: [],
    ...parcial,
  };
}

describe("club no afiliado", () => {
  it("alcanza con el nombre", () => {
    expect(validarRivalExterno(input())).toEqual({});
    expect(rivalExternoParaGuardar(input())).toMatchObject({
      nombre: "Once Unidos",
      color_principal: null,
      color_2: null,
      telefono: null,
      email: null,
      direccion: null,
      web: null,
      ubicacion: null,
      redes: [],
      sedes: [],
      deporteIds: [],
    });
  });

  it("pide el nombre", () => {
    expect(validarRivalExterno(input({ nombre: "  " })).nombre).toBe(
      "Poné el nombre del club.",
    );
  });

  it("acepta dos colores en hexadecimal y rechaza uno que no lo es", () => {
    expect(
      validarRivalExterno(
        input({ colorPrincipal: "#1D4ED8", color2: "#fff" }),
      ),
    ).toEqual({});
    expect(
      rivalExternoParaGuardar(
        input({ colorPrincipal: "#1D4ED8", color2: "#fff" }),
      ),
    ).toMatchObject({
      color_principal: "#1d4ed8",
      color_2: "#ffffff",
    });
    expect(
      validarRivalExterno(input({ colorPrincipal: "azul" })).colorPrincipal,
    ).toBe("El color tiene que ser un hexadecimal, por ejemplo #1d4ed8.");
  });

  it("una sede necesita nombre y puede llevar dirección y link de Maps", () => {
    expect(
      validarRivalExterno(
        input({
          sedes: [{ nombre: "", direccion: "Ruta 226", mapsUrl: "" }],
        }),
      ).sedes,
    ).toBe("Cada sede necesita un nombre.");
    expect(
      rivalExternoParaGuardar(
        input({
          sedes: [
            {
              nombre: " Predio ",
              direccion: " Ruta 226 ",
              mapsUrl: " https://maps.google.com/?q=predio ",
            },
          ],
        }),
      ).sedes,
    ).toEqual([
      {
        nombre: "Predio",
        direccion: "Ruta 226",
        maps_url: "https://maps.google.com/?q=predio",
      },
    ]);
  });

  it("guarda la ubicación y los deportes elegidos", () => {
    expect(
      rivalExternoParaGuardar(
        input({
          ubicacion: " https://maps.google.com/?q=club ",
          deporteIds: ["rugby", "hockey", "rugby"],
        }),
      ),
    ).toMatchObject({
      ubicacion: "https://maps.google.com/?q=club",
      deporteIds: ["rugby", "hockey"],
    });
  });
});

describe("quién ve y edita un club no afiliado", () => {
  const propuesto = {
    estado: "propuesto" as const,
    creadoPorClubId: "club-a",
  };
  const aprobado = {
    estado: "aprobado" as const,
    creadoPorClubId: "club-a",
  };
  const descartado = {
    estado: "descartado" as const,
    creadoPorClubId: "club-a",
  };

  it("un propuesto lo ven el club que lo creó y el Super Admin", () => {
    expect(
      clubNoAfiliadoVisiblePara(propuesto, {
        esSuperAdmin: true,
        clubId: null,
      }),
    ).toBe(true);
    expect(
      clubNoAfiliadoVisiblePara(propuesto, {
        esSuperAdmin: false,
        clubId: "club-a",
      }),
    ).toBe(true);
    expect(
      clubNoAfiliadoVisiblePara(propuesto, {
        esSuperAdmin: false,
        clubId: "club-b",
      }),
    ).toBe(false);
  });

  it("un aprobado lo ve cualquier club", () => {
    expect(
      clubNoAfiliadoVisiblePara(aprobado, {
        esSuperAdmin: false,
        clubId: "club-b",
      }),
    ).toBe(true);
  });

  it("un descartado lo ve el club que lo creó y no el Super Admin", () => {
    expect(
      clubNoAfiliadoVisiblePara(descartado, {
        esSuperAdmin: true,
        clubId: null,
      }),
    ).toBe(false);
    expect(
      clubNoAfiliadoVisiblePara(descartado, {
        esSuperAdmin: false,
        clubId: "club-a",
      }),
    ).toBe(true);
  });

  it("el club edita el propuesto y el descartado propios; el aprobado solo el Super Admin", () => {
    expect(
      clubNoAfiliadoEditablePor(propuesto, {
        esSuperAdmin: false,
        clubId: "club-a",
      }),
    ).toBe(true);
    expect(
      clubNoAfiliadoEditablePor(aprobado, {
        esSuperAdmin: false,
        clubId: "club-a",
      }),
    ).toBe(false);
    expect(
      clubNoAfiliadoEditablePor(aprobado, {
        esSuperAdmin: true,
        clubId: null,
      }),
    ).toBe(true);
    expect(
      clubNoAfiliadoEditablePor(descartado, {
        esSuperAdmin: false,
        clubId: "club-a",
      }),
    ).toBe(true);
    expect(
      clubNoAfiliadoEditablePor(descartado, {
        esSuperAdmin: true,
        clubId: null,
      }),
    ).toBe(false);
  });
});

describe("picker de clubes no afiliados del torneo", () => {
  it("muestra aprobados con el deporte, y propuestos o descartados del propio club", () => {
    expect(
      clubNoAfiliadoEnPicker(
        {
          estado: "aprobado",
          creadoPorClubId: "otro",
          deporteIds: ["rugby"],
        },
        { deporteId: "rugby", clubCreadorId: "club-a" },
      ),
    ).toBe(true);
    expect(
      clubNoAfiliadoEnPicker(
        {
          estado: "propuesto",
          creadoPorClubId: "club-a",
          deporteIds: ["rugby"],
        },
        { deporteId: "rugby", clubCreadorId: "club-a" },
      ),
    ).toBe(true);
    expect(
      clubNoAfiliadoEnPicker(
        {
          estado: "propuesto",
          creadoPorClubId: "otro",
          deporteIds: ["rugby"],
        },
        { deporteId: "rugby", clubCreadorId: "club-a" },
      ),
    ).toBe(false);
    expect(
      clubNoAfiliadoEnPicker(
        {
          estado: "aprobado",
          creadoPorClubId: null,
          deporteIds: ["hockey"],
        },
        { deporteId: "rugby", clubCreadorId: "club-a" },
      ),
    ).toBe(false);
    expect(
      clubNoAfiliadoEnPicker(
        {
          estado: "propuesto",
          creadoPorClubId: "club-a",
          deporteIds: ["rugby"],
        },
        { deporteId: "rugby", clubCreadorId: null },
      ),
    ).toBe(false);
  });
});

describe("fusión de un propuesto", () => {
  const propuesto: ClubNoAfiliadoParaFusion = {
    nombre: "Once Unidos propuesto",
    logoRuta: "p/logo.png",
    colorPrincipal: "#111111",
    color2: null,
    telefono: "111",
    email: null,
    direccion: "Calle 1",
    web: null,
    ubicacion: "https://maps.google.com/?q=p",
    redes: [{ red: "instagram", etiqueta: "", valor: "once" }],
    sedes: [{ nombre: "Predio P", direccion: "", mapsUrl: "" }],
    deporteIds: ["rugby"],
  };
  const existente: ClubNoAfiliadoParaFusion = {
    nombre: "Once Unidos",
    logoRuta: "e/logo.png",
    colorPrincipal: "#222222",
    color2: "#ffffff",
    telefono: null,
    email: "club@ejemplo.test",
    direccion: null,
    web: "https://once.ejemplo",
    ubicacion: null,
    redes: [{ red: "facebook", etiqueta: "", valor: "onceunidos" }],
    sedes: [{ nombre: "Predio E", direccion: "Ruta 226", mapsUrl: "" }],
    deporteIds: ["hockey"],
  };

  it("toma cada dato del lado elegido, también los deportes", () => {
    expect(
      fusionarClubNoAfiliado(propuesto, existente, {
        nombre: "existente",
        logo: "propuesto",
        colorPrincipal: "existente",
        color2: "existente",
        telefono: "propuesto",
        email: "existente",
        direccion: "propuesto",
        web: "existente",
        ubicacion: "propuesto",
        redes: "existente",
        sedes: "propuesto",
        deportes: "existente",
      }),
    ).toEqual({
      nombre: "Once Unidos",
      logoRuta: "p/logo.png",
      colorPrincipal: "#222222",
      color2: "#ffffff",
      telefono: "111",
      email: "club@ejemplo.test",
      direccion: "Calle 1",
      web: "https://once.ejemplo",
      ubicacion: "https://maps.google.com/?q=p",
      redes: [{ red: "facebook", etiqueta: "", valor: "onceunidos" }],
      sedes: [{ nombre: "Predio P", direccion: "", mapsUrl: "" }],
      deporteIds: ["hockey"],
    });
  });
});
