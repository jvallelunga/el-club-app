"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CONDICION_VACIA, describirCondicion, type Condicion } from "@/dominio/condicion";
import { aniosDelSelector } from "@/dominio/division-anio";
import {
  PESTANAS_DEL_TORNEO,
  esDelFormularioDelTorneo,
  pestanaPedida,
} from "@/dominio/pestanas-de-detalle";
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
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { CampoImagen, imagenPorGuardar, type CambioDeImagen } from "@/ui/compartidos/campo-imagen";
import { Casilla } from "@/ui/compartidos/casilla";
import {
  CLASE_CAMPO,
  CLASE_OPCION,
  ResultadoDeFormulario,
  SeccionDeFormulario,
} from "@/ui/compartidos/formulario";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

const ID_FORMULARIO_TORNEO = "formulario-torneo";

/** General y Puntuación son el mismo formulario: pasar de una a otra no pierde lo cargado. */
function siguePuestoEn(destino: URL, actual: URL): boolean {
  const pestana = destino.searchParams.get("pestana") ?? undefined;
  return (
    destino.pathname === actual.pathname &&
    esDelFormularioDelTorneo(pestanaPedida(PESTANAS_DEL_TORNEO, pestana))
  );
}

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
  pestana,
}: {
  deportes: readonly DeporteParaTorneo[];
  anioEnCurso: number;
  inicial?: TorneoParaFormulario;
  soloLectura: boolean;
  deporteYAnioFijos: boolean;
  puedeBorrar: boolean;
  volverHref: string;
  /** Falta cuando solo se mira. */
  guardar?: (formData: FormData) => Promise<ResultadoConId | ResultadoSimple>;
  borrar?: () => Promise<ResultadoSimple>;
  /**
   * La parte a la vista en el detalle; sin pestaña (el alta) se ve todo. La otra
   * se esconde sin desmontarla: se guarda entero, y lo escrito sigue al pasar de una a otra.
   */
  pestana?: "general" | "puntuacion";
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
  const [logo, setLogo] = useState<CambioDeImagen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const datos = { nombre, deporteId, anio, condicion, puntuacion, desempate };
  const { hayCambios, marcarGuardado } = useCambios(
    { ...datos, logo: imagenPorGuardar(logo) },
    { activo: Boolean(inicial) && !soloLectura, conservaEn: siguePuestoEn },
  );

  const anios = useMemo(
    () => aniosDelSelector(anioEnCurso, Number(anio) || anioEnCurso),
    [anio, anioEnCurso],
  );
  const bloqueado = soloLectura || pendiente;
  const deporteFijo = bloqueado || deporteYAnioFijos;
  const veGeneral = pestana !== "puntuacion";
  const vePuntuacion = pestana !== "general";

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

  const eliminar = useMemo(
    () =>
      puedeBorrar && borrar && veGeneral ? (
        <BotonEliminar
          etiqueta="Eliminar torneo"
          titulo={`¿Eliminar ${inicial?.nombre ?? "el torneo"}?`}
          eliminar={borrar}
          volverHref={volverHref}
        />
      ) : null,
    [puedeBorrar, borrar, veGeneral, inicial?.nombre, volverHref],
  );

  const barra = useMemo(() => {
    if (soloLectura && !eliminar) return null;
    return (
      <AccionesEnFila
        izquierda={eliminar}
        secundaria={
          <Button variant="outline" asChild>
            <Link href={volverHref}>Cancelar</Link>
          </Button>
        }
        principal={
          soloLectura ? undefined : (
            <Button
              type="submit"
              form={ID_FORMULARIO_TORNEO}
              disabled={pendiente || deportes.length === 0 || (Boolean(inicial) && !hayCambios)}
            >
              {pendiente ? "Guardando…" : inicial ? "Guardar cambios" : "Crear torneo"}
            </Button>
          )
        }
      />
    );
  }, [soloLectura, eliminar, pendiente, volverHref, deportes.length, inicial, hayCambios]);
  const enBarra = useBarraDeFormulario(barra);

  return (
    <form
      id={ID_FORMULARIO_TORNEO}
      // Un campo inválido en la pestaña escondida frenaría el envío sin decir nada: valida el servidor.
      noValidate
      className="flex w-full flex-col gap-6"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (soloLectura || !guardar) return;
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
          setLogo(null);
          marcarGuardado({ ...datos, logo: null });
          setGuardado(true);
          router.refresh();
        });
      }}
    >
      {soloLectura && inicial && inicial.anio < anioEnCurso ? (
        <p className="text-sm text-muted-foreground">
          Un torneo de un año anterior se ve y no se edita.
        </p>
      ) : null}
      {deporteYAnioFijos && !soloLectura && veGeneral ? (
        <p className="text-sm text-muted-foreground">
          Desde la primera división-año anotada no se puede cambiar el deporte ni el año.
        </p>
      ) : null}

      <div hidden={!veGeneral} className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nombre">Nombre</Label>
            <Input
              className={CLASE_CAMPO}
              id="nombre"
              name="nombre"
              value={nombre}
              disabled={bloqueado}
              onChange={(evento) => setNombre(evento.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deporteId">Deporte</Label>
              <Select
                className={CLASE_CAMPO}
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
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="anio">Año</Label>
              <Select
                className={CLASE_CAMPO}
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
          {pestana && inicial && deporteId !== inicial.deporteId ? (
            <p role="status" className="text-sm text-muted-foreground">
              La puntuación y el desempate pasaron a los de {nombreDeporte}. Revisalos en su pestaña
              antes de guardar.
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="logo">
              Logo <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <CampoImagen
              id="logo"
              name="logo"
              nombreQuitar="quitarLogo"
              accept={LOGO_TORNEO_ACCEPT}
              actual={inicial?.logoUrl ?? null}
              disabled={bloqueado}
              onCambiar={setLogo}
            />
          </div>
        </div>

        <SeccionDeFormulario titulo="Condición">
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
        </SeccionDeFormulario>
      </div>

      <div hidden={!vePuntuacion} className="flex flex-col gap-6">
        <SeccionDeFormulario titulo="Puntuación">
          <div className="grid gap-4 sm:grid-cols-3">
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
            <legend className="mb-1.5 text-sm font-medium">Bonus ofensivo</legend>
            <label className={CLASE_OPCION}>
              <input
                type="radio"
                name="bonusOfensivo"
                value="ninguno"
                checked={puntuacion.bonusOfensivo === null}
                onChange={() => cambiarBonusOfensivo("ninguno")}
              />
              Sin bonus ofensivo
            </label>
            <label className={CLASE_OPCION}>
              <input
                type="radio"
                name="bonusOfensivo"
                value="tries"
                checked={puntuacion.bonusOfensivo?.tipo === "tries"}
                onChange={() => cambiarBonusOfensivo("tries")}
              />
              Al menos N tries
            </label>
            <label className={CLASE_OPCION}>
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
            <div className="grid gap-4 sm:grid-cols-2">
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
          <label className={CLASE_OPCION}>
            <Casilla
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
            <div className="grid gap-4 sm:grid-cols-2">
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
        </SeccionDeFormulario>

        <SeccionDeFormulario titulo="Desempate">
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
        </SeccionDeFormulario>
      </div>

      <ResultadoDeFormulario error={error} guardado={guardado && !hayCambios} />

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
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input
        className={CLASE_CAMPO}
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
