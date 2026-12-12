"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
  type ErroresAltaSocio,
  type Socio,
} from "@/dominio/socios";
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

function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.slice(0, 10).split("-");
  if (!anio || !mes || !dia) return iso;
  return `${dia}/${mes}/${anio}`;
}

function textoSexo(sexo: Socio["sexo"]): string {
  return sexo === "M" ? "Masculino" : "Femenino";
}

function ErrorCampo({ texto }: { texto?: string }) {
  if (!texto) return null;
  return <p className="mt-1 text-xs text-destructive">{texto}</p>;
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
}: {
  socios: Socio[];
  /** Nombres de deportes en los que el socio es jugador (#106). */
  deportesPorSocio: DeportesPorSocio;
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
  editar: (socioId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrar: (socioId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [borrador, setBorrador] = useState<AltaSocio>(VACIO);
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoKey, setFotoKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [intento, setIntento] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);
  const [editando, setEditando] = useState<Socio | null>(null);
  const [pending, startTransition] = useTransition();
  const errores: ErroresAltaSocio = intento
    ? validarAltaSocio(
        borrador,
        socios.map((socio) => socio.documento),
      )
    : {};
  const visibles = errores;

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function cambiar(parcial: Partial<AltaSocio>) {
    setBorrador({ ...borrador, ...parcial });
  }

  function elegirFoto(archivo: File | undefined) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    if (!archivo) {
      setFoto(null);
      setPreview(null);
      setErrorFoto(null);
      setFotoKey((n) => n + 1);
      return;
    }
    const error = validarArchivoFoto(archivo.type, archivo.size);
    setErrorFoto(error);
    if (error) {
      setFoto(null);
      setPreview(null);
      setFotoKey((n) => n + 1);
      return;
    }
    const url = URL.createObjectURL(archivo);
    previewRef.current = url;
    setFoto(archivo);
    setPreview(url);
  }

  function limpiarAlta() {
    setBorrador(VACIO);
    setErrorFoto(null);
    setErrorServidor(null);
    setIntento(false);
    elegirFoto(undefined);
  }

  function enviar() {
    setIntento(true);
    setErrorServidor(null);
    const siguientes = validarAltaSocio(
      borrador,
      socios.map((socio) => socio.documento),
    );
    if (Object.keys(siguientes).length > 0 || errorFoto) return;

    const formData = new FormData();
    formData.set("nombre", borrador.nombre);
    formData.set("apellido", borrador.apellido);
    formData.set("documento", borrador.documento);
    formData.set("nacimiento", borrador.nacimiento);
    formData.set("sexo", borrador.sexo);
    if (foto) formData.set("foto", foto);

    startTransition(async () => {
      try {
        const resultado = await cargar(formData);
        if (!resultado.ok) {
          setErrorServidor(resultado.error);
          return;
        }
        limpiarAlta();
        router.refresh();
      } catch {
        setErrorServidor("No se pudo cargar el socio. Probá de nuevo.");
      }
    });
  }

  function confirmarBorrado(socioId: string) {
    setErrorBorrado(null);
    startTransition(async () => {
      try {
        const resultado = await borrar(socioId);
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
      <p className="max-w-2xl text-sm text-muted-foreground">
        El padrón es una planilla. La primera fila es el alta: se completa y se carga ahí mismo.
        En cada fila podés editar o borrar.
      </p>
      {errorServidor ? <p className="text-sm text-destructive">{errorServidor}</p> : null}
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
            <tr className="border-b border-border bg-muted/40 align-top">
              <td className="px-3 py-3">
                <label className="flex flex-col items-start gap-1 text-xs text-muted-foreground">
                  <FotoSocio
                    nombre={borrador.nombre}
                    apellido={borrador.apellido}
                    foto={preview}
                  />
                  Foto
                  <input
                    key={fotoKey}
                    type="file"
                    accept={FOTO_ACCEPT}
                    aria-label="Foto del socio nuevo"
                    className="sr-only"
                    onChange={(evento) => elegirFoto(evento.target.files?.[0])}
                  />
                </label>
                <ErrorCampo texto={errorFoto ?? undefined} />
                {errorFoto ? (
                  <button
                    type="button"
                    className="mt-1 text-xs underline"
                    onClick={() => elegirFoto(undefined)}
                  >
                    Seguir sin foto
                  </button>
                ) : null}
              </td>
              <td className="px-3 py-3">
                <Input
                  aria-label="Apellido"
                  value={borrador.apellido}
                  onChange={(evento) => cambiar({ apellido: evento.target.value })}
                  aria-invalid={Boolean(visibles.apellido)}
                  autoComplete="off"
                />
                <ErrorCampo texto={visibles.apellido} />
              </td>
              <td className="px-3 py-3">
                <Input
                  aria-label="Nombre"
                  value={borrador.nombre}
                  onChange={(evento) => cambiar({ nombre: evento.target.value })}
                  aria-invalid={Boolean(visibles.nombre)}
                  autoComplete="off"
                />
                <ErrorCampo texto={visibles.nombre} />
              </td>
              <td className="px-3 py-3">
                <Input
                  aria-label="Documento"
                  value={borrador.documento}
                  onChange={(evento) => cambiar({ documento: evento.target.value })}
                  aria-invalid={Boolean(visibles.documento)}
                  autoComplete="off"
                />
                <ErrorCampo texto={visibles.documento} />
              </td>
              <td className="px-3 py-3">
                <Input
                  aria-label="Fecha de nacimiento"
                  type="date"
                  value={borrador.nacimiento}
                  onChange={(evento) => cambiar({ nacimiento: evento.target.value })}
                  aria-invalid={Boolean(visibles.nacimiento)}
                />
                <ErrorCampo texto={visibles.nacimiento} />
              </td>
              <td className="px-3 py-3">
                <select
                  aria-label="Sexo"
                  value={borrador.sexo}
                  onChange={(evento) =>
                    cambiar({
                      sexo:
                        evento.target.value === "M" || evento.target.value === "F"
                          ? evento.target.value
                          : "",
                    })
                  }
                  className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  aria-invalid={Boolean(visibles.sexo)}
                >
                  <option value="">Elegí</option>
                  <option value="M">Masculino</option>
                  <option value="F">Femenino</option>
                </select>
                <ErrorCampo texto={visibles.sexo} />
              </td>
              <td className="px-3 py-3">
                <Button type="button" onClick={enviar} disabled={pending}>
                  Cargar
                </Button>
              </td>
            </tr>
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
                            setEditando(socio);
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
        open={editando !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setEditando(null);
        }}
      >
        <SheetContent className="flex w-full flex-col sm:max-w-md">
          {editando ? (
            <FormularioEditarSocio
              key={editando.id}
              socio={editando}
              documentos={socios.map((item) => item.documento)}
              guardar={(formData) => editar(editando.id, formData)}
              onListo={() => {
                setEditando(null);
                router.refresh();
              }}
              onCancelar={() => setEditando(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FormularioEditarSocio({
  socio,
  documentos,
  guardar,
  onListo,
  onCancelar,
}: {
  socio: Socio;
  documentos: readonly string[];
  guardar: (formData: FormData) => Promise<ResultadoSimple>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [ficha, setFicha] = useState<AltaSocio>({
    nombre: socio.nombre,
    apellido: socio.apellido,
    documento: socio.documento,
    nacimiento: socio.nacimiento.slice(0, 10),
    sexo: socio.sexo,
  });
  const [foto, setFoto] = useState<File | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [preview, setPreview] = useState<string | null>(socio.fotoUrl);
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

  const errores = intento
    ? validarAltaSocio(ficha, documentos, socio.documento)
    : {};

  function campo<K extends keyof AltaSocio>(clave: K, valor: AltaSocio[K]) {
    setFicha({ ...ficha, [clave]: valor });
  }

  function elegirFoto(archivo: File | undefined) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    if (!archivo) {
      setFoto(null);
      setPreview(quitarFoto ? null : socio.fotoUrl);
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
    const errs = validarAltaSocio(ficha, documentos, socio.documento);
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

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Editar socio</SheetTitle>
        <SheetDescription>
          {socio.apellido}, {socio.nombre}. El socio sigue sin entrar a la app.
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
            {preview || (!quitarFoto && !foto && socio.fotoUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview ?? socio.fotoUrl ?? ""}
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
          {(preview || socio.fotoUrl) && !quitarFoto ? (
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
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar"}
        </Button>
      </SheetFooter>
    </form>
  );
}
