"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FichaConAsistencia } from "@/dominio/historial-socio";
import {
  textoConfirmacionBorrarSocio,
  type DeportesPorSocio,
} from "@/dominio/jugadores";
import type { ResultadoSimple } from "@/dominio/resultado";
import {
  FOTO_ACCEPT,
  inicialesDelSocio,
  validarAltaSocio,
  validarArchivoFoto,
  type AltaSocio,
  type Socio,
} from "@/dominio/socios";
import { HistorialDelSocio } from "@/ui/features/socios/historial-del-socio";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";

const VACIO: AltaSocio = {
  nombre: "",
  apellido: "",
  documento: "",
  nacimiento: "",
  sexo: "",
};

type PanelSocio = { modo: "alta" } | { modo: "editar"; socio: Socio };

function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

function textoSexo(sexo: Socio["sexo"]): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

function FotoSocio({
  nombre,
  apellido,
  foto,
  noSePudoMostrar = false,
}: {
  nombre: string;
  apellido: string;
  foto: string | null;
  noSePudoMostrar?: boolean;
}) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={foto} alt="" className="size-8 rounded-full object-cover" />
    );
  }
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex size-8 items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground">
        {inicialesDelSocio(nombre, apellido)}
      </span>
      {noSePudoMostrar ? (
        <span className="max-w-24 text-[10px] leading-tight text-muted-foreground">
          No se pudo mostrar la foto.
        </span>
      ) : null}
    </span>
  );
}

export function PlanillaSocios({
  socios,
  deportesPorSocio,
  cargar,
  editar,
  borrar,
  historialPorSocio = {},
}: {
  socios: Socio[];
  /** Nombres de deportes en los que el socio es jugador (#106). */
  deportesPorSocio: DeportesPorSocio;
  /** Historial como jugador y como staff (#126), con asistencia por división-año (#133). */
  historialPorSocio?: Record<string, FichaConAsistencia>;
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
  editar: (personaId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrar: (personaId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);
  const [panel, setPanel] = useState<PanelSocio | null>(null);
  const [pending, startTransition] = useTransition();

  function confirmarBorrado(personaId: string) {
    setErrorBorrado(null);
    startTransition(async () => {
      try {
        const resultado = await borrar(personaId);
        if (!resultado.ok) {
          setErrorBorrado(resultado.error);
          return;
        }
        setConfirmando(null);
        router.refresh();
      } catch {
        setErrorBorrado("No se pudo borrar el socio. Probá de nuevo.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          El padrón de tu club. Cargá un socio nuevo o editá y borrá desde cada fila.
        </p>
        <Button
          type="button"
          onClick={() => {
            setConfirmando(null);
            setPanel({ modo: "alta" });
          }}
        >
          Cargar socio
        </Button>
      </div>
      {errorBorrado ? <p className="text-sm text-destructive">{errorBorrado}</p> : null}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[52rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Foto</th>
              <th className="px-3 py-2 font-medium">Apellido</th>
              <th className="px-3 py-2 font-medium">Nombre</th>
              <th className="px-3 py-2 font-medium">Documento</th>
              <th className="px-3 py-2 font-medium">Nacimiento</th>
              <th className="px-3 py-2 font-medium">Sexo</th>
              <th className="px-3 py-2 font-medium"> </th>
            </tr>
          </thead>
          <tbody>
            {socios.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-muted-foreground">
                  Todavía no hay socios cargados.
                </td>
              </tr>
            ) : null}
            {socios.map((socio) => {
              const avisoBorrar =
                confirmando === socio.id
                  ? textoConfirmacionBorrarSocio(deportesPorSocio[socio.id] ?? [])
                  : null;
              return (
                <tr key={socio.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2">
                    <FotoSocio
                      nombre={socio.nombre}
                      apellido={socio.apellido}
                      foto={socio.fotoUrl}
                      noSePudoMostrar={socio.fotoNoSePudoMostrar}
                    />
                  </td>
                  <td className="px-3 py-2">{socio.apellido}</td>
                  <td className="px-3 py-2">{socio.nombre}</td>
                  <td className="px-3 py-2 tabular-nums">{socio.documento}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fechaCorta(socio.nacimiento)}</td>
                  <td className="px-3 py-2">{textoSexo(socio.sexo)}</td>
                  <td className="px-3 py-2">
                    {confirmando === socio.id ? (
                      <span className="flex flex-col items-start gap-2">
                        <span className="text-xs text-muted-foreground">¿Borrar?</span>
                        {avisoBorrar ? (
                          <span className="max-w-56 text-xs text-muted-foreground">
                            {avisoBorrar}
                          </span>
                        ) : null}
                        <span className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmando(null)}
                            disabled={pending}
                          >
                            No
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            onClick={() => confirmarBorrado(socio.id)}
                            disabled={pending}
                          >
                            Borrar
                          </Button>
                        </span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setConfirmando(null);
                            setPanel({ modo: "editar", socio });
                          }}
                        >
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => {
                            setErrorBorrado(null);
                            setConfirmando(socio.id);
                          }}
                        >
                          Borrar
                        </Button>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Sheet
        open={panel !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setPanel(null);
        }}
      >
        <SheetContent className="flex w-full flex-col overflow-y-auto sm:max-w-lg">
          {panel ? (
            <FormularioSocio
              key={panel.modo === "alta" ? "alta" : panel.socio.id}
              panel={panel}
              historial={panel.modo === "editar" ? historialPorSocio[panel.socio.id] : undefined}
              documentos={socios.map((item) => item.documento)}
              guardar={(formData) =>
                panel.modo === "alta"
                  ? cargar(formData)
                  : editar(panel.socio.id, formData)
              }
              onListo={() => {
                setPanel(null);
                router.refresh();
              }}
              onCancelar={() => setPanel(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FormularioSocio({
  panel,
  historial,
  documentos,
  guardar,
  onListo,
  onCancelar,
}: {
  panel: PanelSocio;
  historial?: FichaConAsistencia;
  documentos: readonly string[];
  guardar: (formData: FormData) => Promise<ResultadoSimple>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const socio = panel.modo === "editar" ? panel.socio : null;
  const [ficha, setFicha] = useState<AltaSocio>(
    socio
      ? {
          nombre: socio.nombre,
          apellido: socio.apellido,
          documento: socio.documento,
          nacimiento: socio.nacimiento.slice(0, 10),
          sexo: socio.sexo,
        }
      : VACIO,
  );
  const [foto, setFoto] = useState<File | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [preview, setPreview] = useState<string | null>(socio?.fotoUrl ?? null);
  const previewRef = useRef<string | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(false);
  const [pendiente, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const documentoActual = socio?.documento;
  const errores = intento ? validarAltaSocio(ficha, documentos, documentoActual) : {};
  const esAlta = panel.modo === "alta";

  function campo<K extends keyof AltaSocio>(clave: K, valor: AltaSocio[K]) {
    setFicha({ ...ficha, [clave]: valor });
  }

  function elegirFoto(archivo: File | undefined) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    if (!archivo) {
      setFoto(null);
      setPreview(quitarFoto ? null : (socio?.fotoUrl ?? null));
      setErrorFoto(null);
      return;
    }
    const mensaje = validarArchivoFoto(archivo.type, archivo.size);
    if (mensaje) {
      setErrorFoto(mensaje);
      return;
    }
    const url = URL.createObjectURL(archivo);
    previewRef.current = url;
    setFoto(archivo);
    setPreview(url);
    setQuitarFoto(false);
    setErrorFoto(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setIntento(true);
    setError(null);
    const errs = validarAltaSocio(ficha, documentos, documentoActual);
    if (Object.values(errs).some(Boolean) || errorFoto) return;

    const formData = new FormData();
    formData.set("nombre", ficha.nombre);
    formData.set("apellido", ficha.apellido);
    formData.set("documento", ficha.documento);
    formData.set("nacimiento", ficha.nacimiento);
    formData.set("sexo", ficha.sexo);
    if (foto) formData.set("foto", foto);
    if (quitarFoto) formData.set("quitarFoto", "1");

    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onListo();
    });
  }

  const mostrandoFoto =
    Boolean(preview) || (!quitarFoto && !foto && Boolean(socio?.fotoUrl));

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{esAlta ? "Cargar socio" : "Editar socio"}</SheetTitle>
        <SheetDescription>
          {esAlta
            ? "Completá los datos. El socio no entra a la app."
            : `${socio!.apellido}, ${socio!.nombre}. El socio sigue sin entrar a la app.`}
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="socio-nombre">Nombre</Label>
            <Input
              id="socio-nombre"
              value={ficha.nombre}
              onChange={(e) => campo("nombre", e.target.value)}
              aria-invalid={Boolean(errores.nombre)}
            />
            {errores.nombre ? (
              <p className="text-xs text-destructive">{errores.nombre}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="socio-apellido">Apellido</Label>
            <Input
              id="socio-apellido"
              value={ficha.apellido}
              onChange={(e) => campo("apellido", e.target.value)}
              aria-invalid={Boolean(errores.apellido)}
            />
            {errores.apellido ? (
              <p className="text-xs text-destructive">{errores.apellido}</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="socio-documento">Documento</Label>
            <Input
              id="socio-documento"
              value={ficha.documento}
              onChange={(e) => campo("documento", e.target.value)}
              aria-invalid={Boolean(errores.documento)}
            />
            {errores.documento ? (
              <p className="text-xs text-destructive">{errores.documento}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="socio-nacimiento">Nacimiento</Label>
            <Input
              id="socio-nacimiento"
              type="date"
              value={ficha.nacimiento}
              onChange={(e) => campo("nacimiento", e.target.value)}
              aria-invalid={Boolean(errores.nacimiento)}
            />
            {errores.nacimiento ? (
              <p className="text-xs text-destructive">{errores.nacimiento}</p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="socio-sexo">Sexo</Label>
          <select
            id="socio-sexo"
            value={ficha.sexo}
            onChange={(e) =>
              campo(
                "sexo",
                e.target.value === "M" || e.target.value === "F" ? e.target.value : "",
              )
            }
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            aria-invalid={Boolean(errores.sexo)}
          >
            <option value="">Elegí…</option>
            <option value="M">Masculino</option>
            <option value="F">Femenino</option>
          </select>
          {errores.sexo ? (
            <p className="text-xs text-destructive">{errores.sexo}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="socio-foto">Foto (opcional)</Label>
          <div className="flex items-center gap-3">
            {mostrandoFoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview ?? socio?.fotoUrl ?? ""}
                alt=""
                className="size-12 rounded-full object-cover"
              />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
                {inicialesDelSocio(ficha.nombre, ficha.apellido)}
              </span>
            )}
            <Input
              id="socio-foto"
              type="file"
              accept={FOTO_ACCEPT}
              onChange={(e) => elegirFoto(e.target.files?.[0])}
              className="text-sm"
            />
          </div>
          {mostrandoFoto ? (
            <button
              type="button"
              className="self-start text-xs text-muted-foreground underline"
              onClick={() => {
                setQuitarFoto(true);
                setFoto(null);
                setPreview(null);
              }}
            >
              Quitar foto
            </button>
          ) : null}
          {errorFoto ? <p className="text-xs text-destructive">{errorFoto}</p> : null}
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {socio ? (
          <HistorialDelSocio ficha={historial?.ficha} gruposJugador={historial?.gruposJugador} />
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente
            ? esAlta
              ? "Cargando…"
              : "Guardando…"
            : esAlta
              ? "Cargar"
              : "Guardar"}
        </Button>
      </SheetFooter>
    </form>
  );
}
