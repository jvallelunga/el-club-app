"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { textoConteos, type ConteosAsistencia } from "@/dominio/asistencia";
import { textoComparteCancha, textoHorario, type SedeParaEsquema } from "@/dominio/esquema-semanal";
import type { PlanDeLaSesion } from "@/dominio/plan-del-dia";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  TEXTO_SIN_SESIONES,
  divisionesQueCompartenCanchaEnSesion,
  filtroInicial,
  sesionEntraEnFiltro,
  textoFechaSesion,
  validarSesionPuntual,
  type EntradaSesionPuntual,
  type FiltroSesiones,
  type SesionEnLista,
  type SesionParaAviso,
} from "@/dominio/sesion-entrenamiento";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { CampoLugarExterno, EnlaceMaps } from "@/ui/features/deportes/campo-lugar-externo";
import { Badge } from "@/ui/nativos/badge";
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

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

type Borrador = {
  sedeId: string;
  entrada: EntradaSesionPuntual;
};

type Formulario = { tipo: "extra" } | { tipo: "reprogramar"; sesion: SesionEnLista };

function conteosVacios(): ConteosAsistencia {
  return {
    presentes: 0,
    normales: 0,
    diferenciados: 0,
    noEntreno: 0,
    ausentes: 0,
    justificados: 0,
    sinJustificar: 0,
    sinCargar: 0,
  };
}

function sedeInicial(sedes: readonly SedeParaEsquema[]): SedeParaEsquema | undefined {
  return sedes.find((sede) => sede.instalaciones.length > 0) ?? sedes[0];
}

function borradorNuevo(sedes: readonly SedeParaEsquema[]): Borrador {
  const sede = sedeInicial(sedes);
  const instalacion = sede?.instalaciones[0];
  return {
    sedeId: sede?.id ?? "",
    entrada: {
      fecha: "",
      horaInicio: "19:00",
      horaFin: "20:30",
      modoLugar: instalacion ? "instalacion" : "externo",
      instalacionId: instalacion?.id ?? "",
      nota: "",
      lugarExterno: "",
      lugarExternoMapsUrl: "",
    },
  };
}

function borradorDe(sesion: SesionEnLista, sedes: readonly SedeParaEsquema[]): Borrador {
  const sede = sesion.sedeId ? sedes.find((item) => item.id === sesion.sedeId) : sedeInicial(sedes);
  return {
    sedeId: sede?.id ?? "",
    entrada: {
      fecha: sesion.fecha,
      horaInicio: sesion.horaInicio,
      horaFin: sesion.horaFin,
      modoLugar: sesion.lugarExterno ? "externo" : "instalacion",
      instalacionId: sesion.instalacionId ?? sede?.instalaciones[0]?.id ?? "",
      nota: sesion.nota ?? "",
      lugarExterno: sesion.lugarExterno ?? "",
      lugarExternoMapsUrl: sesion.lugarExternoMapsUrl ?? "",
    },
  };
}

function tituloMes(mes: string): string {
  const [anio, numero] = mes.split("-");
  return `${MESES[Number(numero) - 1] ?? mes} ${anio}`;
}

function mesVecino(mes: string, delta: number, anio: number): string | null {
  const [anioMes, numero] = mes.split("-").map(Number);
  const fecha = new Date(Date.UTC(anioMes, numero - 1 + delta, 1));
  if (fecha.getUTCFullYear() !== anio) return null;
  return `${anio}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * Lista de sesiones de la división-año (#131). Por defecto, las próximas del
 * mes actual. Un año pasado se ve y no se edita.
 */
export function SesionesDeLaDivision({
  anio,
  hoy,
  divisionAnioId,
  soloLectura,
  sesiones,
  conteos,
  rutaAsistencia,
  otras,
  sedes,
  reprogramar,
  suspender,
  reactivar,
  agregarExtra,
  planesPorSesion = {},
  slugClub,
}: {
  anio: number;
  hoy: string;
  divisionAnioId: string | null;
  soloLectura: boolean;
  sesiones: readonly SesionEnLista[];
  conteos: Record<string, ConteosAsistencia>;
  /** Prefijo `/c/…/sesiones`, sin el id. */
  rutaAsistencia: string;
  otras: readonly SesionParaAviso[];
  sedes: readonly SedeParaEsquema[];
  reprogramar: (sesionId: string, entrada: EntradaSesionPuntual) => Promise<ResultadoSimple>;
  suspender: (sesionId: string, motivo: string) => Promise<ResultadoSimple>;
  reactivar: (sesionId: string) => Promise<ResultadoSimple>;
  agregarExtra: (entrada: EntradaSesionPuntual) => Promise<ResultadoConId>;
  planesPorSesion?: Record<string, PlanDeLaSesion>;
  slugClub?: string;
}) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroSesiones>(() => filtroInicial(anio, hoy));
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aSuspender, setASuspender] = useState<SesionEnLista | null>(null);
  const [motivo, setMotivo] = useState("");
  const [aReactivar, setAReactivar] = useState<SesionEnLista | null>(null);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const [dialogando, startDialogo] = useTransition();
  const reprogramando = formulario?.tipo === "reprogramar";
  const { hayCambios, marcarGuardado } = useCambios(borrador?.entrada, { activo: reprogramando });
  const confirmarSalida = useConfirmarSalida();

  const visibles = sesiones.filter((sesion) => sesionEntraEnFiltro(sesion.fecha, filtro, hoy));
  const mesAnterior = mesVecino(filtro.mes, -1, anio);
  const mesSiguiente = mesVecino(filtro.mes, 1, anio);
  const sedeElegida = sedes.find((sede) => sede.id === borrador?.sedeId);
  const aviso = borrador ? avisoDelBorrador(anio, divisionAnioId, formulario, borrador, otras) : null;

  function abrirExtra() {
    setFormulario({ tipo: "extra" });
    setBorrador(borradorNuevo(sedes));
    setError(null);
    setMenuId(null);
  }

  function abrirReprogramar(sesion: SesionEnLista) {
    setFormulario({ tipo: "reprogramar", sesion });
    const guardado = borradorDe(sesion, sedes);
    setBorrador(guardado);
    marcarGuardado(guardado.entrada);
    setError(null);
    setMenuId(null);
  }

  function cerrarFormulario() {
    confirmarSalida(() => {
      setFormulario(null);
      setBorrador(null);
      setError(null);
    });
  }

  function cambiarEntrada(parcial: Partial<EntradaSesionPuntual>) {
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

  function guardarBorrador() {
    if (!borrador || !formulario || guardando) return;
    const decision = validarSesionPuntual({
      anio,
      entrada: borrador.entrada,
      instalacionEsDelClub: true,
    });
    if (!decision.ok) {
      setError(decision.error);
      return;
    }
    const entrada = borrador.entrada;
    const actual = formulario;
    startGuardar(async () => {
      const resultado =
        actual.tipo === "extra"
          ? await agregarExtra(entrada)
          : await reprogramar(actual.sesion.id, entrada);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      setFormulario(null);
      setBorrador(null);
      router.refresh();
    });
  }

  function confirmarSuspension() {
    if (!aSuspender || dialogando) return;
    const id = aSuspender.id;
    const texto = motivo;
    startDialogo(async () => {
      const resultado = await suspender(id, texto);
      if (!resultado.ok) {
        setErrorDialogo(resultado.error);
        return;
      }
      setASuspender(null);
      setMotivo("");
      setErrorDialogo(null);
      router.refresh();
    });
  }

  function confirmarReactivar() {
    if (!aReactivar || dialogando) return;
    const id = aReactivar.id;
    startDialogo(async () => {
      const resultado = await reactivar(id);
      if (!resultado.ok) {
        setErrorDialogo(resultado.error);
        return;
      }
      setAReactivar(null);
      setErrorDialogo(null);
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-medium">Sesiones</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="filtro-sesiones" className="sr-only">
            Próximas o pasadas
          </Label>
          <select
            id="filtro-sesiones"
            value={filtro.modo}
            onChange={(evento) =>
              setFiltro((actual) => ({
                ...actual,
                modo: evento.target.value === "pasadas" ? "pasadas" : "proximas",
              }))
            }
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="proximas">Próximas</option>
            <option value="pasadas">Pasadas</option>
          </select>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!mesAnterior}
              aria-label="Mes anterior"
              onClick={() => {
                if (mesAnterior) setFiltro((actual) => ({ ...actual, mes: mesAnterior }));
              }}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="min-w-32 text-center text-sm">{tituloMes(filtro.mes)}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!mesSiguiente}
              aria-label="Mes siguiente"
              onClick={() => {
                if (mesSiguiente) setFiltro((actual) => ({ ...actual, mes: mesSiguiente }));
              }}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
          {soloLectura ? null : (
            <Button type="button" size="sm" onClick={abrirExtra}>
              <Plus className="size-3.5" />
              Extra
            </Button>
          )}
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{TEXTO_SIN_SESIONES}</p>
      ) : (
        <ul className="flex flex-col gap-3 p-4">
          {visibles.map((sesion) => (
            <li key={sesion.id} className="rounded-lg border border-border px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-1 text-sm">
                  <p className="font-medium">
                    {textoFechaSesion(sesion.fecha)} · {textoHorario(sesion.horaInicio, sesion.horaFin)}
                  </p>
                  <p>{sesion.lugarTexto}</p>
                  <EnlaceMaps mapsUrl={sesion.lugarExterno ? sesion.lugarExternoMapsUrl : null} />
                  <p>{textoConteos(conteos[sesion.id] ?? conteosVacios())}</p>
                  <Link
                    href={`${rutaAsistencia}/${sesion.id}?anio=${anio}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    Asistencia
                  </Link>
                  {planesPorSesion[sesion.id] && slugClub ? (
                    <Link
                      href={`/c/${slugClub}/entrenamiento/planes/${planesPorSesion[sesion.id]?.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      Plan del día
                    </Link>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    {sesion.origen === "extra" ? <Badge variant="outline">Extra</Badge> : null}
                    {sesion.modificada ? <Badge variant="outline">Modificada</Badge> : null}
                    {sesion.suspendida ? <Badge variant="destructive">Suspendida</Badge> : null}
                  </div>
                  {sesion.suspendida && sesion.motivoSuspension ? (
                    <p className="text-muted-foreground">Motivo: {sesion.motivoSuspension}</p>
                  ) : null}
                  {sesion.aviso ? (
                    <p className="text-muted-foreground" role="status">
                      {sesion.aviso}
                    </p>
                  ) : null}
                </div>
                {soloLectura ? null : (
                  <div className="relative">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-expanded={menuId === sesion.id}
                      aria-haspopup="menu"
                      onClick={() => setMenuId((actual) => (actual === sesion.id ? null : sesion.id))}
                    >
                      Acciones
                    </Button>
                    {menuId === sesion.id ? (
                      <div
                        role="menu"
                        className="absolute right-0 z-30 mt-1 flex w-52 flex-col rounded-md border border-border bg-card p-1 shadow"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          className="rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                          onClick={() => abrirReprogramar(sesion)}
                        >
                          Reprogramar
                        </button>
                        {sesion.suspendida ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                            onClick={() => {
                              setMenuId(null);
                              setErrorDialogo(null);
                              setAReactivar(sesion);
                            }}
                          >
                            Reactivar
                          </button>
                        ) : (
                          <button
                            type="button"
                            role="menuitem"
                            className="rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                            onClick={() => {
                              setMenuId(null);
                              setMotivo("");
                              setErrorDialogo(null);
                              setASuspender(sesion);
                            }}
                          >
                            Suspender
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={formulario !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !guardando) cerrarFormulario();
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {borrador && formulario ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  {formulario.tipo === "extra"
                    ? "Entrenamiento extra"
                    : `Reprogramar sesión · ${textoFechaSesion(formulario.sesion.fecha)}`}
                </SheetTitle>
                <SheetDescription>
                  {formulario.tipo === "extra"
                    ? "Una sesión suelta, fuera del esquema semanal."
                    : "Cambia solo esta fecha. El resto del esquema sigue igual."}
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 px-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sesion-fecha">Fecha</Label>
                  <Input
                    id="sesion-fecha"
                    type="date"
                    min={`${anio}-01-01`}
                    max={`${anio}-12-31`}
                    value={borrador.entrada.fecha}
                    onChange={(evento) => cambiarEntrada({ fecha: evento.target.value })}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sesion-desde">Desde</Label>
                    <Input
                      id="sesion-desde"
                      type="time"
                      value={borrador.entrada.horaInicio}
                      onChange={(evento) => cambiarEntrada({ horaInicio: evento.target.value })}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sesion-hasta">Hasta</Label>
                    <Input
                      id="sesion-hasta"
                      type="time"
                      value={borrador.entrada.horaFin}
                      onChange={(evento) => cambiarEntrada({ horaFin: evento.target.value })}
                    />
                  </div>
                </div>
                <fieldset className="flex flex-col gap-4">
                  <legend className="mb-1.5 text-sm font-medium">Lugar</legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="sesion-modo-lugar"
                      checked={borrador.entrada.modoLugar === "instalacion"}
                      onChange={() => cambiarEntrada({ modoLugar: "instalacion" })}
                    />
                    Instalación del club
                  </label>
                  {borrador.entrada.modoLugar === "instalacion" ? (
                    <div className="flex flex-col gap-4 pl-6">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="sesion-sede">Sede</Label>
                        <select
                          id="sesion-sede"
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
                        <Label htmlFor="sesion-instalacion">Instalación</Label>
                        <select
                          id="sesion-instalacion"
                          value={borrador.entrada.instalacionId}
                          onChange={(evento) => cambiarEntrada({ instalacionId: evento.target.value })}
                          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {(sedeElegida?.instalaciones ?? []).map((instalacion) => (
                            <option key={instalacion.id} value={instalacion.id}>
                              {instalacion.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="sesion-nota">Nota</Label>
                        <Input
                          id="sesion-nota"
                          value={borrador.entrada.nota}
                          maxLength={120}
                          onChange={(evento) => cambiarEntrada({ nota: evento.target.value })}
                        />
                      </div>
                    </div>
                  ) : null}
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="sesion-modo-lugar"
                      checked={borrador.entrada.modoLugar === "externo"}
                      onChange={() => cambiarEntrada({ modoLugar: "externo" })}
                    />
                    Lugar externo
                  </label>
                  {borrador.entrada.modoLugar === "externo" ? (
                    <CampoLugarExterno
                      idBase="sesion"
                      nombre={borrador.entrada.lugarExterno}
                      mapsUrl={borrador.entrada.lugarExternoMapsUrl}
                      onNombre={(valor) => cambiarEntrada({ lugarExterno: valor })}
                      onMapsUrl={(valor) => cambiarEntrada({ lugarExternoMapsUrl: valor })}
                    />
                  ) : null}
                </fieldset>
                {aviso ? (
                  <p className="text-sm text-muted-foreground" role="status">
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
                  onClick={cerrarFormulario}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={guardando || (reprogramando && !hayCambios)}
                  onClick={guardarBorrador}
                >
                  {guardando ? "Guardando…" : reprogramando ? "Guardar cambios" : "Guardar"}
                </Button>
              </SheetFooter>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aSuspender !== null}
        onCerrar={() => {
          if (!dialogando) {
            setASuspender(null);
            setErrorDialogo(null);
          }
        }}
        titulo={aSuspender ? `Suspender · ${textoFechaSesion(aSuspender.fecha)}` : "Suspender"}
        accion="Suspender"
        accionPendiente="Suspendiendo…"
        pendiente={dialogando}
        error={errorDialogo}
        onConfirmar={confirmarSuspension}
      >
        <p>La sesión queda marcada como suspendida. Podés reactivarla si fue un error.</p>
        <Label htmlFor="sesion-motivo">Motivo (opcional)</Label>
        <Input
          id="sesion-motivo"
          value={motivo}
          maxLength={200}
          placeholder="Lluvia, feriado…"
          onChange={(evento) => setMotivo(evento.target.value)}
        />
      </DialogoConfirmar>

      <DialogoConfirmar
        abierto={aReactivar !== null}
        onCerrar={() => {
          if (!dialogando) {
            setAReactivar(null);
            setErrorDialogo(null);
          }
        }}
        titulo={aReactivar ? `Reactivar · ${textoFechaSesion(aReactivar.fecha)}` : "Reactivar"}
        accion="Reactivar"
        accionPendiente="Reactivando…"
        pendiente={dialogando}
        error={errorDialogo}
        onConfirmar={confirmarReactivar}
      >
        <p>Vuelve al horario y lugar que tenía, sin el motivo de suspensión.</p>
      </DialogoConfirmar>
    </section>
  );
}

function avisoDelBorrador(
  anio: number,
  divisionAnioId: string | null,
  formulario: Formulario | null,
  borrador: Borrador,
  otras: readonly SesionParaAviso[],
): string | null {
  const decision = validarSesionPuntual({
    anio,
    entrada: borrador.entrada,
    instalacionEsDelClub: true,
  });
  if (!decision.ok) return null;
  return textoComparteCancha(
    divisionesQueCompartenCanchaEnSesion(
      {
        id: formulario?.tipo === "reprogramar" ? formulario.sesion.id : undefined,
        divisionAnioId: divisionAnioId ?? "anio-sin-grabar",
        fecha: decision.sesion.fecha,
        horaInicio: decision.sesion.horaInicio,
        horaFin: decision.sesion.horaFin,
        instalacionId: decision.sesion.instalacionId,
        suspendida: false,
      },
      otras,
    ),
  );
}
