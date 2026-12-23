import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SeccionDePanel } from "./seccion-de-panel";

const APERTURA_DEL_CONTENEDOR = '<div class="flex w-full flex-col gap-6">';

describe("SeccionDePanel", () => {
  it("deja la descripción y el primer bloque como hijos directos del mismo contenedor de 24px", () => {
    const html = renderToStaticMarkup(
      <SeccionDePanel descripcion="El catálogo.">
        <form />
      </SeccionDePanel>,
    );

    expect(html.startsWith(APERTURA_DEL_CONTENEDOR)).toBe(true);
    const antesDelBloque = html.slice(0, html.indexOf("<form>"));
    const abiertos =
      antesDelBloque.split("<div").length - antesDelBloque.split("</div>").length;
    expect(antesDelBloque).toContain("El catálogo.");
    expect(abiertos).toBe(1);
  });

  it("sin descripción ni acción no agrega un encabezado vacío, que sumaría otros 24px", () => {
    const html = renderToStaticMarkup(
      <SeccionDePanel accion={null}>
        <form />
      </SeccionDePanel>,
    );

    expect(html).toBe(`${APERTURA_DEL_CONTENEDOR}<form></form></div>`);
  });

  it("muestra la acción aunque la pantalla no tenga descripción", () => {
    const html = renderToStaticMarkup(
      <SeccionDePanel accion={<button>Nuevo torneo</button>}>
        <form />
      </SeccionDePanel>,
    );

    expect(html).toContain("<button>Nuevo torneo</button>");
  });

  it("pone el detalle debajo de la descripción, dentro del encabezado", () => {
    const html = renderToStaticMarkup(
      <SeccionDePanel descripcion="Quiénes administran." detalle={<p>2 Admins</p>} media={<i />}>
        <form />
      </SeccionDePanel>,
    );

    expect(html.indexOf("<i>")).toBeLessThan(html.indexOf("Quiénes administran."));
    expect(html.indexOf("Quiénes administran.")).toBeLessThan(html.indexOf("2 Admins"));
    expect(html.indexOf("2 Admins")).toBeLessThan(html.indexOf("<form>"));
  });

  it("pone las pestañas de la sección arriba de la descripción", () => {
    const html = renderToStaticMarkup(
      <SeccionDePanel pestanas={<nav />} descripcion="Las sedes del club.">
        <form />
      </SeccionDePanel>,
    );

    expect(html.startsWith(`${APERTURA_DEL_CONTENEDOR}<nav></nav>`)).toBe(true);
    expect(html.indexOf("<nav>")).toBeLessThan(html.indexOf("Las sedes del club."));
  });
});
