import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import {
  BODY_ACCION_MAX,
  BUCKET_FOTOS_SOCIOS,
  FOTO_TAMANIO_MAX,
  fotoParaMostrar,
  fotosFirmadas,
  inicialesDelSocio,
  rutaFotoSocio,
  validarAltaSocio,
  validarArchivoFoto,
} from "./socios";

const valida = {
  nombre: "Ana",
  apellido: "López",
  documento: "30111222",
  nacimiento: "1994-03-12",
  sexo: "F" as const,
};

describe("validarAltaSocio", () => {
  it("pide el nombre", () => {
    expect(validarAltaSocio({ ...valida, nombre: "   " }, []).nombre).toBe(
      "Poné el nombre.",
    );
  });

  it("pide el apellido, el documento y el sexo", () => {
    const errores = validarAltaSocio(
      { ...valida, apellido: "", documento: "  ", sexo: "" },
      [],
    );
    expect(errores.apellido).toBe("Poné el apellido.");
    expect(errores.documento).toBe("Poné el documento.");
    expect(errores.sexo).toBe("Elegí masculino o femenino.");
  });

  it("pide una fecha de nacimiento que no sea futura", () => {
    expect(validarAltaSocio({ ...valida, nacimiento: "" }, []).nacimiento).toBe(
      "Poné la fecha de nacimiento.",
    );
    expect(
      validarAltaSocio({ ...valida, nacimiento: "2999-01-01" }, []).nacimiento,
    ).toBe("La fecha no puede ser futura.");
  });

  it("rechaza un documento que el club ya tiene", () => {
    expect(validarAltaSocio(valida, ["30111222"]).documento).toBe(
      "Ya hay una persona con ese documento.",
    );
  });

  it("acepta un alta completa con documento nuevo", () => {
    expect(validarAltaSocio(valida, ["99999999"])).toEqual({});
  });

  it("al editar, deja el documento actual del mismo socio", () => {
    expect(validarAltaSocio(valida, ["30111222", "99999999"], "30111222")).toEqual(
      {},
    );
  });

  it("al editar, rechaza el documento de otro socio", () => {
    expect(
      validarAltaSocio(valida, ["30111222", "99999999"], "99999999").documento,
    ).toBe("Ya hay una persona con ese documento.");
  });
});

describe("inicialesDelSocio", () => {
  it("toma la primera letra del nombre y del apellido", () => {
    expect(inicialesDelSocio("Camila", "Ruiz")).toBe("CR");
  });

  it("usa un signo si todavía no hay nombre", () => {
    expect(inicialesDelSocio("  ", "")).toBe("?");
  });
});

describe("foto del socio", () => {
  it("vive en el bucket privado y la ruta arranca con el club", () => {
    expect(BUCKET_FOTOS_SOCIOS).toBe("fotos-socios");
    expect(rutaFotoSocio("club-1", "socio-1", "image/jpeg")).toBe("club-1/socio-1.jpg");
  });

  it("deja la planilla en pie si una firma falla", () => {
    const firmas = fotosFirmadas([
      { path: "a/1.jpg", signedUrl: "https://firmada" },
      { path: "a/2.jpg", signedUrl: null },
      { path: null, signedUrl: "https://sin-ruta" },
    ]);
    expect(fotoParaMostrar(null, firmas)).toEqual({
      fotoUrl: null,
      fotoNoSePudoMostrar: false,
    });
    expect(fotoParaMostrar("a/1.jpg", firmas)).toEqual({
      fotoUrl: "https://firmada",
      fotoNoSePudoMostrar: false,
    });
    expect(fotoParaMostrar("a/2.jpg", firmas)).toEqual({
      fotoUrl: null,
      fotoNoSePudoMostrar: true,
    });
  });

  it("el body de una acción alcanza para una foto de 2 MB", () => {
    expect(BODY_ACCION_MAX).toBeGreaterThan(FOTO_TAMANIO_MAX);
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe(BODY_ACCION_MAX);
  });

  it("acepta PNG, JPG, WebP o GIF de hasta 2 MB", () => {
    expect(validarArchivoFoto("image/png", 1024)).toBeNull();
    expect(validarArchivoFoto("text/plain", 1024)).toBe(
      "La foto tiene que ser PNG, JPG, WebP o GIF.",
    );
    expect(validarArchivoFoto("image/png", 2 * 1024 * 1024 + 1)).toBe(
      "La foto no puede pesar más de 2 MB.",
    );
  });
});
