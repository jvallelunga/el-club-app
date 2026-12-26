import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  itemsNav,
  migasDeLaPantalla,
  opcionesSelector,
  RUTAS_SHELL_APP,
  ShellAdmin,
} from "./shell-admin";

const CLUB = {
  slug: "club-de-ejemplo-del-norte",
  nombre: "Club de ejemplo del Norte",
  escudo: null,
  colorPrincipal: null,
  color2: null,
};

describe("itemsNav", () => {
  it("sin club muestra el Panel del Super Admin: Inicio, Clubes, Deportes, Torneos y Roles y permisos", () => {
    expect(
      itemsNav({
        activo: "clubes",
        rutas: RUTAS_SHELL_APP,
      }),
    ).toEqual([
      { etiqueta: "Inicio", href: "/super-admin", activo: false },
      { etiqueta: "Clubes", href: "/super-admin/clubes", activo: true },
      { etiqueta: "Deportes", href: "/super-admin/deportes", activo: false },
      { etiqueta: "Torneos", href: "/super-admin/torneos", activo: false },
      {
        etiqueta: "Roles y permisos",
        href: "/super-admin/roles",
        activo: false,
      },
    ]);
  });

  it("marca Deportes como activo en el catálogo", () => {
    const items = itemsNav({
      activo: "deportes",
      rutas: RUTAS_SHELL_APP,
    });
    expect(items.filter((item) => item.activo).map((item) => item.etiqueta)).toEqual([
      "Deportes",
    ]);
  });

  it("dentro de un club muestra las seis secciones, con Club al pie", () => {
    expect(itemsNav({ club: CLUB, activo: "personas", rutas: RUTAS_SHELL_APP })).toEqual([
      { etiqueta: "Inicio", href: "/c/club-de-ejemplo-del-norte", activo: false },
      { etiqueta: "Deportes", href: "/c/club-de-ejemplo-del-norte/deportes", activo: false },
      {
        etiqueta: "Entrenamiento",
        href: "/c/club-de-ejemplo-del-norte/entrenamiento",
        activo: false,
      },
      { etiqueta: "Torneos", href: "/c/club-de-ejemplo-del-norte/torneos", activo: false },
      { etiqueta: "Personas", href: "/c/club-de-ejemplo-del-norte/personas", activo: true },
      { etiqueta: "Club", href: "/c/club-de-ejemplo-del-norte/club", activo: false, alPie: true },
    ]);
  });

  it("marca los deportes del club como activos, con la etiqueta Deportes", () => {
    const items = itemsNav({
      club: CLUB,
      activo: "deportes-club",
      rutas: RUTAS_SHELL_APP,
    });
    expect(items.filter((item) => item.activo)).toEqual([
      {
        etiqueta: "Deportes",
        href: "/c/club-de-ejemplo-del-norte/deportes",
        activo: true,
      },
    ]);
  });

  it("con secciones filtradas solo lista lo permitido (p. ej. Entrenador)", () => {
    expect(
      itemsNav({
        club: CLUB,
        activo: "deportes-club",
        rutas: RUTAS_SHELL_APP,
        secciones: [{ clave: "inicio" }, { clave: "deportes-club" }],
      }).map((item) => item.etiqueta),
    ).toEqual(["Inicio", "Deportes"]);
  });

  it("una sección con pestañas enlaza a la primera permitida, sin pasar por la redirección", () => {
    const href = `/c/${CLUB.slug}/club/accesos`;
    expect(
      itemsNav({
        club: CLUB,
        activo: "club",
        rutas: RUTAS_SHELL_APP,
        secciones: [{ clave: "club", href }],
      }),
    ).toEqual([{ etiqueta: "Club", href, activo: true, alPie: true }]);
  });
});

const clubDeEjemplo = (n: number) => ({
  slug: `club-${n}`,
  nombre: `Club ${n}`,
  escudo: null,
  colorPrincipal: null,
  color2: null,
});

describe("opcionesSelector", () => {
  it("el Admin de un solo club no tiene selector: tiene un solo panel", () => {
    expect(
      opcionesSelector({
        paneles: { esSuperAdmin: false, clubes: [clubDeEjemplo(1)] },
        clubActual: "club-1",
        rutas: RUTAS_SHELL_APP,
      }),
    ).toBeNull();
  });

  it("al Super Admin en un club le lista su panel y los clubes, con el club actual marcado", () => {
    expect(
      opcionesSelector({
        paneles: { esSuperAdmin: true, clubes: [clubDeEjemplo(1), clubDeEjemplo(2)] },
        clubActual: "club-2",
        rutas: RUTAS_SHELL_APP,
      }),
    ).toEqual({
      panelSuperAdmin: { href: "/super-admin", activo: false },
      clubes: [
        { ...clubDeEjemplo(1), href: "/c/club-1", activo: false },
        { ...clubDeEjemplo(2), href: "/c/club-2", activo: true },
      ],
      conBuscador: false,
    });
  });

  it("en el Panel del Super Admin marca ese panel y ningún club", () => {
    const opciones = opcionesSelector({
      paneles: { esSuperAdmin: true, clubes: [clubDeEjemplo(1)] },
      rutas: RUTAS_SHELL_APP,
    });
    expect(opciones?.panelSuperAdmin).toEqual({ href: "/super-admin", activo: true });
    expect(opciones?.clubes.map((club) => club.activo)).toEqual([false]);
  });

  it("al Admin de varios clubes le lista sus clubes, sin el Panel del Super Admin", () => {
    const opciones = opcionesSelector({
      paneles: { esSuperAdmin: false, clubes: [clubDeEjemplo(1), clubDeEjemplo(2)] },
      clubActual: "club-1",
      rutas: RUTAS_SHELL_APP,
    });
    expect(opciones?.panelSuperAdmin).toBeNull();
    expect(opciones?.clubes.map((club) => [club.slug, club.activo])).toEqual([
      ["club-1", true],
      ["club-2", false],
    ]);
  });

  it("suma el buscador a partir de 8 clubes", () => {
    const conClubes = (cantidad: number) =>
      opcionesSelector({
        paneles: {
          esSuperAdmin: true,
          clubes: Array.from({ length: cantidad }, (_, i) => clubDeEjemplo(i + 1)),
        },
        rutas: RUTAS_SHELL_APP,
      })?.conBuscador;
    expect(conClubes(7)).toBe(false);
    expect(conClubes(8)).toBe(true);
  });
});

describe("migasDeLaPantalla", () => {
  it("en una sección del menú no hay camino", () => {
    expect(
      migasDeLaPantalla({ activo: "clubes", rutas: RUTAS_SHELL_APP }),
    ).toEqual([]);
    expect(
      migasDeLaPantalla({
        club: CLUB,
        activo: "club",
        atras: { href: `/c/${CLUB.slug}` },
        rutas: RUTAS_SHELL_APP,
      }),
    ).toEqual([]);
  });

  it("en una pantalla de adentro, el camino empieza en su sección", () => {
    expect(
      migasDeLaPantalla({
        activo: "clubes",
        atras: { href: "/super-admin/clubes" },
        rutas: RUTAS_SHELL_APP,
      }),
    ).toEqual([{ etiqueta: "Clubes", href: "/super-admin/clubes" }]);
  });

  it("suma los niveles intermedios después de la sección", () => {
    const sedes = { etiqueta: "Sedes", href: `/c/${CLUB.slug}/club/sedes` };
    const sede = { etiqueta: "Sede Norte", href: `/c/${CLUB.slug}/club/sedes/1` };
    expect(
      migasDeLaPantalla({
        club: CLUB,
        activo: "club",
        atras: { href: sede.href },
        camino: [sedes, sede],
        rutas: RUTAS_SHELL_APP,
      }),
    ).toEqual([{ etiqueta: "Club", href: `/c/${CLUB.slug}/club` }, sedes, sede]);
  });

  it("no enlaza una sección que los permisos no muestran en el menú", () => {
    expect(
      migasDeLaPantalla({
        club: CLUB,
        activo: "torneos",
        atras: { href: `/c/${CLUB.slug}/torneos` },
        rutas: RUTAS_SHELL_APP,
        secciones: [{ clave: "inicio" }],
      }),
    ).toEqual([]);
  });
});

describe("ShellAdmin, acciones de una lista en el celular", () => {
  const BARRA = '<div role="group" aria-label="Acciones"';

  function html(props: Partial<ComponentProps<typeof ShellAdmin>>) {
    return renderToStaticMarkup(
      <ShellAdmin titulo="Clubes" paneles={{ esSuperAdmin: true, clubes: [] }} {...props}>
        <p>Contenido</p>
      </ShellAdmin>,
    );
  }

  it("van en la barra de abajo y no en la de arriba", () => {
    const pantalla = html({ accion: <button>Crear club</button> });
    const topBarDelCelular = pantalla.slice(0, pantalla.indexOf("</header>"));

    expect(topBarDelCelular).not.toContain("Crear club");
    expect(pantalla.slice(pantalla.indexOf(BARRA))).toContain("<button>Crear club</button>");
  });

  it("sin acciones no hay barra", () => {
    expect(html({})).not.toContain(BARRA);
  });

  it("si abajo va un formulario, las acciones no lo tapan", () => {
    expect(
      html({ accion: <button>Agregar instalación</button>, barraAcciones: <button>Guardar</button> }),
    ).not.toContain(BARRA);
    expect(html({ accion: <button>Agregar instalación</button>, accionEnSeccion: true })).not.toContain(
      BARRA,
    );
  });
});
