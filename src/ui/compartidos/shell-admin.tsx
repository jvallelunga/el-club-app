import Link from "next/link";
import { ChevronLeft, LogOut } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { cn } from "@/lib/utils";
import { EscudoClub, type ClubConEscudo } from "./escudo-club";
import { BotonSalir, EnlaceSalir } from "./boton-salir";
import { LogoElClub } from "@/ui/marca/logo-el-club";
import type { ClubDelSelector, PanelesSesion } from "@/dominio/permisos";
import type { SeccionNavClub } from "@/dominio/permisos-efectivos";
import { MenuMovil } from "./menu-movil";
import { SelectorPanel } from "./selector-panel";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { SelectorTemaSiCorresponde } from "@/ui/fundamentos/selector-tema-club";

export type ActivoShell =
  | "clubes"
  | "deportes"
  | "roles"
  | "inicio"
  | "club"
  | "sedes"
  | "deportes-club"
  | "torneos"
  | "contenidos"
  | "planes"
  | "rutinas"
  | "personas"
  | "lesiones"
  | "admins";

export type RutasShell = {
  inicioClub: (slug: string) => string;
  superAdmin: string;
  clubes: string;
  deportes: string;
  torneos: string;
  roles: string;
  club: (slug: string) => string;
  sedes: (slug: string) => string;
  deportesClub: (slug: string) => string;
  torneosClub: (slug: string) => string;
  contenidos: (slug: string) => string;
  planes: (slug: string) => string;
  rutinas: (slug: string) => string;
  personas: (slug: string) => string;
  lesiones: (slug: string) => string;
  admins: (slug: string) => string;
};

export const RUTAS_SHELL_APP: RutasShell = {
  inicioClub: (slug) => `/c/${slug}`,
  superAdmin: "/super-admin",
  clubes: "/super-admin/clubes",
  deportes: "/super-admin/deportes",
  torneos: "/super-admin/torneos",
  roles: "/super-admin/roles",
  club: (slug) => `/c/${slug}/club`,
  sedes: (slug) => `/c/${slug}/sedes`,
  deportesClub: (slug) => `/c/${slug}/deportes`,
  torneosClub: (slug) => `/c/${slug}/torneos`,
  contenidos: (slug) => `/c/${slug}/contenidos`,
  planes: (slug) => `/c/${slug}/planes`,
  rutinas: (slug) => `/c/${slug}/rutinas`,
  personas: (slug) => `/c/${slug}/personas`,
  lesiones: (slug) => `/c/${slug}/lesiones`,
  admins: (slug) => `/c/${slug}/admins`,
};

/** El nombre del Panel del Super Admin, como lo muestran la cabecera y el selector. */
export const NOMBRE_PANEL_SUPER_ADMIN = "Panel del Super Admin";

/** Cabeceras de escritorio (sidebar y barra superior): misma altura fija para que el borde inferior quede alineado. */
const CABECERA_ESCRITORIO =
  "flex h-[72px] shrink-0 items-center border-b border-border";

export type ItemNav = {
  etiqueta: string;
  href: string;
  activo: boolean;
};

/**
 * El menú del panel en el que se está: con club, el Panel del club (igual
 * para su Admin y para el Super Admin); sin club, el Panel del Super Admin.
 * `secciones` acota el menú del club a lo que permiten los permisos efectivos.
 */
export function itemsNav({
  club,
  activo,
  rutas,
  secciones,
}: {
  club?: { slug: string };
  activo?: ActivoShell;
  rutas: RutasShell;
  secciones?: readonly SeccionNavClub[];
}): ItemNav[] {
  const item = (etiqueta: string, href: string, clave: ActivoShell): ItemNav => ({
    etiqueta,
    href,
    activo: activo === clave,
  });

  if (!club) {
    return [
      item("Inicio", rutas.superAdmin, "inicio"),
      item("Clubes", rutas.clubes, "clubes"),
      item("Deportes", rutas.deportes, "deportes"),
      item("Torneos", rutas.torneos, "torneos"),
      item("Roles y permisos", rutas.roles, "roles"),
    ];
  }

  const todos: { etiqueta: string; href: string; clave: SeccionNavClub }[] = [
    { etiqueta: "Inicio", href: rutas.inicioClub(club.slug), clave: "inicio" },
    { etiqueta: "Club", href: rutas.club(club.slug), clave: "club" },
    { etiqueta: "Sedes", href: rutas.sedes(club.slug), clave: "sedes" },
    {
      etiqueta: "Deportes",
      href: rutas.deportesClub(club.slug),
      clave: "deportes-club",
    },
    { etiqueta: "Torneos", href: rutas.torneosClub(club.slug), clave: "torneos" },
    { etiqueta: "Contenidos", href: rutas.contenidos(club.slug), clave: "contenidos" },
    { etiqueta: "Planes", href: rutas.planes(club.slug), clave: "planes" },
    { etiqueta: "Rutinas", href: rutas.rutinas(club.slug), clave: "rutinas" },
    { etiqueta: "Personas", href: rutas.personas(club.slug), clave: "personas" },
    { etiqueta: "Lesionados", href: rutas.lesiones(club.slug), clave: "lesiones" },
    { etiqueta: "Admins", href: rutas.admins(club.slug), clave: "admins" },
  ];
  const permitidas = secciones ? new Set<SeccionNavClub>(secciones) : null;
  return todos
    .filter((entrada) => !permitidas || permitidas.has(entrada.clave))
    .map((entrada) => item(entrada.etiqueta, entrada.href, entrada.clave));
}

export type OpcionesSelector = {
  panelSuperAdmin: { href: string; activo: boolean } | null;
  clubes: (ClubDelSelector & { href: string; activo: boolean })[];
  conBuscador: boolean;
};

/** A partir de cuántos clubes el selector de panel suma el buscador. */
const CLUBES_PARA_BUSCADOR = 8;

/**
 * Qué lista el selector de panel. Devuelve null si hay un solo panel (el
 * Admin de un solo club): entonces la cabecera solo lo muestra.
 */
export function opcionesSelector({
  paneles,
  clubActual,
  rutas,
}: {
  paneles: PanelesSesion;
  clubActual?: string;
  rutas: RutasShell;
}): OpcionesSelector | null {
  if (!paneles.esSuperAdmin && paneles.clubes.length <= 1) return null;
  return {
    panelSuperAdmin: paneles.esSuperAdmin
      ? { href: rutas.superAdmin, activo: !clubActual }
      : null,
    clubes: paneles.clubes.map((club) => ({
      ...club,
      href: rutas.inicioClub(club.slug),
      activo: club.slug === clubActual,
    })),
    conBuscador: paneles.clubes.length >= CLUBES_PARA_BUSCADOR,
  };
}

function CabeceraBarra({
  club,
  paneles,
  rutas,
}: {
  club?: ClubConEscudo & { slug: string };
  paneles: PanelesSesion;
  rutas: RutasShell;
}) {
  const actual = (
    <>
      {club ? <EscudoClub club={club} tamano="sm" /> : <LogoElClub className="size-10" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-snug font-medium">
          {club ? club.nombre : NOMBRE_PANEL_SUPER_ADMIN}
        </p>
        <p className="text-xs text-muted-foreground">{textoRol(paneles)}</p>
      </div>
    </>
  );
  const opciones = opcionesSelector({ paneles, clubActual: club?.slug, rutas });

  if (!opciones) {
    return <div className="flex min-w-0 flex-1 items-center gap-3 px-2">{actual}</div>;
  }
  return <SelectorPanel opciones={opciones}>{actual}</SelectorPanel>;
}

function textoRol(paneles: PanelesSesion): string {
  return paneles.esSuperAdmin ? "Super Admin" : "Admin";
}

function NavegacionBarra({
  items,
  panelSuperAdmin,
}: {
  items: ItemNav[];
  panelSuperAdmin: boolean;
}) {
  return (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.map((item) => (
        <Link
          key={`${item.etiqueta}-${item.href}`}
          href={item.href}
          aria-current={item.activo ? "page" : undefined}
          className={cn(
            panelSuperAdmin
              ? "px-3 py-2 text-sm"
              : "rounded-lg px-3 py-2.5 text-sm",
            item.activo
              ? "bg-muted font-medium text-foreground"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
          )}
        >
          {item.etiqueta}
          {item.activo ? (
            <span className="mt-1 block h-0.5 w-8 bg-primary" />
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

function ContenidoBarra({
  club,
  paneles,
  rutas,
  items,
  enMovil = false,
  panelSuperAdmin = false,
}: {
  club?: ClubConEscudo & { slug: string };
  paneles: PanelesSesion;
  rutas: RutasShell;
  items: ItemNav[];
  /** En el menú del celular deja lugar a la ✕ del costado. */
  enMovil?: boolean;
  panelSuperAdmin?: boolean;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn(CABECERA_ESCRITORIO, "px-2", enMovil && "pr-12")}>
        <CabeceraBarra club={club} paneles={paneles} rutas={rutas} />
      </div>
      <NavegacionBarra items={items} panelSuperAdmin={panelSuperAdmin} />
      {enMovil ? (
        <div className="border-t border-border px-3 py-3 sm:hidden">
          {panelSuperAdmin ? <SelectorTema /> : <SelectorTemaSiCorresponde />}
        </div>
      ) : null}
      <div className="border-t border-border p-3">
        <EnlaceSalir
          className={cn(
            "flex w-full items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            panelSuperAdmin ? null : "rounded-lg",
          )}
        >
          <LogOut className="size-4" />
          Salir
        </EnlaceSalir>
      </div>
    </div>
  );
}

export function ShellAdmin({
  children,
  titulo,
  tituloMobile,
  subtitulo,
  subtituloMobile,
  atras,
  club,
  paneles,
  activo,
  accion,
  salirEnMobile = true,
  rutas = RUTAS_SHELL_APP,
  secciones,
  pie,
  barraSuperior,
}: {
  children: React.ReactNode;
  titulo: string;
  tituloMobile?: string;
  subtitulo?: string;
  subtituloMobile?: string;
  atras?: { href: string; etiqueta?: string };
  club?: ClubConEscudo & { slug: string };
  /** A qué paneles puede ir quien está en sesión (ver `panelesDeLaSesion`). */
  paneles: PanelesSesion;
  activo?: ActivoShell;
  accion?: React.ReactNode;
  salirEnMobile?: boolean;
  rutas?: RutasShell;
  /** Secciones del menú del club según permisos efectivos (#144). */
  secciones?: readonly SeccionNavClub[];
  pie?: React.ReactNode;
  /** Barra fija encima del shell (p. ej. simulación Super Admin, #145). */
  barraSuperior?: React.ReactNode;
}) {
  const items = itemsNav({ club, activo, rutas, secciones });
  const tituloMenu = club?.nombre ?? NOMBRE_PANEL_SUPER_ADMIN;
  const descripcionMenu = textoRol(paneles);
  const panelSuperAdmin = !club;
  const propsBarra = { club, paneles, rutas, items, panelSuperAdmin };

  const stickyDebajoSim = barraSuperior ? "lg:top-14" : "lg:top-0";

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <div className="sticky top-0 z-30">
        {barraSuperior}
        <header
          className={cn(
            "border-b border-border bg-background/90 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] backdrop-blur lg:hidden",
            !barraSuperior && "pt-[env(safe-area-inset-top)]",
          )}
        >
          <div
            className="flex items-center gap-2 px-3 py-2 pr-3"
          >
            <MenuMovil titulo={tituloMenu} descripcion={descripcionMenu}>
              <ContenidoBarra {...propsBarra} enMovil />
            </MenuMovil>
            {atras ? (
              <Button
                asChild
                variant="ghost"
                size="icon-lg"
                className="size-11 shrink-0"
              >
                <Link href={atras.href} aria-label={atras.etiqueta ?? "Volver"}>
                  <ChevronLeft className="size-5" />
                </Link>
              </Button>
            ) : null}
            <div className="min-w-0 flex-1">
              <h1
                className="truncate font-display text-base uppercase tracking-tight"
              >
                {tituloMobile ?? titulo}
              </h1>
              {(subtituloMobile ?? subtitulo) ? (
                <p className="truncate text-xs text-muted-foreground">
                  {subtituloMobile ?? subtitulo}
                </p>
              ) : null}
            </div>
            {accion ? <div className="hidden md:block">{accion}</div> : null}
            {panelSuperAdmin ? (
              <SelectorTema className="hidden shrink-0 sm:inline-flex" />
            ) : (
              <SelectorTemaSiCorresponde className="hidden shrink-0 sm:inline-flex" />
            )}
            {salirEnMobile ? (
              <BotonSalir className="h-11 px-3 text-sm">
                Salir
              </BotonSalir>
            ) : null}
          </div>
        </header>
      </div>

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside
          className={cn(
            "sticky hidden h-svh w-64 shrink-0 flex-col border-r border-border bg-background lg:flex",
            stickyDebajoSim,
          )}
        >
          <ContenidoBarra {...propsBarra} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header
            className={cn(
              CABECERA_ESCRITORIO,
              "sticky z-10 hidden bg-background/90 px-8 backdrop-blur lg:flex",
              stickyDebajoSim,
            )}
          >
            <div className="flex w-full items-center gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-display text-lg uppercase tracking-tight">
                  {titulo}
                </h1>
                {subtitulo ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {subtitulo}
                  </p>
                ) : null}
              </div>
              {accion}
              {panelSuperAdmin ? <SelectorTema /> : <SelectorTemaSiCorresponde />}
            </div>
          </header>
          <main className="flex flex-1 flex-col px-5 py-6 md:px-8 md:py-8">
            {children}
          </main>
          {pie}
        </div>
      </div>
    </div>
  );
}
