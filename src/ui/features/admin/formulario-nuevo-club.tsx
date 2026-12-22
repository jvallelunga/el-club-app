"use client";

import {
  useMemo,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { CampoColor } from "@/ui/features/club/campo-color";
import { VistaPreviaClub } from "@/ui/features/club/vista-previa-club";
import { slugDesdeNombre } from "@/dominio/slug";
import { COLOR_MARCA_VACIO, normalizarHex } from "@/dominio/paleta";
import {
  paletasDelClub,
  type ModoColorClub,
} from "@/dominio/estetica-club";
import {
  ESCUDO_ACCEPT,
  primerError,
  validarArchivoEscudo,
  validarDatosNuevoClub,
} from "@/dominio/nuevo-club";
import type { Deporte } from "@/dominio/deportes";
import { Casilla } from "@/ui/compartidos/casilla";
import { CampoConEscudo } from "@/ui/compartidos/campo-con-escudo";

export type ResultadoCrearClubCliente =
  | { ok: true; slug: string }
  | { ok: false; error: string };

export type DatosInicialesClub = {
  nombre: string;
  slug: string;
  escudo: string | null;
  colorPrincipal: string;
  color2: string | null;
  colorPrincipalOscuro: string | null;
  color2Oscuro: string | null;
  modoColor: ModoColorClub;
  dominioBase: string | null;
};

export function FormularioNuevoClubReal({
  crear,
  inicial,
  modo = "crear",
  puedeEditarRutas = true,
  despuesDeGuardar = "/super-admin/clubes",
  cancelarHref,
  deportesCatalogo = [],
  deportesDelClub,
  accionEliminar,
}: {
  crear: (formData: FormData) => Promise<ResultadoCrearClubCliente>;
  inicial?: DatosInicialesClub;
  modo?: "crear" | "editar";
  puedeEditarRutas?: boolean;
  despuesDeGuardar?: string;
  cancelarHref?: string;
  deportesCatalogo?: readonly Pick<Deporte, "id" | "nombre">[];
  /** Al editar, cierra la columna de campos. Va fuera del <form>: guarda al instante. */
  deportesDelClub?: ReactNode;
  /** Va a la izquierda de la barra inferior. */
  accionEliminar?: ReactNode;
}) {
  const esEdicion = modo === "editar";
  const dominioSoloLectura = esEdicion && !puedeEditarRutas;
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [slugManual, setSlugManual] = useState(inicial?.slug ?? "");
  const [editaSlug, setEditaSlug] = useState(esEdicion);
  const [escudoArchivo, setEscudoArchivo] = useState<File | null>(null);
  const [escudo, setEscudo] = useState<string | null>(inicial?.escudo ?? null);
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(
    esEdicion && inicial?.escudo ? "Escudo actual" : null,
  );
  const [errorEscudo, setErrorEscudo] = useState<string | null>(null);
  const [marca, setMarca] = useState<string>(
    inicial?.colorPrincipal ?? COLOR_MARCA_VACIO,
  );
  const [color2, setColor2] = useState(inicial?.color2 ?? "");
  const [mismosColores, setMismosColores] = useState(
    !inicial?.colorPrincipalOscuro && !inicial?.color2Oscuro,
  );
  const [marcaOscuro, setMarcaOscuro] = useState(
    inicial?.colorPrincipalOscuro ?? inicial?.colorPrincipal ?? COLOR_MARCA_VACIO,
  );
  const [color2Oscuro, setColor2Oscuro] = useState(
    inicial?.color2Oscuro ?? inicial?.color2 ?? "",
  );
  const [modoColor, setModoColor] = useState<ModoColorClub>(
    inicial?.modoColor ?? "libre",
  );
  const [dominioBase, setDominioBase] = useState(inicial?.dominioBase ?? "");
  const [deportesElegidos, setDeportesElegidos] = useState<string[]>([]);
  const [intento, setIntento] = useState(false);
  const [previewAbierta, setPreviewAbierta] = useState(true);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const slugSugerido = useMemo(() => slugDesdeNombre(nombre), [nombre]);
  const slug = esEdicion
    ? (inicial?.slug ?? slugManual)
    : editaSlug
      ? slugManual
      : slugSugerido;
  const paletas = useMemo(
    () =>
      paletasDelClub({
        color_principal: normalizarHex(marca) ?? COLOR_MARCA_VACIO,
        color_2: normalizarHex(color2),
        color_principal_oscuro: mismosColores
          ? null
          : normalizarHex(marcaOscuro),
        color_2_oscuro: mismosColores ? null : normalizarHex(color2Oscuro),
      }),
    [marca, color2, mismosColores, marcaOscuro, color2Oscuro],
  );
  const paleta = paletas.claro;
  const paletaOscuro = paletas.oscuro;

  const errores = validarDatosNuevoClub({
    nombre,
    slug,
    slugManual: esEdicion || editaSlug,
    marca,
    secundario: color2,
    dominioBase,
    modoColor,
    mismosColores,
    marcaOscuro,
    secundarioOscuro: color2Oscuro,
  });
  if (errorEscudo) errores.escudo = errorEscudo;
  const hayErrores = Object.keys(errores).length > 0;
  const mostrarErrores = intento;

  function elegirEscudo(archivo: File | undefined) {
    if (!archivo) return;
    const error = validarArchivoEscudo(archivo.type, archivo.size);
    if (error) {
      setEscudoArchivo(null);
      setNombreArchivo(archivo.name);
      setEscudo(inicial?.escudo ?? null);
      setErrorEscudo(error);
      return;
    }
    setErrorEscudo(null);
    setEscudoArchivo(archivo);
    setNombreArchivo(archivo.name);
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") setEscudo(lector.result);
    };
    lector.readAsDataURL(archivo);
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setIntento(true);
    setErrorServidor(null);
    if (hayErrores || pending) return;

    const formData = new FormData();
    formData.set("nombre", nombre.trim());
    formData.set("slug", slug);
    formData.set("colorPrincipal", normalizarHex(marca) ?? paleta.marca);
    const extra2 = normalizarHex(color2);
    if (extra2) formData.set("color2", extra2);
    formData.set("mismosColores", mismosColores ? "1" : "0");
    formData.set("modoColor", modoColor);
    if (!mismosColores) {
      const extraOscuro = normalizarHex(marcaOscuro);
      if (extraOscuro) formData.set("colorPrincipalOscuro", extraOscuro);
      const extra2Oscuro = normalizarHex(color2Oscuro);
      if (extra2Oscuro) formData.set("color2Oscuro", extra2Oscuro);
    }
    if (dominioBase.trim()) {
      formData.set("dominioBase", dominioBase.trim().toLowerCase());
    }
    if (escudoArchivo) formData.set("escudo", escudoArchivo);
    if (!esEdicion) {
      for (const deporteId of deportesElegidos) {
        formData.append("deporteId", deporteId);
      }
    }

    startTransition(async () => {
      const resultado = await crear(formData);
      if (!resultado.ok) {
        setErrorServidor(resultado.error);
        return;
      }
      if (esEdicion) {
        router.push(despuesDeGuardar);
        router.refresh();
        return;
      }
      const params = new URLSearchParams({ slug: resultado.slug });
      router.push(`/super-admin/clubes/nuevo/creado?${params.toString()}`);
    });
  }

  return (
    <div className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:items-start lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <form
          id="formulario-club"
          onSubmit={enviar}
          className="flex flex-col gap-6"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="nombre-club" className="text-sm">
              Nombre
            </Label>
            <Input
              id="nombre-club"
              name="nombre"
              value={nombre}
              onChange={(evento) => setNombre(evento.target.value)}
              placeholder="Nombre del club"
              autoComplete="off"
              aria-invalid={mostrarErrores && Boolean(errores.nombre)}
              className="h-12 px-3 text-base"
            />
            {mostrarErrores && errores.nombre ? (
              <p className="text-sm text-destructive" role="alert">
                {errores.nombre}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="slug-club" className="text-sm">
              Identificador
            </Label>
            <Input
              id="slug-club"
              name="slug"
              value={slug}
              onChange={
                esEdicion
                  ? undefined
                  : (evento) => {
                      setEditaSlug(true);
                      setSlugManual(evento.target.value.toLowerCase());
                    }
              }
              placeholder="club-de-ejemplo"
              autoComplete="off"
              spellCheck={false}
              readOnly={esEdicion}
              aria-readonly={esEdicion || undefined}
              aria-invalid={mostrarErrores && Boolean(errores.slug)}
              className={
                esEdicion
                  ? "h-12 bg-muted px-3 font-mono text-base"
                  : "h-12 px-3 font-mono text-base"
              }
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {esEdicion ? (
                <>
                  Es el identificador del club y no se puede cambiar. Aparece en
                  las URLs, por ejemplo{" "}
                  <span className="font-medium text-foreground">
                    /c/{slug || "identificador"}
                  </span>
                  .
                </>
              ) : (
                <>
                  Se sugiere a partir del nombre. Lo podés editar: aparece en las
                  URLs, por ejemplo{" "}
                  <span className="font-medium text-foreground">
                    /c/{slug || "identificador"}
                  </span>
                  .
                </>
              )}
            </p>
            {mostrarErrores && errores.slug ? (
              <p className="text-sm text-destructive" role="alert">
                {errores.slug}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="escudo-club" className="text-sm">
              Escudo
            </Label>
            <CampoConEscudo
              club={{
                nombre,
                escudo,
                colorPrincipal: normalizarHex(marca) ?? COLOR_MARCA_VACIO,
                color2,
              }}
            >
              <label
                htmlFor="escudo-club"
                className="flex h-12 cursor-pointer items-center gap-3 border border-input bg-background px-3 text-sm"
              >
                <span className="shrink-0 rounded-lg bg-muted px-3 py-1.5 font-medium whitespace-nowrap">
                  {esEdicion ? "Reemplazar imagen" : "Subir imagen"}
                </span>
                <span className="min-w-0 truncate text-muted-foreground">
                  {nombreArchivo ?? "Ningún archivo elegido"}
                </span>
                <input
                  id="escudo-club"
                  name="escudo"
                  type="file"
                  accept={ESCUDO_ACCEPT}
                  onChange={(evento) => elegirEscudo(evento.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">
                PNG, JPG, WebP o GIF, hasta 2 MB. Sin escudo, van las iniciales.
              </p>
            </CampoConEscudo>
            {mostrarErrores && errores.escudo ? (
              <p className="text-sm text-destructive" role="alert">
                {errores.escudo}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-4 rounded-md border border-border p-4">
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
              Modo de color del club
            </p>
            <div className="grid gap-2">
              {(
                [
                  ["libre", "Las personas eligen claro, oscuro o sistema"],
                  ["fijo-claro", "Fijar modo claro"],
                  ["fijo-oscuro", "Fijar modo oscuro"],
                  ["fijo-sistema", "Fijar según el sistema"],
                ] as const
              ).map(([valor, etiqueta]) => (
                <label
                  key={valor}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted"
                >
                  <input
                    type="radio"
                    name="modoColor"
                    checked={modoColor === valor}
                    onChange={() => setModoColor(valor)}
                  />
                  <span className="text-sm">{etiqueta}</span>
                </label>
              ))}
            </div>
            {modoColor !== "libre" ? (
              <p className="text-sm text-muted-foreground">
                Con un modo fijo, el selector no se muestra: el club se ve siempre
                igual.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-4 rounded-md border border-border p-4">
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
              Colores
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={mismosColores}
                onChange={(evento) => setMismosColores(evento.target.checked)}
              />
              Usar los mismos colores en claro y oscuro
            </label>
            <GrupoDeColores modo="claro">
              <CampoColor
                id="color-1"
                etiqueta="Principal"
                valor={marca}
                invalido={mostrarErrores && Boolean(errores.marca)}
                onChange={setMarca}
                ayuda="Obligatorio. Único acento: botones, ítem activo y destacados."
              />
              <CampoColor
                id="color-2"
                etiqueta="Secundario"
                opcional
                valor={color2}
                sugerido={paleta.secundario}
                invalido={mostrarErrores && Boolean(errores.secundario)}
                onChange={setColor2}
                ayuda="Opcional. Solo detalles puntuales y gráficos. Si lo dejás vacío, esos detalles usan un gris."
              />
            </GrupoDeColores>
            <GrupoDeColores modo="oscuro">
              {mismosColores ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Son los mismos que en modo claro. Destildá la casilla para elegir otros.
                </p>
              ) : null}
              <CampoColor
                id="color-1-oscuro"
                etiqueta="Principal"
                valor={mismosColores ? marca : marcaOscuro}
                invalido={mostrarErrores && !mismosColores && Boolean(errores.marcaOscuro)}
                onChange={mismosColores ? setMarca : setMarcaOscuro}
                ayuda={
                  mismosColores
                    ? undefined
                    : "Obligatorio si cargás colores distintos para el modo oscuro."
                }
              />
              <CampoColor
                id="color-2-oscuro"
                etiqueta="Secundario"
                opcional
                valor={mismosColores ? color2 : color2Oscuro}
                sugerido={paletaOscuro.secundario}
                invalido={
                  mostrarErrores && !mismosColores && Boolean(errores.secundarioOscuro)
                }
                onChange={mismosColores ? setColor2 : setColor2Oscuro}
                ayuda={
                  mismosColores
                    ? undefined
                    : "Opcional. Si lo dejás vacío, usa el secundario del modo claro; si tampoco hay, un gris."
                }
              />
            </GrupoDeColores>
            {mostrarErrores &&
            (errores.marca ||
              errores.secundario ||
              errores.marcaOscuro ||
              errores.secundarioOscuro) ? (
              <p className="text-sm text-destructive" role="alert">
                {errores.marca ??
                  errores.secundario ??
                  errores.marcaOscuro ??
                  errores.secundarioOscuro}
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                El principal es el único acento. El secundario es opcional; si
                queda vacío, los detalles usan un gris. El hover, el pressed y el
                texto sobre el acento se calculan solos, con contraste AA.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="dominio-club" className="text-sm">
              Dominio del sitio web{" "}
              <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id="dominio-club"
              name="dominioBase"
              value={dominioBase}
              onChange={
                dominioSoloLectura
                  ? undefined
                  : (evento) => setDominioBase(evento.target.value)
              }
              placeholder="clubejemplo.com.ar"
              autoComplete="off"
              spellCheck={false}
              readOnly={dominioSoloLectura}
              aria-readonly={dominioSoloLectura || undefined}
              aria-invalid={mostrarErrores && Boolean(errores.dominioBase)}
              className={
                dominioSoloLectura
                  ? "h-12 bg-muted px-3 font-mono text-base"
                  : "h-12 px-3 font-mono text-base"
              }
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {dominioSoloLectura ? (
                <>
                  Es el dominio del sitio web del club. Solo el Super Admin puede
                  cambiarlo.{" "}
                  {dominioBase.trim() ? (
                    <>
                      La app usa{" "}
                      <span className="font-medium text-foreground">
                        admin.{dominioBase.trim()}
                      </span>{" "}
                      y{" "}
                      <span className="font-medium text-foreground">
                        vivo.{dominioBase.trim()}
                      </span>
                      .
                    </>
                  ) : (
                    <>
                      Todavía no tiene dominio propio: se entra por{" "}
                      <span className="font-medium text-foreground">
                        /c/{slug || "identificador"}
                      </span>
                      .
                    </>
                  )}
                </>
              ) : (
                <>
                  Es el dominio del sitio web del club, sin https ni www. La app usa
                  subdominios:{" "}
                  <span className="font-medium text-foreground">
                    admin.{dominioBase.trim() || "dominio"}
                  </span>{" "}
                  y{" "}
                  <span className="font-medium text-foreground">
                    vivo.{dominioBase.trim() || "dominio"}
                  </span>
                  . Si todavía no tiene, se entra por{" "}
                  <span className="font-medium text-foreground">
                    /c/{slug || "identificador"}
                  </span>
                  .
                </>
              )}
            </p>
            {mostrarErrores && errores.dominioBase ? (
              <p className="text-sm text-destructive" role="alert">
                {errores.dominioBase}
              </p>
            ) : null}
          </div>

          {!esEdicion && deportesCatalogo.length > 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">Deportes habilitados</legend>
              <p className="text-xs text-muted-foreground">
                El Super Admin habilita los deportes al crear el club. Después se
                pueden cambiar desde la ficha o desde Deportes del club.
              </p>
              <ul className="divide-y divide-border rounded-md border border-border bg-card">
                {deportesCatalogo.map((deporte) => {
                  const elegido = deportesElegidos.includes(deporte.id);
                  return (
                    <li key={deporte.id} className="flex items-center gap-3 px-3 py-2">
                      <Casilla
                        checked={elegido}
                        onChange={() =>
                          setDeportesElegidos((actuales) =>
                            elegido
                              ? actuales.filter((id) => id !== deporte.id)
                              : [...actuales, deporte.id],
                          )
                        }
                        aria-label={deporte.nombre}
                      />
                      <span className="text-sm">{deporte.nombre}</span>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ) : null}

          <div className="flex flex-col gap-3 empty:hidden">
            {mostrarErrores && hayErrores && primerError(errores) ? (
              <p className="text-sm text-destructive md:hidden" role="alert">
                Revisá los campos marcados.
              </p>
            ) : null}
            {errorServidor ? (
              <p className="text-sm text-destructive" role="alert">
                {errorServidor}
              </p>
            ) : null}
            <BotoneraDeFormulario
              formId="formulario-club"
              cancelarHref={cancelarHref}
              etiqueta={esEdicion ? "Guardar cambios" : "Crear club"}
              pendiente={pending}
              izquierda={accionEliminar}
            />
          </div>
        </form>
        {deportesDelClub}
      </div>

      <div className="flex flex-col gap-3 md:sticky md:top-20 md:max-h-[calc(100dvh-10.75rem)] md:overflow-y-auto lg:top-[5.5rem] lg:max-h-[calc(100dvh-11.25rem)]">
        <button
          type="button"
          onClick={() => setPreviewAbierta((abierta) => !abierta)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-medium md:hidden"
        >
          {previewAbierta ? (
            <EyeOff className="size-4" />
          ) : (
            <Eye className="size-4" />
          )}
          {previewAbierta ? "Ocultar vista previa" : "Ver vista previa"}
        </button>
        <div className={previewAbierta ? "block" : "hidden md:block"}>
          <VistaPreviaClub
            nombre={nombre}
            slug={slug}
            escudo={escudo}
            colorPrincipal={normalizarHex(marca) ?? COLOR_MARCA_VACIO}
            color2={color2}
            paleta={paleta}
            paletaOscuro={paletaOscuro}
            empiezaEnOscuro={modoColor === "fijo-oscuro"}
            dominioBase={dominioBase}
          />
        </div>
      </div>
    </div>
  );
}

/** Cada grupo se pinta con el fondo de su modo, para juzgar el contraste ahí mismo. */
function GrupoDeColores({ modo, children }: { modo: "claro" | "oscuro"; children: ReactNode }) {
  const titulo = modo === "claro" ? "Modo claro" : "Modo oscuro";
  return (
    <div
      role="group"
      aria-label={titulo}
      className={`${modo === "claro" ? "modo-claro" : "modo-oscuro"} flex flex-col gap-4 rounded-md border border-border bg-background p-4 text-foreground`}
    >
      <p className="text-sm font-medium">{titulo}</p>
      {children}
    </div>
  );
}
