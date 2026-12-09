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
  borrar,
}: {
  socios: Socio[];
  /** Nombres de deportes en los que el socio es jugador (#106). */
  deportesPorSocio: DeportesPorSocio;
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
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
  const [pending, startTransition] = useTransition();
  const errores: ErroresAltaSocio = intento
    ? validarAltaSocio(borrador, socios.map((socio) => socio.documento))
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
                    cambiar({ sexo: evento.target.value === "M" || evento.target.value === "F" ? evento.target.value : "" })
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
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
