"use client";

/** PROTOTIPO (#55), variante A: lista para recorrer y un panel lateral para cargar. */

import { useState } from "react";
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
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import {
  BORRADOR_VACIO,
  edadCumplida,
  fechaCorta,
  hayErrores,
  nombreCompleto,
  textoSexo,
  validarBorrador,
  type Borrador,
  type ErroresSocio,
  type ResultadoCarga,
  type Socio,
} from "./datos";
import { CAMPO, ErrorCampo, FotoSocio, fotoDesdeArchivo } from "./piezas";

export function VarianteA({
  socios,
  cargar,
  borrar,
}: {
  socios: Socio[];
  cargar: (borrador: Borrador) => ResultadoCarga;
  borrar: (id: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [aBorrar, setABorrar] = useState<Socio | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-md text-sm text-muted-foreground">
          El padrón del club, para recorrerlo. Cargar abre un panel al costado.
        </p>
        <Button type="button" className="h-10 shrink-0" onClick={() => setAbierto(true)}>
          Cargar socio
        </Button>
      </div>

      {socios.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          Todavía no hay socios. Cargá el primero.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {socios.map((socio) => (
            <li key={socio.id} className="flex items-center gap-3 px-4 py-3">
              <FotoSocio
                nombre={socio.nombre}
                apellido={socio.apellido}
                foto={socio.foto}
                className="size-10 shrink-0 rounded-lg text-xs"
              />
              <div className="min-w-0 flex-1">
                <span className="block truncate font-medium">{nombreCompleto(socio)}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {socio.documento} · {fechaCorta(socio.nacimiento)} · {edadCumplida(socio.nacimiento)} años ·{" "}
                  {textoSexo(socio.sexo)}
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="shrink-0 text-destructive"
                onClick={() => setABorrar(socio)}
              >
                Borrar
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent className="w-full data-[side=right]:sm:max-w-md">
          {abierto ? (
            <FormularioAlta
              socios={socios}
              onCancelar={() => setAbierto(false)}
              onCargar={(borrador) => {
                const resultado = cargar(borrador);
                if (!resultado.ok) return resultado.errores;
                setAbierto(false);
                return null;
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aBorrar !== null}
        onCerrar={() => setABorrar(null)}
        titulo={aBorrar ? `¿Borrar a ${aBorrar.nombre} ${aBorrar.apellido}?` : "Borrar socio"}
        accion="Borrar socio"
        accionPendiente="Borrando…"
        onConfirmar={() => {
          if (!aBorrar) return;
          borrar(aBorrar.id);
          setABorrar(null);
        }}
      >
        <p>Deja de ser socio de Los Cardos. Esta acción no se puede deshacer.</p>
      </DialogoConfirmar>
    </div>
  );
}

function FormularioAlta({
  socios,
  onCargar,
  onCancelar,
}: {
  socios: Socio[];
  onCargar: (borrador: Borrador) => ErroresSocio | null;
  onCancelar: () => void;
}) {
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO);
  const [errores, setErrores] = useState<ErroresSocio>({});
  const [intento, setIntento] = useState(false);
  const visibles = intento ? errores : {};

  function cambiar(parcial: Partial<Borrador>) {
    const siguiente = { ...borrador, ...parcial };
    setBorrador(siguiente);
    if (intento) setErrores(validarBorrador(siguiente, socios));
  }

  return (
    <form
      className="flex h-full flex-col"
      onSubmit={(evento) => {
        evento.preventDefault();
        setIntento(true);
        const siguientes = validarBorrador(borrador, socios);
        setErrores(siguientes);
        if (hayErrores(siguientes)) return;
        const resultado = onCargar(borrador);
        if (resultado) setErrores(resultado);
      }}
    >
      <SheetHeader>
        <SheetTitle>Cargar socio</SheetTitle>
        <SheetDescription>Nombre, apellido, documento, nacimiento y sexo. La foto es opcional.</SheetDescription>
      </SheetHeader>
      <div className="flex flex-1 flex-col gap-4 overflow-auto px-4">
        <div className="flex items-center gap-3">
          <FotoSocio
            nombre={borrador.nombre || "?"}
            apellido={borrador.apellido || "?"}
            foto={borrador.foto}
            className="size-16 rounded-lg text-lg"
          />
          <Label className="text-sm">
            Foto
            <Input
              type="file"
              accept="image/*"
              className="mt-2 h-10 text-sm"
              onChange={(evento) =>
                cambiar({ foto: fotoDesdeArchivo(evento.target.files?.[0]) })
              }
            />
          </Label>
        </div>
        <Campo
          id="alta-nombre"
          etiqueta="Nombre"
          valor={borrador.nombre}
          error={visibles.nombre}
          onChange={(nombre) => cambiar({ nombre })}
        />
        <Campo
          id="alta-apellido"
          etiqueta="Apellido"
          valor={borrador.apellido}
          error={visibles.apellido}
          onChange={(apellido) => cambiar({ apellido })}
        />
        <Campo
          id="alta-documento"
          etiqueta="Documento"
          valor={borrador.documento}
          error={visibles.documento}
          onChange={(documento) => cambiar({ documento })}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="alta-nacimiento">Fecha de nacimiento</Label>
          <Input
            id="alta-nacimiento"
            type="date"
            value={borrador.nacimiento}
            onChange={(evento) => cambiar({ nacimiento: evento.target.value })}
            className={CAMPO}
            aria-invalid={Boolean(visibles.nacimiento)}
          />
          <ErrorCampo texto={visibles.nacimiento} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="alta-sexo">Sexo</Label>
          <select
            id="alta-sexo"
            value={borrador.sexo}
            onChange={(evento) => cambiar({ sexo: evento.target.value as Borrador["sexo"] })}
            className={`${CAMPO} w-full border border-input bg-transparent`}
            aria-invalid={Boolean(visibles.sexo)}
          >
            <option value="">Elegí</option>
            <option value="M">Masculino</option>
            <option value="F">Femenino</option>
          </select>
          <ErrorCampo texto={visibles.sexo} />
        </div>
      </div>
      <SheetFooter>
        <Button type="submit" className="h-11">
          Cargar socio
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={onCancelar}>
          Cancelar
        </Button>
      </SheetFooter>
    </form>
  );
}

function Campo({
  id,
  etiqueta,
  valor,
  error,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  error?: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        className={CAMPO}
        aria-invalid={Boolean(error)}
        autoComplete="off"
      />
      <ErrorCampo texto={error} />
    </div>
  );
}
