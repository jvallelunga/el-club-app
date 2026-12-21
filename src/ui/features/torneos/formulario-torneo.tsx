"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CONDICION_VACIA, describirCondicion, type Condicion } from "@/dominio/condicion";
import { aniosDelSelector } from "@/dominio/division-anio";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  criteriosDesempateDisponibles,
  desempatePorDefecto,
  ETIQUETA_CRITERIO_DESEMPATE,
  LOGO_TORNEO_ACCEPT,
  nBonusOfensivoPorDefecto,
  puntuacionPorDefecto,
  type CriterioDesempate,
  type DeporteParaTorneo,
  type PuntuacionTorneo,
  type TipoBonusOfensivo,
  type TorneoParaFormulario,
} from "@/dominio/torneo";
import { EditorCondicion } from "@/ui/compartidos/editor-condicion";
import { AccionesEnFila, useBarraDeFormulario } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

const ID_FORMULARIO_TORNEO = "formulario-torneo";

export function FormularioTorneo({
  deportes,
  anioEnCurso,
  inicial,
  soloLectura,
  deporteYAnioFijos,
  puedeBorrar,
  volverHref,
  guardar,
  borrar,
}: {
  deportes: readonly DeporteParaTorneo[];
  anioEnCurso: number;
  inicial?: TorneoParaFormulario;
  soloLectura: boolean;
  deporteYAnioFijos: boolean;
  puedeBorrar: boolean;
  volverHref: string;
  guardar: (formData: FormData) => Promise<ResultadoConId | ResultadoSimple>;
  borrar?: () => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const deporteInicial = inicial?.deporteId ?? deportes[0]?.id ?? "";
  const nombreDeporteInicial =
    deportes.find((deporte) => deporte.id === deporteInicial)?.nombre ?? "";
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [deporteId, setDeporteId] = useState(deporteInicial);
  const [anio, setAnio] = useState(String(inicial?.anio ?? anioEnCurso));
  const [condicion, setCondicion] = useState<Condicion>(inicial?.condicion ?? CONDICION_VACIA);
  const [puntuacion, setPuntuacion] = useState<PuntuacionTorneo>(
    inicial?.puntuacion ?? puntuacionPorDefecto(nombreDeporteInicial),
  );
  const [desempate, setDesempate] = useState<CriterioDesempate[]>(
    inicial?.desempate ?? desempatePorDefecto(nombreDeporteInicial),
  );
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const anios = useMemo(
    () => aniosDelSelector(anioEnCurso, Number(anio) || anioEnCurso),
    [anio, anioEnCurso],
  );
  const bloqueado = soloLectura || pendiente;
  const deporteFijo = bloqueado || deporteYAnioFijos;

  function cambiarDeporte(siguienteId: string) {
    const deporte = deportes.find((item) => item.id === siguienteId);
    setDeporteId(siguienteId);
    if (!deporte) return;
    setPuntuacion(puntuacionPorDefecto(deporte.nombre));
    setDesempate(desempatePorDefecto(deporte.nombre));
  }

  function cambiarBonusOfensivo(tipo: "ninguno" | TipoBonusOfensivo) {
    if (tipo === "ninguno") {
      setPuntuacion({ ...puntuacion, bonusOfensivo: null });
      return;
    }
    setPuntuacion({
      ...puntuacion,
      bonusOfensivo: {
        tipo,
        n: nBonusOfensivoPorDefecto(tipo),
        puntos: puntuacion.bonusOfensivo?.puntos ?? 1,
      },
    });
  }

  function mover(indice: number, delta: number) {
    const destino = indice + delta;
    if (destino < 0 || destino >= desempate.length) return;
    const copia = [...desempate];
    const [item] = copia.splice(indice, 1);
    copia.splice(destino, 0, item);
    setDesempate(copia);
  }

  function agregarCriterio(criterio: CriterioDesempate) {
    if (desempate.includes(criterio)) return;
    setDesempate([...desempate, criterio]);
  }

  const nombreDeporte = deportes.find((deporte) => deporte.id === deporteId)?.nombre ?? "";
  const disponibles = criteriosDesempateDisponibles(nombreDeporte).filter(
    (criterio) => !desempate.includes(criterio),
  );

  const borrarTorneo = useCallback(() => {
    if (!borrar) return;
    setError(null);
    startTransition(async () => {
      const resultado = await borrar();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      router.push(volverHref);
      router.refresh();
    });
  }, [borrar, router, volverHref]);

  const barra = useMemo(() => {
    if (soloLectura && !(puedeBorrar && borrar)) return null;
    return (
      <AccionesEnFila
        secundaria={
          <>
            {puedeBorrar && borrar ? (
              <Button type="button" variant="outline" disabled={pendiente} onClick={borrarTorneo}>
                Borrar torneo
              </Button>
            ) : null}
            <Button variant="outline" asChild>
              <Link href={volverHref}>Cancelar</Link>
            </Button>
          </>
        }
        principal={
          soloLectura ? undefined : (
            <Button type="submit" form={ID_FORMULARIO_TORNEO} disabled={pendiente || deportes.length === 0}>
              {pendiente ? "Guardando…" : "Guardar"}
            </Button>
          )
        }
      />
    );
  }, [soloLectura, puedeBorrar, borrar, pendiente, borrarTorneo, volverHref, deportes.length]);
  const enBarra = useBarraDeFormulario(barra);

  return (
    <form
      id={ID_FORMULARIO_TORNEO}
      className="flex w-full flex-col gap-6"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (soloLectura) return;
        const form = new FormData(evento.currentTarget);
        setError(null);
        startTransition(async () => {
          const resultado = await guardar(form);
          if (!resultado.ok) {
            setError(resultado.error);
            return;
          }
          if ("id" in resultado) {
            router.push(`${volverHref}/${resultado.id}`);
            router.refresh();
            return;
          }
          router.refresh();
        });
      }}
    >
      {soloLectura && inicial && inicial.anio < anioEnCurso ? (
        <p className="text-sm text-muted-foreground">
          Un torneo de un año anterior se ve y no se edita.
        </p>
      ) : null}
      {deporteYAnioFijos && !soloLectura ? (
        <p className="text-sm text-muted-foreground">
          Desde la primera división-año anotada no se puede cambiar el deporte ni el año.
        </p>
      ) : null}

      <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <h2 className="font-display text-xl uppercase">Datos del torneo</h2>
        <div className="flex flex-col gap-1">
          <Label htmlFor="nombre">Nombre</Label>
          <Input
            id="nombre"
            name="nombre"
            value={nombre}
            disabled={bloqueado}
            onChange={(evento) => setNombre(evento.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="deporteId">Deporte</Label>
            <Select
              id="deporteId"
              name="deporteId"
              value={deporteId}
              disabled={deporteFijo}
              onChange={(evento) => cambiarDeporte(evento.target.value)}
            >
              {deportes.map((deporte) => (
                <option key={deporte.id} value={deporte.id}>
                  {deporte.nombre}
                </option>
              ))}
            </Select>
            {deporteFijo ? <input type="hidden" name="deporteId" value={deporteId} /> : null}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="anio">Año</Label>
            <Select
              id="anio"
              name="anio"
              value={anio}
              disabled={deporteFijo}
              onChange={(evento) => setAnio(evento.target.value)}
            >
              {anios
                .filter((item) => item >= anioEnCurso || String(item) === anio)
                .map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
            </Select>
            {deporteFijo ? <input type="hidden" name="anio" value={anio} /> : null}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="logo">Logo opcional</Label>
          {inicial?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={inicial.logoUrl} alt="" className="h-16 w-16 rounded-md object-contain" />
          ) : null}
          <Input id="logo" name="logo" type="file" accept={LOGO_TORNEO_ACCEPT} disabled={bloqueado} />
          {inicial?.logoUrl && !soloLectura ? (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="quitarLogo" value="si" disabled={bloqueado} />
              Quitar el logo
            </label>
          ) : null}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <h2 className="font-display text-xl uppercase">Condición</h2>
        <p className="text-sm text-muted-foreground">
          Sin chequeos, puede jugar cualquier jugador de ese deporte en ese año.
        </p>
        <input type="hidden" name="condicion" value={JSON.stringify(condicion)} />
        {soloLectura ? (
          <p className="text-sm">
            {condicion.items.length === 0
              ? "Sin chequeos: puede jugar cualquier jugador de ese deporte en ese año."
              : describirCondicion(condicion)}
          </p>
        ) : (
          <EditorCondicion
            etiqueta="Condición del torneo"
            condicion={condicion}
            onChange={setCondicion}
          />
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <h2 className="font-display text-xl uppercase">Puntuación</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <CampoNumero
            id="ganado"
            etiqueta="Ganado"
            valor={puntuacion.ganado}
            disabled={bloqueado}
            onChange={(ganado) => setPuntuacion({ ...puntuacion, ganado })}
          />
          <CampoNumero
            id="empate"
            etiqueta="Empate"
            valor={puntuacion.empate}
            disabled={bloqueado}
            onChange={(empate) => setPuntuacion({ ...puntuacion, empate })}
          />
          <CampoNumero
            id="perdido"
            etiqueta="Perdido"
            valor={puntuacion.perdido}
            disabled={bloqueado}
            onChange={(perdido) => setPuntuacion({ ...puntuacion, perdido })}
          />
        </div>
        <fieldset className="flex flex-col gap-2" disabled={bloqueado}>
          <legend className="text-sm font-medium">Bonus ofensivo</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="bonusOfensivo"
              value="ninguno"
              checked={puntuacion.bonusOfensivo === null}
              onChange={() => cambiarBonusOfensivo("ninguno")}
            />
            Sin bonus ofensivo
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="bonusOfensivo"
              value="tries"
              checked={puntuacion.bonusOfensivo?.tipo === "tries"}
              onChange={() => cambiarBonusOfensivo("tries")}
            />
            Al menos N tries
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="bonusOfensivo"
              value="diferencia"
              checked={puntuacion.bonusOfensivo?.tipo === "diferencia"}
              onChange={() => cambiarBonusOfensivo("diferencia")}
            />
            N tries más que el rival
          </label>
        </fieldset>
        {puntuacion.bonusOfensivo ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoNumero
              id="bonusOfensivoN"
              etiqueta="N"
              valor={puntuacion.bonusOfensivo.n}
              disabled={bloqueado}
              onChange={(n) =>
                setPuntuacion({
                  ...puntuacion,
                  bonusOfensivo: puntuacion.bonusOfensivo
                    ? { ...puntuacion.bonusOfensivo, n }
                    : null,
                })
              }
            />
            <CampoNumero
              id="bonusOfensivoPuntos"
              etiqueta="Puntos"
              valor={puntuacion.bonusOfensivo.puntos}
              disabled={bloqueado}
              onChange={(puntos) =>
                setPuntuacion({
                  ...puntuacion,
                  bonusOfensivo: puntuacion.bonusOfensivo
                    ? { ...puntuacion.bonusOfensivo, puntos }
                    : null,
                })
              }
            />
          </div>
        ) : (
          <>
            <input type="hidden" name="bonusOfensivoN" value="4" />
            <input type="hidden" name="bonusOfensivoPuntos" value="1" />
          </>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="bonusDefensivo"
            value="si"
            checked={puntuacion.bonusDefensivo !== null}
            disabled={bloqueado}
            onChange={(evento) =>
              setPuntuacion({
                ...puntuacion,
                bonusDefensivo: evento.target.checked
                  ? { margen: puntuacion.bonusDefensivo?.margen ?? 7, puntos: 1 }
                  : null,
              })
            }
          />
          Bonus por perder por un margen o menos
        </label>
        {puntuacion.bonusDefensivo ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoNumero
              id="bonusDefensivoMargen"
              etiqueta="Perdió por, o menos"
              valor={puntuacion.bonusDefensivo.margen}
              disabled={bloqueado}
              onChange={(margen) =>
                setPuntuacion({
                  ...puntuacion,
                  bonusDefensivo: puntuacion.bonusDefensivo
                    ? { ...puntuacion.bonusDefensivo, margen }
                    : null,
                })
              }
            />
            <CampoNumero
              id="bonusDefensivoPuntos"
              etiqueta="Puntos"
              valor={puntuacion.bonusDefensivo.puntos}
              disabled={bloqueado}
              onChange={(puntos) =>
                setPuntuacion({
                  ...puntuacion,
                  bonusDefensivo: puntuacion.bonusDefensivo
                    ? { ...puntuacion.bonusDefensivo, puntos }
                    : null,
                })
              }
            />
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-md border border-border bg-card p-4">
        <h2 className="font-display text-xl uppercase">Desempate</h2>
        <ol className="flex flex-col gap-2">
          {desempate.map((criterio, indice) => (
            <li
              key={criterio}
              className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm"
            >
              <span>
                {indice + 1}. {ETIQUETA_CRITERIO_DESEMPATE[criterio]}
              </span>
              <input type="hidden" name="desempate" value={criterio} />
              {soloLectura ? null : (
                <span className="flex gap-1">
                  <Button type="button" variant="outline" size="sm" onClick={() => mover(indice, -1)}>
                    Subir
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => mover(indice, 1)}>
                    Bajar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDesempate(desempate.filter((item) => item !== criterio))}
                  >
                    Sacar
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ol>
        {!soloLectura && disponibles.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {disponibles.map((criterio) => (
              <Button
                key={criterio}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => agregarCriterio(criterio)}
              >
                Sumar {ETIQUETA_CRITERIO_DESEMPATE[criterio]}
              </Button>
            ))}
          </div>
        ) : null}
      </section>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {enBarra ? null : barra}
    </form>
  );
}

function CampoNumero({
  id,
  etiqueta,
  valor,
  disabled,
  onChange,
}: {
  id: string;
  etiqueta: string;
  valor: number;
  disabled: boolean;
  onChange: (valor: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        id={id}
        name={id}
        inputMode="numeric"
        value={Number.isFinite(valor) ? String(valor) : ""}
        disabled={disabled}
        onChange={(evento) => onChange(Number(evento.target.value))}
      />
    </div>
  );
}
