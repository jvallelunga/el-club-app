"use client";

/** PROTOTIPO (#55), variante B: el alta es la primera fila de la planilla. */

import { useState } from "react";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import {
  BORRADOR_VACIO,
  fechaCorta,
  hayErrores,
  textoSexo,
  validarBorrador,
  type Borrador,
  type ErroresSocio,
  type ResultadoCarga,
  type Socio,
} from "./datos";
import { ErrorCampo, FotoSocio, fotoDesdeArchivo } from "./piezas";

const CELDA = "h-10 rounded-lg px-2 text-sm";

export function VarianteB({
  socios,
  cargar,
  borrar,
}: {
  socios: Socio[];
  cargar: (borrador: Borrador) => ResultadoCarga;
  borrar: (id: string) => void;
}) {
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO);
  const [errores, setErrores] = useState<ErroresSocio>({});
  const [intento, setIntento] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const visibles = intento ? errores : {};

  function cambiar(parcial: Partial<Borrador>) {
    const siguiente = { ...borrador, ...parcial };
    setBorrador(siguiente);
    if (intento) setErrores(validarBorrador(siguiente, socios));
  }

  function enviar() {
    setIntento(true);
    const siguientes = validarBorrador(borrador, socios);
    setErrores(siguientes);
    if (hayErrores(siguientes)) return;
    const resultado = cargar(borrador);
    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }
    setBorrador(BORRADOR_VACIO);
    setErrores({});
    setIntento(false);
  }

  return (
    <div className="flex flex-col gap-3 pb-24">
      <p className="max-w-2xl text-sm text-muted-foreground">
        El padrón es una planilla. La primera fila es el alta: se completa y se carga ahí mismo.
      </p>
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
                    nombre={borrador.nombre || "?"}
                    apellido={borrador.apellido || "?"}
                    foto={borrador.foto}
                    className="size-10 rounded-full text-xs"
                  />
                  Foto
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Foto del socio nuevo"
                    className="sr-only"
                    onChange={(evento) =>
                      cambiar({ foto: fotoDesdeArchivo(evento.target.files?.[0]) })
                    }
                  />
                </label>
              </td>
              <td className="px-3 py-3">
                <Input
                  aria-label="Apellido"
                  value={borrador.apellido}
                  onChange={(evento) => cambiar({ apellido: evento.target.value })}
                  className={CELDA}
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
                  className={CELDA}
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
                  className={CELDA}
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
                  className={CELDA}
                  aria-invalid={Boolean(visibles.nacimiento)}
                />
                <ErrorCampo texto={visibles.nacimiento} />
              </td>
              <td className="px-3 py-3">
                <select
                  aria-label="Sexo"
                  value={borrador.sexo}
                  onChange={(evento) => cambiar({ sexo: evento.target.value as Borrador["sexo"] })}
                  className={`${CELDA} w-full border border-input bg-transparent`}
                  aria-invalid={Boolean(visibles.sexo)}
                >
                  <option value="">Elegí</option>
                  <option value="M">Masculino</option>
                  <option value="F">Femenino</option>
                </select>
                <ErrorCampo texto={visibles.sexo} />
              </td>
              <td className="px-3 py-3">
                <Button type="button" className="h-10" onClick={enviar}>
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
            {socios.map((socio) => (
              <tr key={socio.id} className="border-b border-border last:border-0">
                <td className="px-3 py-2">
                  <FotoSocio
                    nombre={socio.nombre}
                    apellido={socio.apellido}
                    foto={socio.foto}
                    className="size-8 rounded-full text-[10px]"
                  />
                </td>
                <td className="px-3 py-2">{socio.apellido}</td>
                <td className="px-3 py-2">{socio.nombre}</td>
                <td className="px-3 py-2 tabular-nums">{socio.documento}</td>
                <td className="px-3 py-2 whitespace-nowrap">{fechaCorta(socio.nacimiento)}</td>
                <td className="px-3 py-2">{textoSexo(socio.sexo)}</td>
                <td className="px-3 py-2">
                  {confirmando === socio.id ? (
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">¿Borrar?</span>
                      <Button type="button" variant="outline" className="h-8" onClick={() => setConfirmando(null)}>
                        No
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="h-8"
                        onClick={() => {
                          borrar(socio.id);
                          setConfirmando(null);
                        }}
                      >
                        Borrar
                      </Button>
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => setConfirmando(socio.id)}
                    >
                      Borrar
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
