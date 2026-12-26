"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { cn } from "@/lib/utils";
import { EscudoClub } from "./escudo-club";
import { LogoElClub } from "@/ui/marca/logo-el-club";
import type { ClubDelSelector, PanelesSesion } from "@/dominio/permisos";
import type { SeccionDelMenu, SeccionNavClub } from "@/dominio/secciones-del-club";
import { MenuMovil } from "./menu-movil";
import { SelectorPanel } from "./selector-panel";
import { MenuCuenta } from "./menu-cuenta";

export type ActivoShell = "clubes" | "deportes" | "roles" | SeccionNavClub;

export type RutasShell = {
  inicioClub: (slug: string) => string;
  superAdmin: string;
  clubes: string;
  deportes: string;
  torneos: string;
  roles: string;
  deportesClub: (slug: string) => string;
  entrenamiento: (slug: string) => string;
  torneosClub: (slug: string) => string;
  personas: (slug: string) => string;
  club: (slug: string) => string;
};

export const RUTAS_SHELL_APP: RutasShell = {
  inicioClub: (slug) => `/c/${slug}`,
  superAdmin: "/super-admin",
  clubes: "/super-admin/clubes",
  deportes: "/super-admin/deportes",
  torneos: "/super-admin/torneos",
  roles: "/super-admin/roles",
  deportesClub: (slug) => `/c/${slug}/deportes`,
  entrenamiento: (slug) => `/c/${slug}/entrenamiento`,
  torneosClub: (slug) => `/c/${slug}/torneos`,
  personas: (slug) => `/c/${slug}/personas`,
  club: (slug) => `/c/${slug}/club`,
};

/** El nombre del Panel del Super Admin, como lo muestran la cabecera y el selector. */
export const NOMBRE_PANEL_SUPER_ADMIN = "Panel del Super Admin";

/** Cabeceras de escritorio (sidebar y barra superior): misma altura fija para que el borde inferior quede alineado. */
const CABECERA_ESCRITORIO =
  "flex h-[72px] shrink-0 items-center border-b border-border";

/**
 * Alto del bloque del usuario al pie del menú: avatar, nombre y
 * «Configuración de la cuenta». La barra de abajo usa el mismo alto.
 */
export const CLASE_ALTO_BLOQUE_USUARIO = "h-[4.75rem]";

/**
 * La barra fija de abajo: el alto del bloque del usuario más el borde que el
 * celular reserva para su gesto de inicio.
 */
const CLASE_BARRA_DE_ABAJO =
  "inset-x-0 bottom-0 z-20 flex h-[calc(4.75rem+env(safe-area-inset-bottom))] items-center gap-2 border-t border-border bg-background pr-[max(var(--aire),env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(var(--aire),env(safe-area-inset-left))] [--aire:0.75rem] sm:[--aire:1.25rem] md:[--aire:2rem]";

/**
 * Lo que la barra fija tapa al final de la pantalla: su mismo alto. Va en la
 * columna y no en <main>, para que el padding de <main> quede como aire.
 */
const CLASE_LUGAR_DE_LA_BARRA = "pb-[calc(4.75rem+env(safe-area-inset-bottom))]";
const CLASE_LUGAR_DE_LA_BARRA_EN_CELULAR =
  "max-lg:pb-[calc(4.75rem+env(safe-area-inset-bottom))]";

/**
 * Tamaño de los botones del top bar y de la barra de alta y edición. Se aplica
 * desde el contenedor para que todas las pantallas usen el mismo.
 */
const CLASE_BOTONES_DE_BARRA =
  "[&_[data-slot=button]]:h-10 [&_[data-slot=button]]:px-3 [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:tracking-wide [&_[data-slot=button]]:uppercase";

/**
 * Las acciones de una lista en el celular: se reparten el ancho, y un texto
 * largo pasa de renglón adentro de su botón en lugar de agrandar la barra.
 */
const CLASE_ACCIONES_EN_CELULAR =
  "[&>*]:min-w-0 [&>*]:flex-1 [&>div]:flex-nowrap [&>div>*]:min-w-0 [&>div>*]:flex-1 [&>div>*]:basis-0 [&_[data-slot=button]]:h-11! [&_[data-slot=button]]:shrink! [&_[data-slot=button]]:leading-tight! [&_[data-slot=button]]:whitespace-normal!";

const AccionListaContext = createContext<((node: ReactNode | null) => void) | null>(
  null,
);
const BarraFormularioContext = createContext<
  ((node: ReactNode | null) => void) | null
>(null);

/**
 * Publica la acción de una lista: en escritorio va al top bar y en el celular a
 * la barra de abajo. El nodo tiene que ser estable.
 * Devuelve false fuera del shell (el catálogo la deja en el contenido).
 */
export function useAccionDeLista(node: ReactNode | null): boolean {
  const registrar = useContext(AccionListaContext);
  useEffect(() => {
    if (!registrar) return;
    registrar(node);
    return () => registrar(null);
  }, [registrar, node]);
  return registrar !== null;
}

/**
 * Publica guardar y cancelar en la barra fija de una pantalla de alta o edición.
 * Devuelve false fuera del shell.
 */
export function useBarraDeFormulario(node: ReactNode | null): boolean {
  const registrar = useContext(BarraFormularioContext);
  useEffect(() => {
    if (!registrar) return;
    registrar(node);
    return () => registrar(null);
  }, [registrar, node]);
  return registrar !== null;
}

/**
 * Guardar a la derecha y Cancelar a su izquierda. Dentro del shell van a la
 * barra fija; fuera, quedan en el formulario (el catálogo).
 */
export function BotoneraDeFormulario({
  formId,
  cancelarHref,
  etiqueta,
  pendiente = false,
  deshabilitado = false,
  activa = true,
  izquierda,
}: {
  formId: string;
  cancelarHref?: string;
  etiqueta: string;
  pendiente?: boolean;
  deshabilitado?: boolean;
  activa?: boolean;
  /** Una acción aparte, como eliminar. Tiene que ser un nodo estable. */
  izquierda?: ReactNode;
}) {
  const barra = useMemo(
    () => (
      <AccionesEnFila
        izquierda={izquierda}
        secundaria={
          cancelarHref ? (
            <Button variant="outline" asChild>
              <Link href={cancelarHref}>Cancelar</Link>
            </Button>
          ) : null
        }
        principal={
          <Button type="submit" form={formId} disabled={pendiente || deshabilitado}>
            {pendiente ? "Guardando…" : etiqueta}
          </Button>
        }
      />
    ),
    [cancelarHref, formId, pendiente, deshabilitado, etiqueta, izquierda],
  );
  const enBarra = useBarraDeFormulario(activa ? barra : null);
  if (!activa || !enBarra) return barra;
  return null;
}

export function AccionesEnFila({
  izquierda,
  secundaria,
  principal,
}: {
  izquierda?: ReactNode;
  secundaria?: ReactNode;
  principal?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-2",
        izquierda ? "w-full" : null,
        CLASE_BOTONES_DE_BARRA,
      )}
    >
      {izquierda ? <div className="mr-auto">{izquierda}</div> : null}
      {secundaria}
      {principal}
    </div>
  );
}

export type ItemNav = {
  etiqueta: string;
  href: string;
  activo: boolean;
  /** Va separado, al pie del menú. */
  alPie?: boolean;
};

/**
 * El menú del panel en el que se está: con club, el Panel del club (igual
 * para su Admin y para el Super Admin); sin club, el Panel del Super Admin.
 * `secciones` acota el menú del club a lo que permiten los permisos efectivos y
 * dice en qué pestaña abre cada una: pasar por la redirección deja la pantalla
 * en blanco un instante.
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
  secciones?: readonly SeccionDelMenu[];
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
    { etiqueta: "Deportes", href: rutas.deportesClub(club.slug), clave: "deportes-club" },
    { etiqueta: "Entrenamiento", href: rutas.entrenamiento(club.slug), clave: "entrenamiento" },
    { etiqueta: "Torneos", href: rutas.torneosClub(club.slug), clave: "torneos" },
    { etiqueta: "Personas", href: rutas.personas(club.slug), clave: "personas" },
    { etiqueta: "Club", href: rutas.club(club.slug), clave: "club" },
  ];
  const permitidas = secciones
    ? new Map(secciones.map((seccion) => [seccion.clave, seccion]))
    : null;
  return todos
    .filter((entrada) => !permitidas || permitidas.has(entrada.clave))
    .map((entrada) => ({
      ...item(
        entrada.etiqueta,
        permitidas?.get(entrada.clave)?.href ?? entrada.href,
        entrada.clave,
      ),
      ...(entrada.clave === "club" ? { alPie: true } : {}),
    }));
}

export type Miga = { etiqueta: string; href: string };

/**
 * Los niveles de arriba de la pantalla actual, para el breadcrumb. Una pantalla
 * es de adentro cuando su «atrás» no es el Inicio del panel: ahí el camino
 * empieza en la sección del menú y sigue con los niveles intermedios.
 */
export function migasDeLaPantalla({
  club,
  activo,
  atras,
  camino = [],
  rutas,
  secciones,
}: {
  club?: { slug: string };
  activo?: ActivoShell;
  atras?: { href: string };
  camino?: readonly Miga[];
  rutas: RutasShell;
  secciones?: readonly SeccionDelMenu[];
}): Miga[] {
  const inicio = club ? rutas.inicioClub(club.slug) : rutas.superAdmin;
  if (!atras || atras.href === inicio) return [];
  const seccion = itemsNav({ club, activo, rutas, secciones }).find(
    (item) => item.activo,
  );
  return [
    ...(seccion ? [{ etiqueta: seccion.etiqueta, href: seccion.href }] : []),
    ...camino,
  ];
}

/**
 * El camino con links y, al final, la pantalla actual como título. Solo en
 * escritorio: en el celular alcanza con «Volver» y el título.
 */
function Breadcrumb({
  migas,
  titulo,
  className,
}: {
  migas: readonly Miga[];
  titulo: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-baseline gap-x-2 font-display uppercase tracking-tight",
        className,
      )}
    >
      {migas.length > 0 ? (
        <nav aria-label="Breadcrumb" className="min-w-0 max-w-full shrink-0">
          <ol className="flex min-w-0 items-baseline gap-x-2">
            {migas.map((miga) => (
              <li key={miga.etiqueta + miga.href} className="flex min-w-0 items-baseline gap-x-2">
                <Link
                  href={miga.href}
                  className="truncate text-muted-foreground underline-offset-4 hover:text-foreground hover:underline max-w-56"
                >
                  {miga.etiqueta}
                </Link>
                <span aria-hidden className="text-muted-foreground">
                  /
                </span>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <h1 className="min-w-0 truncate">{titulo}</h1>
    </div>
  );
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
  club?: ClubDelSelector;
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
  const link = (item: ItemNav) => (
    <Link
      key={`${item.etiqueta}-${item.href}`}
      href={item.href}
      aria-current={item.activo ? "page" : undefined}
      className={cn(
        panelSuperAdmin ? "px-3 py-2 text-sm" : "rounded-lg px-3 py-2.5 text-sm",
        item.activo
          ? "bg-muted font-medium text-foreground"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {item.etiqueta}
      {item.activo ? <span className="mt-1 block h-0.5 w-8 bg-primary" /> : null}
    </Link>
  );
  const alPie = items.filter((item) => item.alPie);

  return (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.filter((item) => !item.alPie).map(link)}
      {alPie.length > 0 ? (
        <div className="mt-auto flex flex-col gap-1 border-t border-border pt-3">
          {alPie.map(link)}
        </div>
      ) : null}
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
  club?: ClubDelSelector;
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
      <div
        className={`flex ${CLASE_ALTO_BLOQUE_USUARIO} shrink-0 items-center border-t border-border px-3`}
      >
        <MenuCuenta hacia="arriba" conNombre className="w-full min-w-0" />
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
  camino,
  club,
  paneles,
  activo,
  accion,
  accionEnSeccion = false,
  rutas = RUTAS_SHELL_APP,
  secciones,
  pie,
  barraAcciones,
  barraSuperior,
  llenarMarco = false,
}: {
  children: React.ReactNode;
  titulo: string;
  tituloMobile?: string;
  subtitulo?: string;
  subtituloMobile?: string;
  atras?: { href: string; etiqueta?: string };
  /** Niveles del breadcrumb entre la sección del menú y esta pantalla. */
  camino?: readonly Miga[];
  club?: ClubDelSelector;
  /** A qué paneles puede ir quien está en sesión (ver `panelesDeLaSesion`). */
  paneles: PanelesSesion;
  activo?: ActivoShell;
  /**
   * Acciones de una lista: la principal queda a la derecha. En escritorio van en
   * el top bar y en el celular en la barra de abajo.
   */
  accion?: React.ReactNode;
  /**
   * En el celular la acción la muestra la pantalla, en su sección, porque la
   * barra de abajo es del formulario.
   */
  accionEnSeccion?: boolean;
  rutas?: RutasShell;
  /** Secciones del menú del club según permisos efectivos (#144). */
  secciones?: readonly SeccionDelMenu[];
  pie?: React.ReactNode;
  /** Barra fija de alta y edición, del mismo alto que el bloque del usuario. */
  barraAcciones?: React.ReactNode;
  /** Barra flotante del Super Admin (simulación, #145). No ocupa alto del shell. */
  barraSuperior?: React.ReactNode;
  /** En el catálogo, el shell ocupa el marco de la demo y no la ventana. */
  llenarMarco?: boolean;
}) {
  const [accionRegistrada, setAccionRegistrada] = useState<ReactNode>(null);
  const [barraRegistrada, setBarraRegistrada] = useState<ReactNode>(null);
  const registrarAccion = useCallback((node: ReactNode | null) => {
    setAccionRegistrada(node);
  }, []);
  const registrarBarra = useCallback((node: ReactNode | null) => {
    setBarraRegistrada(node);
  }, []);
  const accionVisible = accion ?? accionRegistrada;
  const barraVisible = barraAcciones ?? barraRegistrada;
  const accionAbajo = accionEnSeccion || barraVisible ? null : accionVisible;
  const items = itemsNav({ club, activo, rutas, secciones });
  const migas = migasDeLaPantalla({ club, activo, atras, camino, rutas, secciones });
  const tituloMenu = club?.nombre ?? NOMBRE_PANEL_SUPER_ADMIN;
  const descripcionMenu = textoRol(paneles);
  const panelSuperAdmin = !club;
  const propsBarra = { club, paneles, rutas, items, panelSuperAdmin };

  return (
    <AccionListaContext.Provider value={registrarAccion}>
    <BarraFormularioContext.Provider value={registrarBarra}>
    <div
      className={cn(
        "relative flex flex-col bg-background",
        llenarMarco ? "h-full min-h-0" : "min-h-svh",
      )}
    >
      {barraSuperior ? (
        <div
          className={cn(
            "z-40",
            llenarMarco ? "absolute inset-x-0 top-0" : "fixed inset-x-0 top-0",
          )}
        >
          {barraSuperior}
        </div>
      ) : null}
      <div className="sticky top-0 z-30">
        <header
          className="border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] backdrop-blur lg:hidden"
        >
          <div
            className="flex items-center gap-2 px-3 py-2"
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
              <h1 className="truncate font-display text-base uppercase tracking-tight">
                {tituloMobile ?? titulo}
              </h1>
              {(subtituloMobile ?? subtitulo) ? (
                <p className="truncate text-xs text-muted-foreground">
                  {subtituloMobile ?? subtitulo}
                </p>
              ) : null}
            </div>
            <MenuCuenta hacia="abajo" className="shrink-0" />
          </div>
        </header>
      </div>

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside
          className={cn(
            // Sus menús se salen del ancho: tienen que quedar sobre la barra de abajo.
            "sticky top-0 z-30 hidden w-64 shrink-0 flex-col border-r border-border bg-background lg:flex",
            llenarMarco ? "h-full" : "h-svh",
          )}
        >
          <ContenidoBarra {...propsBarra} />
        </aside>

        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            barraVisible && CLASE_LUGAR_DE_LA_BARRA,
            accionAbajo && CLASE_LUGAR_DE_LA_BARRA_EN_CELULAR,
          )}
        >
          <header
            className={cn(
              CABECERA_ESCRITORIO,
              "sticky top-0 z-10 hidden bg-background/90 px-8 backdrop-blur lg:flex",
            )}
          >
            <div className="flex w-full items-center gap-3">
              <div className="min-w-0 flex-1">
                <Breadcrumb migas={migas} titulo={titulo} className="text-lg" />
                {subtitulo ? (
                  <p className="truncate text-xs text-muted-foreground">
                    {subtitulo}
                  </p>
                ) : null}
              </div>
              {accionVisible ? (
                <div className={cn("shrink-0", CLASE_BOTONES_DE_BARRA)}>
                  {accionVisible}
                </div>
              ) : null}
            </div>
          </header>
          <main className="flex flex-1 flex-col px-5 py-6 md:px-8 md:py-8">
            {children}
          </main>
          {barraVisible ? (
            <div
              className={cn(
                CLASE_BARRA_DE_ABAJO,
                "justify-end lg:left-64",
                CLASE_BOTONES_DE_BARRA,
                "max-sm:[&>div]:flex-nowrap max-sm:[&>div]:gap-1.5 max-sm:[&_[data-slot=button]]:px-2 max-sm:[&_[data-slot=button]]:tracking-normal",
                llenarMarco ? "absolute" : "fixed",
              )}
            >
              {barraVisible}
            </div>
          ) : null}
          {accionAbajo ? (
            <div
              role="group"
              aria-label="Acciones"
              className={cn(
                CLASE_BARRA_DE_ABAJO,
                "lg:hidden",
                CLASE_BOTONES_DE_BARRA,
                CLASE_ACCIONES_EN_CELULAR,
                llenarMarco ? "absolute" : "fixed",
              )}
            >
              {accionAbajo}
            </div>
          ) : null}
          {pie}
        </div>
      </div>
    </div>
    </BarraFormularioContext.Provider>
    </AccionListaContext.Provider>
  );
}
