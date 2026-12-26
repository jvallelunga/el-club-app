import { describe, expect, it } from "vitest";
import { huella, huellaDeFormulario, saleDeLaPantalla } from "./cambios-sin-guardar";

describe("huella", () => {
  it("cambia con un cambio real y vuelve a ser la misma al revertirlo", () => {
    const guardado = huella({ nombre: "Club Ejemplo", redes: [{ red: "x", valor: "@club" }] });

    expect(huella({ nombre: "Club Ejemplo 2", redes: [{ red: "x", valor: "@club" }] })).not.toBe(
      guardado,
    );
    expect(huella({ nombre: "Club Ejemplo", redes: [{ red: "x", valor: "@club" }] })).toBe(guardado);
  });

  it("no cuenta como cambio los espacios de los costados, que no se guardan", () => {
    expect(huella({ nombre: " Club Ejemplo " })).toBe(huella({ nombre: "Club Ejemplo" }));
  });

  it("un campo vacío es lo mismo como texto vacío, null o sin cargar", () => {
    expect(huella({ web: "" })).toBe(huella({ web: null }));
    expect(huella({ web: "" })).toBe(huella({ web: undefined }));
    expect(huella({ desde: 12, hasta: undefined })).toBe(huella({ desde: 12 }));
  });

  it("no importa en qué orden se cargaron los campos", () => {
    expect(huella({ desde: 12, hasta: 15 })).toBe(huella({ hasta: 15, desde: 12 }));
  });

  it("no confunde un campo vacío con una casilla sin marcar o un cero", () => {
    expect(huella({ valor: false })).not.toBe(huella({ valor: "" }));
    expect(huella({ valor: 0 })).not.toBe(huella({ valor: "" }));
  });

  it("cambiar el orden de una lista es un cambio", () => {
    expect(huella(["instagram", "x"])).not.toBe(huella(["x", "instagram"]));
  });

  it("distingue los archivos elegidos", () => {
    const escudo = new File(["uno"], "escudo.png", { lastModified: 1 });
    const otro = new File(["otro"], "escudo.png", { lastModified: 2 });

    expect(huella({ escudo })).not.toBe(huella({ escudo: null }));
    expect(huella({ escudo })).not.toBe(huella({ escudo: otro }));
  });
});

describe("huellaDeFormulario", () => {
  function formulario(campos: [string, string | File][]) {
    const datos = new FormData();
    for (const [clave, valor] of campos) datos.append(clave, valor);
    return datos;
  }

  it("compara los campos, también los que se repiten", () => {
    const guardado = huellaDeFormulario(formulario([["dia", "1"], ["dia", "3"]]));

    expect(huellaDeFormulario(formulario([["dia", "1"], ["dia", "3"]]))).toBe(guardado);
    expect(huellaDeFormulario(formulario([["dia", "1"]]))).not.toBe(guardado);
  });

  it("un campo de archivo sin elegir no es un cambio", () => {
    const sinElegir = formulario([["logo", new File([], "", { lastModified: 1 })]]);
    const tampoco = formulario([["logo", new File([], "", { lastModified: 2 })]]);

    expect(huellaDeFormulario(sinElegir)).toBe(huellaDeFormulario(tampoco));
  });
});

describe("saleDeLaPantalla", () => {
  const actual = "https://app.ejemplo/super-admin/deportes/1?pestana=general";

  it.each([
    ["otra ruta", "/super-admin/clubes"],
    ["otra pestaña de la misma pantalla", "/super-admin/deportes/1?pestana=posiciones"],
    ["la pantalla sin parámetros", "/super-admin/deportes/1"],
  ])("sale a %s", (_caso, destino) => {
    expect(saleDeLaPantalla(actual, destino)).toBe(true);
  });

  it.each([
    ["el mismo lugar", "/super-admin/deportes/1?pestana=general"],
    ["un ancla de la pantalla", "#contacto"],
    ["un mail", "mailto:club@ejemplo.com"],
    ["otro sitio, del que avisa el navegador", "https://otro.ejemplo/"],
  ])("no sale con %s", (_caso, destino) => {
    expect(saleDeLaPantalla(actual, destino)).toBe(false);
  });
});
