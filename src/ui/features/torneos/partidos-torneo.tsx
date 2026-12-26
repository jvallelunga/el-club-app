"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  clubJuegaPartido,
  etiquetaNoPresentado,
  puedeBorrarPartido,
  puedeCambiarParticipantes,
  puedeEnviarResultado,
  textoMarcador,
  type FilaTablaPosiciones,
  type LadoNoPresentado,
  type LugarDisponible,
  type MarcadorCorto,
  type ParticipanteParaPartido,
  type PartidoEnFicha,
  type TipoLugarPartido,
} from "@/dominio/partido-torneo";
import type { Condicion } from "@/dominio/condicion";
import {
  claveJugadoresDelPartido,
  equipoOcupadoEseDia,
  jugadoresParaElPartido,
  puedeElegirJugadores,
  type JugadorEnLista,
  type JugadoresDePartidos,
} from "@/dominio/jugador-partido-torneo";
import type { ResultadoSimple } from "@/dominio/resultado";
import { Badge } from "@/ui/nativos/badge";
import { useCambiosDeFormulario, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

export function PartidosTorneo({
  esCreador,
  clubId,
  puedeGestionar,
  soloLectura,
  rugby,
  participantes,
  lugares,
  partidos,
  tabla,
  cargar,
  editar,
  borrar,
  enviar,
  confirmar,
  borrarResultado,
  descartar,
  marcarNoPresentacion,
  jugadores,
  divisionesDondeElige = [],
  condicion,
  anio,
  elegirJugador,
  sacarJugador,
}: {
  esCreador: boolean;
  clubId: string | null;
  puedeGestionar: boolean;
  soloLectura: boolean;
  rugby: boolean;
  participantes: readonly ParticipanteParaPartido[];
  lugares: readonly LugarDisponible[];
  partidos: readonly PartidoEnFicha[];
  tabla: readonly FilaTablaPosiciones[];
  cargar: (formData: FormData) => Promise<ResultadoSimple>;
  editar: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrar: (partidoId: string) => Promise<ResultadoSimple>;
  enviar?: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  confirmar: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrarResultado: (partidoId: string) => Promise<ResultadoSimple>;
  descartar: (partidoId: string) => Promise<ResultadoSimple>;
  marcarNoPresentacion: (
    partidoId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
  jugadores?: JugadoresDePartidos;
  divisionesDondeElige?: readonly string[];
  condicion?: Condicion;
  anio?: number;
  elegirJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
  sacarJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const confirmarSalida = useConfirmarSalida();
  const [elegido, setElegido] = useState(partidos[0]?.id ?? "");
  const actual = partidos.find((item) => item.id === elegido) ?? partidos[0] ?? null;
  const nombre = useMemo(() => {
    const mapa = new Map(participantes.map((item) => [item.id, item.nombre]));
    return (id: string) => mapa.get(id) ?? id;
  }, [participantes]);
  const participante = useMemo(() => {
    const mapa = new Map(participantes.map((item) => [item.id, item]));
    return (id: string) => mapa.get(id);
  }, [participantes]);
  const edita = esCreador && puedeGestionar && !soloLectura;

  function correr(accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) {
    setError(null);
    startTransition(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      alGuardar?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {edita ? (
        <FormularioPartido
          participantes={participantes}
          lugares={lugares}
          pendiente={pendiente}
          enviar={(form) => correr(() => cargar(form))}
          titulo="Cargar partido"
          boton="Cargar partido"
        />
      ) : null}

      <div className="grid gap-6 md:grid-cols-[minmax(0,18rem)_1fr]">
        <div className="flex flex-col gap-4">
          <h2 className="text-sm font-medium">Partidos</h2>
          {partidos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay partidos.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {partidos.map((partido) => {
                const activo = actual?.id === partido.id;
                return (
                  <li key={partido.id}>
                    <button
                      type="button"
                      onClick={() => confirmarSalida(() => setElegido(partido.id))}
                      className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                        activo
                          ? "border-primary bg-muted"
                          : "border-border"
                      }`}
                    >
                      <span className="block font-medium">
                        {nombre(partido.localId)} vs {nombre(partido.visitanteId)}
                      </span>
                      <span className="block text-muted-foreground">
                        {partido.fecha} · {partido.hora} ·{" "}
                        {marcadorDeLista(partido, esCreador, clubId, rugby)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-border p-4">
          {actual ? (
            <FichaPartido
              key={actual.id}
              partido={actual}
              esCreador={esCreador}
              clubId={clubId}
              puedeGestionar={puedeGestionar}
              soloLectura={soloLectura}
              rugby={rugby}
              participantes={participantes}
              lugares={lugares}
              nombre={nombre}
              local={participante(actual.localId)}
              visitante={participante(actual.visitanteId)}
              pendiente={pendiente}
              correr={correr}
              editar={editar}
              borrar={borrar}
              enviar={enviar}
              confirmar={confirmar}
              borrarResultado={borrarResultado}
              descartar={descartar}
              marcarNoPresentacion={marcarNoPresentacion}
              jugadores={jugadores}
              divisionesDondeElige={divisionesDondeElige}
              condicion={condicion}
              anio={anio}
              partidos={partidos}
              elegirJugador={elegirJugador}
              sacarJugador={sacarJugador}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Elegí un partido.</p>
          )}
        </div>
      </div>

      <TablaPosiciones filas={tabla} rugby={rugby} />
    </div>
  );
}

function marcadorDeLista(
  partido: PartidoEnFicha,
  esCreador: boolean,
  clubId: string | null,
  rugby: boolean,
): string {
  if (partido.resultado) return textoMarcador(partido.resultado, rugby);
  if (esCreador && partido.propuestas.length > 0) {
    return `${partido.propuestas.length} propuesta${partido.propuestas.length === 1 ? "" : "s"}`;
  }
  if (clubId && partido.propuestas.some((item) => item.clubId === clubId)) {
    return "Enviado";
  }
  return "Sin confirmar";
}

function FormularioPartido({
  participantes,
  lugares,
  pendiente,
  enviar,
  titulo,
  boton,
  inicial,
  participantesFijos,
}: {
  participantes: readonly ParticipanteParaPartido[];
  lugares: readonly LugarDisponible[];
  pendiente: boolean;
  enviar: (form: FormData, alGuardar: () => void) => void;
  titulo: string;
  boton: string;
  inicial?: PartidoEnFicha;
  participantesFijos?: boolean;
}) {
  const [tipo, setTipo] = useState<TipoLugarPartido>(inicial?.lugar.tipo ?? "escrito");
  const sedes = lugares.filter((item) => item.tipo === tipo);
  const lugarInicial =
    inicial?.lugar.tipo === "sede_club"
      ? (inicial.lugar.sedeId ?? "")
      : inicial?.lugar.tipo === "sede_rival"
        ? (inicial.lugar.rivalSedeId ?? "")
        : "";
  const [lugarId, setLugarId] = useState(lugarInicial || sedes[0]?.id || "");
  const [lugarTexto, setLugarTexto] = useState(inicial?.lugar.texto ?? "");
  const { formulario, hayCambios, marcarGuardado } = useCambiosDeFormulario({
    activo: Boolean(inicial),
  });

  function elegirTipo(siguiente: TipoLugarPartido) {
    setTipo(siguiente);
    if (siguiente === "escrito") {
      setLugarId("");
      return;
    }
    const primera = lugares.find((item) => item.tipo === siguiente);
    setLugarId(primera?.id ?? "");
    setLugarTexto(primera?.nombre ?? "");
  }

  return (
    <form
      ref={formulario}
      className="flex flex-col gap-4 rounded-md border border-border p-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        enviar(new FormData(evento.currentTarget), marcarGuardado);
      }}
    >
      <h2 className="text-sm font-medium">{titulo}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelect
          id={`${titulo}-local`}
          nombre="localId"
          etiqueta="Local"
          valor={inicial?.localId ?? participantes[0]?.id ?? ""}
          deshabilitado={participantesFijos}
          opciones={participantes.map((item) => ({ id: item.id, nombre: item.nombre }))}
        />
        <CampoSelect
          id={`${titulo}-visitante`}
          nombre="visitanteId"
          etiqueta="Visitante"
          valor={inicial?.visitanteId ?? participantes[1]?.id ?? participantes[0]?.id ?? ""}
          deshabilitado={participantesFijos}
          opciones={participantes.map((item) => ({ id: item.id, nombre: item.nombre }))}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${titulo}-fecha`}>Fecha</Label>
          <Input
            id={`${titulo}-fecha`}
            name="fecha"
            type="date"
            required
            defaultValue={inicial?.fecha ?? ""}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${titulo}-hora`}>Hora</Label>
          <Input
            id={`${titulo}-hora`}
            name="hora"
            type="time"
            required
            defaultValue={inicial?.hora ?? ""}
          />
        </div>
      </div>
      {participantesFijos ? (
        <>
          <input type="hidden" name="localId" value={inicial?.localId ?? ""} />
          <input type="hidden" name="visitanteId" value={inicial?.visitanteId ?? ""} />
        </>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${titulo}-tipo`}>Lugar</Label>
          <Select
            id={`${titulo}-tipo`}
            name="lugarTipo"
            value={tipo}
            onChange={(evento) => elegirTipo(evento.target.value as TipoLugarPartido)}
          >
            <option value="sede_club">Sede de un club de la app</option>
            <option value="sede_rival">Sede de un club no afiliado</option>
            <option value="escrito">Lugar escrito a mano</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${titulo}-lugar`}>
            {tipo === "escrito" ? "Nombre del lugar" : "Sede"}
          </Label>
          {tipo === "escrito" ? (
            <Input
              id={`${titulo}-lugar`}
              name="lugarTexto"
              value={lugarTexto}
              onChange={(evento) => setLugarTexto(evento.target.value)}
              required
            />
          ) : (
            <>
              <Select
                id={`${titulo}-lugar`}
                name="lugarId"
                value={lugarId}
                onChange={(evento) => {
                  const id = evento.target.value;
                  setLugarId(id);
                  setLugarTexto(lugares.find((item) => item.id === id)?.nombre ?? "");
                }}
              >
                {sedes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.detalle} · {item.nombre}
                  </option>
                ))}
              </Select>
              <input type="hidden" name="lugarTexto" value={lugarTexto} />
            </>
          )}
        </div>
      </div>
      <Button
        type="submit"
        className="w-fit"
        disabled={pendiente || participantes.length < 2 || (Boolean(inicial) && !hayCambios)}
      >
        {boton}
      </Button>
    </form>
  );
}

function CampoSelect({
  id,
  nombre,
  etiqueta,
  valor,
  deshabilitado,
  opciones,
}: {
  id: string;
  nombre: string;
  etiqueta: string;
  valor: string;
  deshabilitado?: boolean;
  opciones: { id: string; nombre: string }[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Select id={id} name={deshabilitado ? undefined : nombre} defaultValue={valor} disabled={deshabilitado}>
        {opciones.map((item) => (
          <option key={item.id} value={item.id}>
            {item.nombre}
          </option>
        ))}
      </Select>
    </div>
  );
}

function FichaPartido({
  partido,
  esCreador,
  clubId,
  puedeGestionar,
  soloLectura,
  rugby,
  participantes,
  lugares,
  nombre,
  local,
  visitante,
  pendiente,
  correr,
  editar,
  borrar,
  enviar,
  confirmar,
  borrarResultado,
  descartar,
  marcarNoPresentacion,
  jugadores,
  divisionesDondeElige,
  condicion,
  anio,
  partidos,
  elegirJugador,
  sacarJugador,
}: {
  partido: PartidoEnFicha;
  esCreador: boolean;
  clubId: string | null;
  puedeGestionar: boolean;
  soloLectura: boolean;
  rugby: boolean;
  participantes: readonly ParticipanteParaPartido[];
  lugares: readonly LugarDisponible[];
  nombre: (id: string) => string;
  local: ParticipanteParaPartido | undefined;
  visitante: ParticipanteParaPartido | undefined;
  pendiente: boolean;
  correr: (accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) => void;
  editar: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrar: (partidoId: string) => Promise<ResultadoSimple>;
  enviar?: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  confirmar: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  borrarResultado: (partidoId: string) => Promise<ResultadoSimple>;
  descartar: (partidoId: string) => Promise<ResultadoSimple>;
  marcarNoPresentacion: (
    partidoId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
  jugadores?: JugadoresDePartidos;
  divisionesDondeElige: readonly string[];
  condicion?: Condicion;
  anio?: number;
  partidos: readonly PartidoEnFicha[];
  elegirJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
  sacarJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const confirmado = partido.resultado !== null;
  const puedeEnviar =
    Boolean(enviar) && local && visitante
      ? puedeEnviarResultado({
          soloLectura,
          puedeGestionar,
          clubId,
          local,
          visitante,
          confirmado,
        })
      : false;
  const edita = esCreador && puedeGestionar && !soloLectura;
  const propuestaPropia = partido.propuestas.find((item) => item.clubId === clubId);
  const base = partido.resultado ?? propuestaPropia ?? partido.propuestas[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-medium">
          {nombre(partido.localId)} vs {nombre(partido.visitanteId)}
        </h2>
        <p className="text-sm text-muted-foreground">
          {partido.fecha} · {partido.hora} · {partido.lugar.texto}
        </p>
      </div>
      <p className="text-sm">
        Resultado:{" "}
        {partido.resultado
          ? textoMarcador(partido.resultado, rugby)
          : "Sin confirmar"}
        {partido.noPresentado
          ? ` · ${etiquetaNoPresentado(
              partido.noPresentado,
              nombre(partido.localId),
              nombre(partido.visitanteId),
            )}`
          : ""}
      </p>
      {esCreador && partido.propuestas.length > 0 ? (
        <ul className="flex flex-col gap-1 text-sm">
          {partido.propuestas.map((propuesta) => (
            <li key={propuesta.clubId}>
              {propuesta.clubNombre || "Club"}: {textoMarcador(propuesta, rugby)}
            </li>
          ))}
        </ul>
      ) : null}
      {!esCreador && propuestaPropia && !confirmado ? (
        <p className="text-sm text-muted-foreground">
          Enviaste {textoMarcador(propuestaPropia, rugby)}. Se puede reenviar
          mientras no esté confirmado.
        </p>
      ) : null}

      {edita ? (
        <FormularioPartido
          key={partido.id}
          participantes={participantes}
          lugares={lugares}
          pendiente={pendiente}
          enviar={(form, alGuardar) => correr(() => editar(partido.id, form), alGuardar)}
          titulo="Editar partido"
          boton="Guardar cambios"
          inicial={partido}
          participantesFijos={
            !puedeCambiarParticipantes({ confirmado }) ||
            partido.propuestas.length > 0
          }
        />
      ) : null}

      {puedeEnviar || edita ? (
        <FormularioMarcador
          key={`${partido.id}-${partido.resultado?.puntosLocal ?? "x"}-${partido.propuestas.length}`}
          partidoId={partido.id}
          rugby={rugby}
          local={nombre(partido.localId)}
          visitante={nombre(partido.visitanteId)}
          inicial={base}
          pendiente={pendiente}
          puedeEnviar={puedeEnviar}
          puedeConfirmar={edita}
          confirmado={confirmado}
          enviado={propuestaPropia !== undefined}
          onEnviar={(form, alGuardar) => {
            if (enviar) correr(() => enviar(partido.id, form), alGuardar);
          }}
          onConfirmar={(form, alGuardar) =>
            correr(() => confirmar(partido.id, form), alGuardar)
          }
        />
      ) : null}

      {edita ? (
        <div className="flex flex-wrap gap-2">
          {puedeBorrarPartido({
            confirmado,
            hayPropuestaPendiente: partido.propuestas.length > 0,
          }) ? (
            <div className="mr-auto">
              <BotonEliminar
                etiqueta="Eliminar partido"
                titulo="¿Eliminar este partido?"
                siempreConTexto
                eliminar={() => borrar(partido.id)}
                alEliminar={() => router.refresh()}
              >
                <p>
                  {nombre(partido.localId)} vs {nombre(partido.visitanteId)}, {partido.fecha}. No
                  se puede deshacer.
                </p>
              </BotonEliminar>
            </div>
          ) : null}
          {!confirmado ? (
            <>
              <BotonNoPresentacion
                partidoId={partido.id}
                lado="visitante"
                etiqueta={`No se presentó ${nombre(partido.visitanteId)}`}
                rugby={rugby}
                pendiente={pendiente}
                correr={correr}
                marcar={marcarNoPresentacion}
              />
              <BotonNoPresentacion
                partidoId={partido.id}
                lado="local"
                etiqueta={`No se presentó ${nombre(partido.localId)}`}
                rugby={rugby}
                pendiente={pendiente}
                correr={correr}
                marcar={marcarNoPresentacion}
              />
              <BotonNoPresentacion
                partidoId={partido.id}
                lado="ambos"
                etiqueta="No se presentó ninguno"
                rugby={rugby}
                pendiente={pendiente}
                correr={correr}
                marcar={marcarNoPresentacion}
              />
            </>
          ) : null}
          {partido.propuestas.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => correr(() => descartar(partido.id))}
            >
              Descartar propuestas
            </Button>
          ) : null}
          {confirmado ? (
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => correr(() => borrarResultado(partido.id))}
            >
              Borrar resultado
            </Button>
          ) : null}
        </div>
      ) : null}

      {!esCreador &&
      local &&
      visitante &&
      clubId &&
      !clubJuegaPartido(clubId, local, visitante) &&
      !confirmado ? (
        <Badge variant="outline">Sin confirmar</Badge>
      ) : null}

      {jugadores && condicion && anio ? (
        <JugadoresDelPartido
          partido={partido}
          partidos={partidos}
          jugadores={jugadores}
          divisionesDondeElige={divisionesDondeElige}
          condicion={condicion}
          anio={anio}
          soloLectura={soloLectura}
          pendiente={pendiente}
          correr={correr}
          elegirJugador={elegirJugador}
          sacarJugador={sacarJugador}
        />
      ) : null}
    </div>
  );
}

function JugadoresDelPartido({
  partido,
  partidos,
  jugadores,
  divisionesDondeElige,
  condicion,
  anio,
  soloLectura,
  pendiente,
  correr,
  elegirJugador,
  sacarJugador,
}: {
  partido: PartidoEnFicha;
  partidos: readonly PartidoEnFicha[];
  jugadores: JugadoresDePartidos;
  divisionesDondeElige: readonly string[];
  condicion: Condicion;
  anio: number;
  soloLectura: boolean;
  pendiente: boolean;
  correr: (accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) => void;
  elegirJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
  sacarJugador?: (
    partidoId: string,
    invitacionId: string,
    personaId: string,
  ) => Promise<ResultadoSimple>;
}) {
  const equipos = jugadores.equipos.filter(
    (equipo) =>
      equipo.invitacionId === partido.localId ||
      equipo.invitacionId === partido.visitanteId,
  );
  if (equipos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Este partido no lleva jugadores: el club no juega.
      </p>
    );
  }

  const ocupaciones = partidos.flatMap((otro) =>
    jugadores.equipos.flatMap((equipo) => {
      if (otro.fecha !== partido.fecha) return [];
      const ids =
        jugadores.elegidos[claveJugadoresDelPartido(otro.id, equipo.invitacionId)] ?? [];
      return ids.map((personaId) => ({
        personaId,
        fecha: otro.fecha,
        participanteId: equipo.invitacionId,
        participanteNombre: equipo.nombre,
      }));
    }),
  );

  return (
    <div className="flex flex-col gap-6">
      {equipos.map((equipo) => {
        const elegidos =
          jugadores.elegidos[claveJugadoresDelPartido(partido.id, equipo.invitacionId)] ??
          [];
        const lista = jugadoresParaElPartido({
          jugadores: jugadores.jugadoresPorEquipo[equipo.invitacionId] ?? [],
          divisionAnioId: equipo.divisionAnioId,
          condicion,
          anio,
          elegidos,
        });
        const puede = puedeElegirJugadores({
          divisionAnioId: equipo.divisionAnioId,
          divisionesDondeElige,
          soloLectura,
        });
        return (
          <div key={equipo.invitacionId} className="flex flex-col gap-4">
            <h3 className="text-sm font-medium">Jugadores de {equipo.nombre}</h3>
            <GrupoJugadores
              titulo={`De ${equipo.divisionNombre}`}
              jugadores={lista.deLaDivision}
              elegidos={elegidos}
              puede={puede}
              pendiente={pendiente}
              ocupado={(personaId) =>
                equipoOcupadoEseDia({
                  personaId,
                  fecha: partido.fecha,
                  participanteId: equipo.invitacionId,
                  ocupaciones,
                })
              }
              onElegir={(personaId) => {
                if (!elegirJugador) return;
                correr(() => elegirJugador(partido.id, equipo.invitacionId, personaId));
              }}
              onSacar={(personaId) => {
                if (!sacarJugador) return;
                correr(() => sacarJugador(partido.id, equipo.invitacionId, personaId));
              }}
            />
            <GrupoJugadores
              titulo="También del deporte este año"
              jugadores={lista.delDeporte}
              elegidos={elegidos}
              puede={puede}
              pendiente={pendiente}
              ocupado={(personaId) =>
                equipoOcupadoEseDia({
                  personaId,
                  fecha: partido.fecha,
                  participanteId: equipo.invitacionId,
                  ocupaciones,
                })
              }
              onElegir={(personaId) => {
                if (!elegirJugador) return;
                correr(() => elegirJugador(partido.id, equipo.invitacionId, personaId));
              }}
              onSacar={(personaId) => {
                if (!sacarJugador) return;
                correr(() => sacarJugador(partido.id, equipo.invitacionId, personaId));
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function GrupoJugadores({
  titulo,
  jugadores,
  elegidos,
  puede,
  pendiente,
  ocupado,
  onElegir,
  onSacar,
}: {
  titulo: string;
  jugadores: readonly JugadorEnLista[];
  elegidos: readonly string[];
  puede: boolean;
  pendiente: boolean;
  ocupado: (personaId: string) => string | null;
  onElegir: (personaId: string) => void;
  onSacar: (personaId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{titulo}</p>
      {jugadores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie en este grupo.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {jugadores.map((jugador) => {
            const elegido = elegidos.includes(jugador.personaId);
            const ocupadoEn = elegido ? null : ocupado(jugador.personaId);
            const bloqueado =
              !puede || (!elegido && (!jugador.cumpleCondicion || ocupadoEn !== null));
            return (
              <li
                key={jugador.personaId}
                className="flex items-center justify-between gap-2 rounded-md px-2 py-1"
              >
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm">
                    {jugador.apellido}, {jugador.nombre}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {jugador.enConflicto ? (
                      <Badge variant="outline">En conflicto</Badge>
                    ) : null}
                    {jugador.yaNoCumple ? (
                      <Badge variant="destructive">Ya no cumple</Badge>
                    ) : null}
                    {!jugador.cumpleCondicion && !elegido ? (
                      <Badge variant="outline">No cumple la condición</Badge>
                    ) : null}
                  </span>
                  {ocupadoEn ? (
                    <span className="text-xs text-muted-foreground">
                      Ya está en {ocupadoEn}
                    </span>
                  ) : null}
                </span>
                {puede ? (
                  <Button
                    type="button"
                    variant={elegido ? "outline" : "default"}
                    disabled={pendiente || bloqueado}
                    onClick={() =>
                      elegido ? onSacar(jugador.personaId) : onElegir(jugador.personaId)
                    }
                  >
                    {elegido ? "Sacar" : "Elegir"}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FormularioMarcador({
  partidoId,
  rugby,
  local,
  visitante,
  inicial,
  pendiente,
  puedeEnviar,
  puedeConfirmar,
  confirmado,
  enviado,
  onEnviar,
  onConfirmar,
}: {
  partidoId: string;
  rugby: boolean;
  local: string;
  visitante: string;
  inicial: MarcadorCorto | null;
  pendiente: boolean;
  puedeEnviar: boolean;
  puedeConfirmar: boolean;
  confirmado: boolean;
  /** El club ya mandó su propuesta: reenviarla es editarla. */
  enviado: boolean;
  onEnviar: (form: FormData, alGuardar: () => void) => void;
  onConfirmar: (form: FormData, alGuardar: () => void) => void;
}) {
  // Una propuesta se confirma tal cual llegó; lo ya confirmado o enviado se guarda si cambió.
  const { formulario, hayCambios, marcarGuardado } = useCambiosDeFormulario({
    activo: confirmado || enviado,
  });
  return (
    <form
      ref={formulario}
      className="flex flex-col gap-4"
      onSubmit={(evento) => {
        evento.preventDefault();
        const form = new FormData(evento.currentTarget);
        const accion = (evento.nativeEvent as SubmitEvent).submitter;
        if (accion instanceof HTMLButtonElement && accion.value === "enviar") {
          onEnviar(form, marcarGuardado);
          return;
        }
        onConfirmar(form, marcarGuardado);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-4">
        <CampoNumero
          id={`${partidoId}-pl`}
          nombre="puntosLocal"
          etiqueta={`Puntos ${local}`}
          valor={inicial?.puntosLocal ?? 0}
        />
        <CampoNumero
          id={`${partidoId}-pv`}
          nombre="puntosVisitante"
          etiqueta={`Puntos ${visitante}`}
          valor={inicial?.puntosVisitante ?? 0}
        />
        {rugby ? (
          <>
            <CampoNumero
              id={`${partidoId}-tl`}
              nombre="triesLocal"
              etiqueta={`Tries ${local}`}
              valor={inicial?.triesLocal ?? 0}
            />
            <CampoNumero
              id={`${partidoId}-tv`}
              nombre="triesVisitante"
              etiqueta={`Tries ${visitante}`}
              valor={inicial?.triesVisitante ?? 0}
            />
          </>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {puedeEnviar ? (
          <Button type="submit" name="accion" value="enviar" disabled={pendiente || (enviado && !hayCambios)}>
            Enviar resultado
          </Button>
        ) : null}
        {puedeConfirmar ? (
          <Button
            type="submit"
            name="accion"
            value="confirmar"
            variant={puedeEnviar ? "outline" : "default"}
            disabled={pendiente || (confirmado && !hayCambios)}
          >
            {confirmado ? "Cambiar resultado" : "Confirmar resultado"}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function BotonNoPresentacion({
  lado,
  etiqueta,
  rugby,
  pendiente,
  correr,
  marcar,
  partidoId,
}: {
  lado: LadoNoPresentado;
  etiqueta: string;
  rugby: boolean;
  pendiente: boolean;
  correr: (accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) => void;
  marcar: (partidoId: string, formData: FormData) => Promise<ResultadoSimple>;
  partidoId: string;
}) {
  if (rugby || lado === "ambos") {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={pendiente}
        onClick={() => {
          const form = new FormData();
          form.set("noPresentado", lado);
          correr(() => marcar(partidoId, form));
        }}
      >
        {etiqueta}
      </Button>
    );
  }
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        correr(() => marcar(partidoId, new FormData(evento.currentTarget)));
      }}
    >
      <input type="hidden" name="noPresentado" value={lado} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="cargarOtro" value="si" />
        Otro marcador
      </label>
      <Input name="puntosLocal" inputMode="numeric" defaultValue="0" className="w-16" aria-label="Puntos local" />
      <Input name="puntosVisitante" inputMode="numeric" defaultValue="0" className="w-16" aria-label="Puntos visitante" />
      <Button type="submit" variant="outline" disabled={pendiente}>
        {etiqueta}
      </Button>
    </form>
  );
}

function CampoNumero({
  id,
  nombre,
  etiqueta,
  valor,
}: {
  id: string;
  nombre: string;
  etiqueta: string;
  valor: number;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} name={nombre} inputMode="numeric" defaultValue={String(valor)} />
    </div>
  );
}

function TablaPosiciones({
  filas,
  rugby,
}: {
  filas: readonly FilaTablaPosiciones[];
  rugby: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-sm font-medium">Tabla de posiciones</h2>
      {filas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay participantes.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Participante</th>
                <th className="px-3 py-2 font-medium">PJ</th>
                <th className="px-3 py-2 font-medium">PG</th>
                <th className="px-3 py-2 font-medium">PE</th>
                <th className="px-3 py-2 font-medium">PP</th>
                <th className="px-3 py-2 font-medium">TF</th>
                <th className="px-3 py-2 font-medium">TC</th>
                {rugby ? <th className="px-3 py-2 font-medium">Tries</th> : null}
                <th className="px-3 py-2 font-medium">Bonus</th>
                <th className="px-3 py-2 font-medium">Pts</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((fila, indice) => (
                <tr key={fila.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    {indice + 1}. {fila.nombre}
                  </td>
                  <td className="px-3 py-2">{fila.pj}</td>
                  <td className="px-3 py-2">{fila.pg}</td>
                  <td className="px-3 py-2">{fila.pe}</td>
                  <td className="px-3 py-2">{fila.pp}</td>
                  <td className="px-3 py-2">{fila.tf}</td>
                  <td className="px-3 py-2">{fila.tc}</td>
                  {rugby ? (
                    <td className="px-3 py-2">{fila.tries ?? "—"}</td>
                  ) : null}
                  <td className="px-3 py-2">{fila.bonus}</td>
                  <td className="px-3 py-2">{fila.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}