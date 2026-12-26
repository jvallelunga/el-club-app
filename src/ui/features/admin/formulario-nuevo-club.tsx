"use client";

import {
  useMemo,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { CampoColor } from "@/ui/features/club/campo-color";
import { VistaPreviaClub } from "@/ui/features/club/vista-previa-club";
import { contactoParaGuardar, validarContacto } from "@/dominio/contacto";
import { slugDesdeNombre } from "@/dominio/slug";
import { COLOR_MARCA_VACIO, normalizarHex } from "@/dominio/paleta";
import {
  paletasDelClub,
  type ModoColorClub,
} from "@/dominio/estetica-club";
import {
  ESCUDO_ACCEPT,
  validarArchivoEscudo,
  validarDatosNuevoClub,
} from "@/dominio/nuevo-club";
import {
  SeleccionDeDeportes,
  type DeporteElegible,
} from "@/ui/features/deportes/seleccion-de-deportes";
import { CampoImagen, imagenPorGuardar, type CambioDeImagen } from "@/ui/compartidos/campo-imagen";
import {
  CLASE_CAMPO,
  CLASE_OPCION,
  ResultadoDeFormulario,
  SeccionDeFormulario,
} from "@/ui/compartidos/formulario";
import {
  CamposContactoClub,
  type ContactoClubFormulario,
} from "@/ui/features/sedes/campos-contacto-club";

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

const SIN_CONTACTO: ContactoClubFormulario = {
  telefono: "",
  email: "",
  direccion: "",
  web: "",
  redes: [],
};

export function FormularioNuevoClubReal({
  crear,
  inicial,
  contacto,
  modo = "crear",
  puedeEditarRutas = true,
  despuesDeGuardar = "/super-admin/clubes",
  cancelarHref,
  deportesCatalogo = [],
  accionEliminar,
}: {
  crear: (formData: FormData) => Promise<ResultadoCrearClubCliente>;
  inicial?: DatosInicialesClub;
  /** Con el contacto guardado, se edita acá mismo y se guarda junto con el resto. */
  contacto?: ContactoClubFormulario;
  modo?: "crear" | "editar";
  puedeEditarRutas?: boolean;
  despuesDeGuardar?: string;
  cancelarHref?: string;
  deportesCatalogo?: readonly DeporteElegible[];
  /** Va a la izquierda de la barra inferior. */
  accionEliminar?: ReactNode;
}) {
  const esEdicion = modo === "editar";
  const dominioSoloLectura = esEdicion && !puedeEditarRutas;
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [slugManual, setSlugManual] = useState(inicial?.slug ?? "");
  const [editaSlug, setEditaSlug] = useState(esEdicion);
  const [cambioDeEscudo, setCambioDeEscudo] = useState<CambioDeImagen | null>(null);
  const escudo = cambioDeEscudo ? cambioDeEscudo.vista : (inicial?.escudo ?? null);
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
  const [datosContacto, setDatosContacto] = useState(contacto ?? SIN_CONTACTO);
  /** Cuántas veces se quiso guardar así: con errores, cada una los vuelve a mostrar. */
  const [intentos, setIntentos] = useState(0);
  const [guardado, setGuardado] = useState(false);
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
  const erroresContacto = contacto ? validarContacto(datosContacto) : {};
  const hayErrores = Object.keys({ ...errores, ...erroresContacto }).length > 0;
  const mostrarErrores = intentos > 0;

  const datos = {
    nombre,
    marca: normalizarHex(marca) ?? marca,
    color2: normalizarHex(color2) ?? color2,
    oscuros: mismosColores
      ? null
      : [normalizarHex(marcaOscuro) ?? marcaOscuro, normalizarHex(color2Oscuro) ?? color2Oscuro],
    modoColor,
    dominioBase: dominioBase.toLowerCase(),
    contacto: contactoParaGuardar(datosContacto),
  };
  const { hayCambios, marcarGuardado } = useCambios(
    { ...datos, escudo: imagenPorGuardar(cambioDeEscudo) },
    { activo: esEdicion },
  );

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setIntentos((cantidad) => cantidad + 1);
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
    if (cambioDeEscudo?.archivo) formData.set("escudo", cambioDeEscudo.archivo);
    if (cambioDeEscudo?.quitar) formData.set("quitarEscudo", "si");
    if (contacto) {
      formData.set("telefono", datosContacto.telefono);
      formData.set("email", datosContacto.email);
      formData.set("direccion", datosContacto.direccion);
      formData.set("web", datosContacto.web);
      formData.set(
        "redes",
        JSON.stringify(datosContacto.redes.map(({ red, valor, etiqueta }) => ({ red, valor, etiqueta }))),
      );
    }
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
        marcarGuardado({ ...datos, escudo: null });
        setCambioDeEscudo((cambio) => cambio && { ...cambio, archivo: null, quitar: false });
        setIntentos(0);
        setGuardado(true);
        router.push(despuesDeGuardar);
        router.refresh();
        return;
      }
      const params = new URLSearchParams({ slug: resultado.slug });
      router.push(`/super-admin/clubes/nuevo/creado?${params.toString()}`);
    });
  }

  return (
    <form
      id="formulario-club"
      onSubmit={enviar}
      className="flex flex-col gap-6"
      noValidate
    >
      <div className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:items-start lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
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
                className={CLASE_CAMPO}
              />
              {mostrarErrores && errores.nombre ? (
                <p className="text-sm text-destructive" role="alert">
                  {errores.nombre}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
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
                    ? `${CLASE_CAMPO} bg-muted font-mono`
                    : `${CLASE_CAMPO} font-mono`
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

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="escudo-club" className="text-sm">
                Escudo
              </Label>
              <CampoImagen
                id="escudo-club"
                name="escudo"
                nombreQuitar="quitarEscudo"
                accept={ESCUDO_ACCEPT}
                actual={inicial?.escudo ?? null}
                club={{
                  nombre,
                  colorPrincipal: normalizarHex(marca) ?? COLOR_MARCA_VACIO,
                  color2,
                }}
                ayuda="PNG, JPG, WebP o GIF, hasta 2 MB. Sin escudo, van las iniciales."
                validar={(archivo) => validarArchivoEscudo(archivo.type, archivo.size)}
                onCambiar={setCambioDeEscudo}
              />
            </div>
          </div>

          <SeccionDeFormulario titulo="Modo de color del club">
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
                  className={CLASE_OPCION}
                >
                  <input
                    type="radio"
                    name="modoColor"
                    checked={modoColor === valor}
                    onChange={() => setModoColor(valor)}
                  />
                  <span>{etiqueta}</span>
                </label>
              ))}
            </div>
            {modoColor !== "libre" ? (
              <p className="text-sm text-muted-foreground">
                Con un modo fijo, el selector no se muestra: el club se ve siempre
                igual.
              </p>
            ) : null}
          </SeccionDeFormulario>

          <SeccionDeFormulario titulo="Colores">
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
          </SeccionDeFormulario>

          <div className="flex flex-col gap-1.5">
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
                  ? `${CLASE_CAMPO} bg-muted font-mono`
                  : `${CLASE_CAMPO} font-mono`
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
            <SeleccionDeDeportes
              titulo="Deportes habilitados"
              ayuda="El Super Admin habilita los deportes al crear el club. Después se pueden cambiar en la pestaña Deportes de la ficha del club."
              deportes={deportesCatalogo}
              elegidos={deportesElegidos}
              onCambiar={setDeportesElegidos}
              deshabilitado={pending}
            />
          ) : null}
        </div>

        <div className="md:sticky md:top-20 md:max-h-[calc(100dvh-10.75rem)] md:overflow-y-auto lg:top-[5.5rem] lg:max-h-[calc(100dvh-11.25rem)]">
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

      {contacto ? (
        <CamposContactoClub
          valor={datosContacto}
          onCambiar={setDatosContacto}
          errores={mostrarErrores ? erroresContacto : undefined}
        />
      ) : null}

      <ResultadoDeFormulario
        key={intentos}
        error={
          errorServidor ?? (mostrarErrores && hayErrores ? "Revisá los campos marcados." : null)
        }
        guardado={guardado && !hayCambios}
      />
      <BotoneraDeFormulario
        formId="formulario-club"
        cancelarHref={cancelarHref}
        etiqueta={esEdicion ? "Guardar cambios" : "Crear club"}
        pendiente={pending}
        deshabilitado={esEdicion && !hayCambios}
        izquierda={accionEliminar}
      />
    </form>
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
