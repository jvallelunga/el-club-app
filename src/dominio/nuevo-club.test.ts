import { describe, expect, it } from "vitest";
import {
  BUCKET_ESCUDOS,
  ESCUDO_TAMANIO_MAX,
  coloresParaGuardar,
  primerError,
  rutaEscudo,
  rutaEscudoObsoleta,
  urlEscudoPublico,
  validarArchivoEscudo,
  validarDatosNuevoClub,
  validarSlug,
} from "./nuevo-club";

describe("validarSlug", () => {
  it("acepta identificadores en minúsculas con guiones internos", () => {
    expect(validarSlug("club-de-ejemplo")).toBeNull();
    expect(validarSlug("abc")).toBeNull();
  });

  it("rechaza vacío, mayúsculas, espacios y guiones al borde", () => {
    expect(validarSlug("")).toMatch(/identificador/i);
    expect(validarSlug("Club-Ejemplo")).toMatch(/minúsculas/);
    expect(validarSlug("-club")).toMatch(/guiones/);
    expect(validarSlug("club-")).toMatch(/guiones/);
    expect(validarSlug("club ejemplo")).toMatch(/guiones/);
  });
});

describe("validarDatosNuevoClub", () => {
  const base = {
    nombre: "Club de ejemplo",
    slug: "club-de-ejemplo",
    slugManual: true,
    marca: "#1f4b3a",
    secundario: "",
    dominioBase: "",
  };

  it("acepta un alta mínima válida", () => {
    expect(validarDatosNuevoClub(base)).toEqual({});
  });

  it("pide el nombre y un identificador válido", () => {
    const errores = validarDatosNuevoClub({
      ...base,
      nombre: "   ",
      slug: "",
      slugManual: true,
    });
    expect(errores.nombre).toMatch(/nombre/i);
    expect(errores.slug).toMatch(/identificador/i);
  });

  it("arma el identificador desde el nombre si no se editó a mano", () => {
    expect(
      validarDatosNuevoClub({
        ...base,
        slug: "",
        slugManual: false,
      }),
    ).toEqual({});
  });

  it("exige un HEX en el color principal", () => {
    const errores = validarDatosNuevoClub({
      ...base,
      marca: "verde",
    });
    expect(errores.marca).toMatch(/hexadecimal/);
  });

  it("acepta el secundario vacío y rechaza un HEX inválido", () => {
    expect(validarDatosNuevoClub({ ...base, secundario: "" })).toEqual({});
    const errores = validarDatosNuevoClub({
      ...base,
      secundario: "naranja",
    });
    expect(errores.secundario).toMatch(/hexadecimal/);
  });

  it("reusa la validación del dominio base", () => {
    const errores = validarDatosNuevoClub({
      ...base,
      dominioBase: "www.ejemplo.com",
    });
    expect(errores.dominioBase).toMatch(/www/i);
  });

  it("devuelve el primer mensaje útil", () => {
    expect(primerError({ nombre: "Escribí el nombre del club." })).toBe(
      "Escribí el nombre del club.",
    );
  });
});

describe("coloresParaGuardar", () => {
  it("normaliza el principal y deja null el secundario vacío", () => {
    expect(coloresParaGuardar("#1F4B3A", "")).toEqual({
      colorPrincipal: "#1f4b3a",
      color2: null,
      colorPrincipalOscuro: null,
      color2Oscuro: null,
      modoColor: "libre",
    });
  });

  it("guarda el secundario solo si es un HEX válido", () => {
    expect(coloresParaGuardar("#1f4b3a", "#C47A2C")).toEqual({
      colorPrincipal: "#1f4b3a",
      color2: "#c47a2c",
      colorPrincipalOscuro: null,
      color2Oscuro: null,
      modoColor: "libre",
    });
  });

  it("guarda colores distintos para el modo oscuro y el modo fijo", () => {
    expect(
      coloresParaGuardar("#1f4b3a", "", {
        mismosColores: false,
        marcaOscuro: "#7DCEA0",
        secundarioOscuro: "#E0C36A",
        modoColor: "fijo-oscuro",
      }),
    ).toEqual({
      colorPrincipal: "#1f4b3a",
      color2: null,
      colorPrincipalOscuro: "#7dcea0",
      color2Oscuro: "#e0c36a",
      modoColor: "fijo-oscuro",
    });
  });
});

describe("escudo", () => {
  it("acepta tipos y tamaños válidos", () => {
    expect(validarArchivoEscudo("image/png", 1024)).toBeNull();
    expect(validarArchivoEscudo("image/svg+xml", 1024)).toMatch(/PNG/);
    expect(
      validarArchivoEscudo("image/png", ESCUDO_TAMANIO_MAX + 1),
    ).toMatch(/2 MB/);
  });

  it("arma la ruta y la URL pública del bucket", () => {
    expect(rutaEscudo("abc-id", "image/png")).toBe("abc-id/escudo.png");
    expect(
      urlEscudoPublico("https://ejemplo.supabase.co/", "abc-id/escudo.png"),
    ).toBe(
      "https://ejemplo.supabase.co/storage/v1/object/public/escudos/abc-id/escudo.png",
    );
    expect(urlEscudoPublico("https://ejemplo.supabase.co", null)).toBeNull();
    expect(BUCKET_ESCUDOS).toBe("escudos");
  });
});

describe("rutaEscudoObsoleta", () => {
  it("no borra nada si no había escudo o si la ruta no cambia", () => {
    expect(rutaEscudoObsoleta(null, "abc/escudo.jpg")).toBeNull();
    expect(rutaEscudoObsoleta(undefined, "abc/escudo.jpg")).toBeNull();
    expect(rutaEscudoObsoleta("abc/escudo.jpg", "abc/escudo.jpg")).toBeNull();
  });

  it("devuelve la ruta anterior si el archivo nuevo va a otra extensión", () => {
    expect(rutaEscudoObsoleta("abc/escudo.jpg", "abc/escudo.png")).toBe(
      "abc/escudo.jpg",
    );
  });
});
