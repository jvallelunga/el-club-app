"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, X } from "lucide-react";
import {
  DIAS_DE_SEMANA,
  TEXTO_SIN_ESQUEMA,
  divisionesQueCompartenCancha,
  textoComparteCancha,
  textoDias,
  textoHorario,
  textoLugar,
  textoPeriodo,
  validarEsquemaSemanal,
  type EntradaEsquemaSemanal,
  type EsquemaEnLista,
  type EsquemaParaAviso,
  type LugarVisible,
  type SedeParaEsquema,
} from "@/dominio/esquema-semanal";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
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

type Borrador = {
  id: string | null;
  sedeId: string;
  entrada: EntradaEsquemaSemanal;
};

function sedeInicial(sedes: readonly SedeParaEsquema[]): SedeParaEsquema | undefined {
  return sedes.find((sede) => sede.instalaciones.length > 0) ?? sedes[0];
}

function borradorNuevo(sedes: readonly SedeParaEsquema[]): Borrador {
  const sede = sedeInicial(sedes);
  const instalacion = sede?.instalaciones[0];
  return {
    id: null,
    sedeId: sede?.id ?? "",
    entrada: {
      inicio: "",
      fin: "",
      dias: [],
      horaInicio: "19:00",
      horaFin: "20:30",
      modoLugar: instalacion ? "instalacion" : "externo",
      instalacionId: instalacion?.id ?? "",
      nota: "",
      lugarExterno: "",
    },
  };
}

function borradorDe(esquema: EsquemaEnLista): Borrador {
  return {
    id: esquema.id,
    sedeId: esquema.sedeId ?? "",
    entrada: {
      inicio: esquema.inicio,
      fin: esquema.fin,
      dias: [...esquema.dias],
      horaInicio: esquema.horaInicio,
      horaFin: esquema.horaFin,
      modoLugar: esquema.lugarExterno ? "externo" : "instalacion",
      instalacionId: esquema.instalacionId ?? "",
      nota: esquema.nota ?? "",
      lugarExterno: esquema.lugarExterno ?? "",
    },
  };
}

function lugarVisible(esquema: EsquemaEnLista): LugarVisible {
  if (esquema.lugarExterno) return { tipo: "externo", texto: esquema.lugarExterno };
  return {
    tipo: "instalacion",
    sedeNombre: esquema.sedeNombre ?? "Sede",
    instalacionNombre: esquema.instalacionNombre ?? "Instalación",
    nota: esquema.nota,
  };
}

function avisoDelBorrador(
  anio: number,
  divisionAnioId: string | null,
  borrador: Borrador,
  otros: readonly EsquemaParaAviso[],
): string | null {
  const decision = validarEsquemaSemanal({
    anio,
    entrada: borrador.entrada,
    instalacionEsDelClub: true,
  });
  if (!decision.ok) return null;
  return textoComparteCancha(
    divisionesQueCompartenCancha(
      {
        ...decision.esquema,
        id: borrador.id ?? undefined,
        divisionAnioId: divisionAnioId ?? "anio-sin-grabar",
      },
      otros,
    ),
  );
}

/**
 * Esquemas semanales de una división-año (#130). Un año pasado se ve y no
 * se edita. Compartir cancha avisa y deja guardar.
 */
export function EntrenamientosDeLaDivision({
  nombreDivision,
  anio,
  divisionAnioId,
  soloLectura,
  esquemas,
  otros,
  sedes,
  guardar,
  eliminar,
}: {
  nombreDivision: string;
  anio: number;
  divisionAnioId: string | null;
  soloLectura: boolean;
  esquemas: EsquemaEnLista[];
  otros: readonly EsquemaParaAviso[];
  sedes: readonly SedeParaEsquema[];
  guardar: (esquemaId: string | null, entrada: EntradaEsquemaSemanal) => Promise<ResultadoConId>;
  eliminar: (esquemaId: string) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<EsquemaEnLista | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const [eliminando, startEliminar] = useTransition();

  const sedeElegida = sedes.find((sede) => sede.id === borrador?.sedeId);
  const aviso = borrador ? avisoDelBorrador(anio, divisionAnioId, borrador, otros) : null;

  function cambiarEntrada(parcial: Partial<EntradaEsquemaSemanal>) {
    setBorrador((actual) =>
      actual ? { ...actual, entrada: { ...actual.entrada, ...parcial } } : actual,
    );
    setError(null);
  }

  function elegirSede(sedeId: string) {
    const sede = sedes.find((item) => item.id === sedeId);
    setBorrador((actual) => {
      if (!actual) return actual;
      const sigue = sede?.instalaciones.some((item) => item.id === actual.entrada.instalacionId);
      return {
        ...actual,
        sedeId,
        entrada: {
          ...actual.entrada,
          instalacionId: sigue ? actual.entrada.instalacionId : (sede?.instalaciones[0]?.id ?? ""),
        },
      };
    });
  }

  function alternarDia(dia: number) {
    setBorrador((actual) => {
      if (!actual) return actual;
      const dias = actual.entrada.dias.includes(dia)
        ? actual.entrada.dias.filter((item) => item !== dia)
        : [...actual.entrada.dias, dia];
      return { ...actual, entrada: { ...actual.entrada, dias } };
    });
    setError(null);
  }

  function guardarBorrador() {
    if (!borrador || guardando) return;
    const decision = validarEsquemaSemanal({
      anio,
      entrada: borrador.entrada,
      instalacionEsDelClub: true,
    });
    if (!decision.ok) {
      setError(decision.error);
      return;
    }
    const id = borrador.id;
    const entrada = borrador.entrada;
    startGuardar(async () => {
      const resultado = await guardar(id, entrada);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setBorrador(null);
      router.refresh();
    });
  }

  function confirmarEliminar() {
    if (!aEliminar || eliminando) return;
    const id = aEliminar.id;
    startEliminar(async () => {
      const resultado = await eliminar(id);
      if (!resultado.ok) {
        setErrorEliminar(resultado.error);
        return;
      }
      setAEliminar(null);
      setErrorEliminar(null);
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-medium">Esquema semanal</h2>
        {soloLectura ? null : (
          <Button type="button" size="sm" onClick={() => setBorrador(borradorNuevo(sedes))}>
            <Plus className="size-3.5" />
            Agregar esquema
          </Button>
        )}
      </div>
      {esquemas.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{TEXTO_SIN_ESQUEMA}</p>
      ) : (
        <ul className="flex flex-col gap-3 p-4">
          {esquemas.map((esquema) => (
            <li key={esquema.id} className="rounded-lg border border-border px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1 text-sm">
                  <p className="font-medium">
                    {textoDias(esquema.dias)} · {textoHorario(esquema.horaInicio, esquema.horaFin)}
                  </p>
                  <p>{textoLugar(lugarVisible(esquema))}</p>
                  <p className="text-muted-foreground">{textoPeriodo(esquema.inicio, esquema.fin)}</p>
                  {esquema.aviso ? (
                    <p className="text-amber-800 dark:text-amber-200" role="status">
                      {esquema.aviso}
                    </p>
                  ) : null}
                </div>
                {soloLectura ? null : (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBorrador(borradorDe(esquema))}
                    >
                      <Pencil className="size-3.5" />
                      Editar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setErrorEliminar(null);
                        setAEliminar(esquema);
                      }}
                    >
                      <X className="size-3.5" />
                      <span className="sr-only">Eliminar esquema</span>
                    </Button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={borrador !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !guardando) {
            setBorrador(null);
            setError(null);
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {borrador ? (
            <>
              <SheetHeader>
                <SheetTitle>Esquema semanal · {nombreDivision} {anio}</SheetTitle>
                <SheetDescription>
                  Se repite entre el inicio y el fin de actividades. Si comparte cancha, se avisa y se puede guardar igual.
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="esquema-inicio">Inicio de actividades</Label>
                    <Input
                      id="esquema-inicio"
                      type="date"
                      min={`${anio}-01-01`}
                      max={`${anio}-12-31`}
                      value={borrador.entrada.inicio}
                      onChange={(evento) => cambiarEntrada({ inicio: evento.target.value })}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="esquema-fin">Fin de actividades</Label>
                    <Input
                      id="esquema-fin"
                      type="date"
                      min={`${anio}-01-01`}
                      max={`${anio}-12-31`}
                      value={borrador.entrada.fin}
                      onChange={(evento) => cambiarEntrada({ fin: evento.target.value })}
                    />
                  </div>
                </div>
                <fieldset className="flex flex-col gap-2">
                  <legend className="text-sm font-medium">Días</legend>
                  <div className="flex flex-wrap gap-2">
                    {DIAS_DE_SEMANA.map((dia) => {
                      const activo = borrador.entrada.dias.includes(dia.dia);
                      return (
                        <button
                          key={dia.dia}
                          type="button"
                          aria-pressed={activo}
                          onClick={() => alternarDia(dia.dia)}
                          className={
                            activo
                              ? "h-10 rounded-full bg-foreground px-3 text-sm font-medium text-background"
                              : "h-10 rounded-full border border-border px-3 text-sm"
                          }
                        >
                          {dia.corto}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="esquema-desde">Desde</Label>
                    <Input
                      id="esquema-desde"
                      type="time"
                      value={borrador.entrada.horaInicio}
                      onChange={(evento) => cambiarEntrada({ horaInicio: evento.target.value })}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="esquema-hasta">Hasta</Label>
                    <Input
                      id="esquema-hasta"
                      type="time"
                      value={borrador.entrada.horaFin}
                      onChange={(evento) => cambiarEntrada({ horaFin: evento.target.value })}
                    />
                  </div>
                </div>
                <fieldset className="flex flex-col gap-3">
                  <legend className="text-sm font-medium">Lugar</legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="modo-lugar"
                      checked={borrador.entrada.modoLugar === "instalacion"}
                      onChange={() => cambiarEntrada({ modoLugar: "instalacion" })}
                    />
                    Instalación del club
                  </label>
                  {borrador.entrada.modoLugar === "instalacion" ? (
                    <div className="flex flex-col gap-3 pl-6">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="esquema-sede">Sede</Label>
                        <select
                          id="esquema-sede"
                          value={borrador.sedeId}
                          onChange={(evento) => elegirSede(evento.target.value)}
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {sedes.length === 0 ? <option value="">Sin sedes</option> : null}
                          {sedes.map((sede) => (
                            <option key={sede.id} value={sede.id}>
                              {sede.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="esquema-instalacion">Instalación</Label>
                        <select
                          id="esquema-instalacion"
                          value={borrador.entrada.instalacionId}
                          onChange={(evento) => cambiarEntrada({ instalacionId: evento.target.value })}
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {(sedeElegida?.instalaciones ?? []).length === 0 ? (
                            <option value="">Esta sede no tiene instalaciones</option>
                          ) : null}
                          {(sedeElegida?.instalaciones ?? []).map((instalacion) => (
                            <option key={instalacion.id} value={instalacion.id}>
                              {instalacion.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="esquema-nota">Nota</Label>
                        <Input
                          id="esquema-nota"
                          value={borrador.entrada.nota}
                          maxLength={120}
                          placeholder="media cancha norte"
                          onChange={(evento) => cambiarEntrada({ nota: evento.target.value })}
                        />
                      </div>
                    </div>
                  ) : null}
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="modo-lugar"
                      checked={borrador.entrada.modoLugar === "externo"}
                      onChange={() => cambiarEntrada({ modoLugar: "externo" })}
                    />
                    Lugar externo
                  </label>
                  {borrador.entrada.modoLugar === "externo" ? (
                    <div className="pl-6">
                      <Label htmlFor="esquema-externo" className="sr-only">
                        Lugar externo
                      </Label>
                      <Input
                        id="esquema-externo"
                        value={borrador.entrada.lugarExterno}
                        maxLength={200}
                        placeholder="Parque Municipal"
                        onChange={(evento) => cambiarEntrada({ lugarExterno: evento.target.value })}
                      />
                    </div>
                  ) : null}
                </fieldset>
                {aviso ? (
                  <p className="text-sm text-amber-800 dark:text-amber-200" role="status">
                    {aviso}
                  </p>
                ) : null}
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
              <SheetFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={guardando}
                  onClick={() => {
                    setBorrador(null);
                    setError(null);
                  }}
                >
                  Cancelar
                </Button>
                <Button type="button" disabled={guardando} onClick={guardarBorrador}>
                  {guardando ? "Guardando…" : "Guardar"}
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aEliminar !== null}
        onCerrar={() => {
          if (!eliminando) {
            setAEliminar(null);
            setErrorEliminar(null);
          }
        }}
        titulo="Eliminar esquema"
        accion="Eliminar esquema"
        accionPendiente="Eliminando…"
        pendiente={eliminando}
        error={errorEliminar}
        onConfirmar={confirmarEliminar}
      >
        <p>
          Se borra este esquema. Las sesiones futuras sin asistencia que siguen iguales al
          esquema se van con él. Las pasadas, las que ya modificaste o suspendiste, y las que
          ya tienen asistencia cargada quedan.
        </p>
      </DialogoConfirmar>
    </section>
  );
}
