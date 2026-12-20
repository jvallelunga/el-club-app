/**
 * Partido, resultado corto, no presentación y tabla de posiciones (#204).
 * El creador carga el partido. El resultado corto lo envía el club que juega
 * y lo confirma el creador. La tabla usa resultados confirmados y no presentaciones.
 */

import type { CriterioDesempate, PuntuacionTorneo } from "./torneo";

export const TIPOS_LUGAR = ["sede_club", "sede_rival", "escrito"] as const;
export type TipoLugarPartido = (typeof TIPOS_LUGAR)[number];

export const LADOS_NO_PRESENTADO = ["local", "visitante", "ambos"] as const;
export type LadoNoPresentado = (typeof LADOS_NO_PRESENTADO)[number];

export const LARGO_MAXIMO_LUGAR = 120;

export type MarcadorCorto = {
  puntosLocal: number;
  puntosVisitante: number;
  triesLocal: number | null;
  triesVisitante: number | null;
};

export type LugarPartido = {
  tipo: TipoLugarPartido;
  sedeId: string | null;
  rivalSedeId: string | null;
  texto: string;
};

export type ParticipanteParaPartido = {
  id: string;
  nombre: string;
  clubId: string | null;
};

export type LugarDisponible = {
  tipo: Exclude<TipoLugarPartido, "escrito">;
  id: string;
  nombre: string;
  detalle: string;
};

export type PropuestaResultado = MarcadorCorto & {
  clubId: string;
  clubNombre: string;
};

export type PartidoEnFicha = {
  id: string;
  fecha: string;
  hora: string;
  localId: string;
  visitanteId: string;
  lugar: LugarPartido;
  resultado: MarcadorCorto | null;
  noPresentado: LadoNoPresentado | null;
  propuestas: PropuestaResultado[];
};

export type PartidoParaTabla = {
  localId: string;
  visitanteId: string;
  puntosLocal: number;
  puntosVisitante: number;
  triesLocal: number | null;
  triesVisitante: number | null;
  noPresentado: LadoNoPresentado | null;
};

export type FilaTablaPosiciones = {
  id: string;
  nombre: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  tf: number;
  tc: number;
  tries: number | null;
  bonus: number;
  pts: number;
};

export type PartidoInput = {
  localId: string;
  visitanteId: string;
  fecha: string;
  hora: string;
  lugar: LugarPartido;
};

export const MENSAJE_MARCADOR =
  "El resultado corto son dos enteros de 0 o más.";
export const MENSAJE_TRIES = "En rugby el resultado incluye los tries de cada lado.";
export const MENSAJE_PARTICIPANTES = "El partido es entre dos participantes distintos del torneo.";
export const MENSAJE_FECHA = "El partido necesita fecha y hora.";
export const MENSAJE_LUGAR = "Elegí una sede o escribí el lugar.";

export function esTipoLugar(valor: string): valor is TipoLugarPartido {
  return (TIPOS_LUGAR as readonly string[]).includes(valor);
}

export function esLadoNoPresentado(valor: string): valor is LadoNoPresentado {
  return (LADOS_NO_PRESENTADO as readonly string[]).includes(valor);
}

function enteroNoNegativo(valor: number | null): valor is number {
  return valor !== null && Number.isInteger(valor) && valor >= 0;
}

export function validarMarcador(
  marcador: MarcadorCorto,
  pideTries: boolean,
): string | null {
  if (
    !enteroNoNegativo(marcador.puntosLocal) ||
    !enteroNoNegativo(marcador.puntosVisitante)
  ) {
    return MENSAJE_MARCADOR;
  }
  if (!pideTries) return null;
  if (
    !enteroNoNegativo(marcador.triesLocal) ||
    !enteroNoNegativo(marcador.triesVisitante)
  ) {
    return MENSAJE_TRIES;
  }
  return null;
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const armada = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    armada.getUTCFullYear() === anio &&
    armada.getUTCMonth() === mes - 1 &&
    armada.getUTCDate() === dia
  );
}

function horaValida(hora: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(hora);
}

export function validarLugar(lugar: LugarPartido): string | null {
  const texto = lugar.texto.trim();
  if (!texto || texto.length > LARGO_MAXIMO_LUGAR) return MENSAJE_LUGAR;
  if (lugar.tipo === "sede_club") {
    return lugar.sedeId && !lugar.rivalSedeId ? null : MENSAJE_LUGAR;
  }
  if (lugar.tipo === "sede_rival") {
    return lugar.rivalSedeId && !lugar.sedeId ? null : MENSAJE_LUGAR;
  }
  if (lugar.tipo === "escrito") {
    return !lugar.sedeId && !lugar.rivalSedeId ? null : MENSAJE_LUGAR;
  }
  return MENSAJE_LUGAR;
}

export function validarPartido(
  input: PartidoInput,
  participantes: readonly ParticipanteParaPartido[],
): string | null {
  const ids = new Set(participantes.map((item) => item.id));
  if (
    input.localId === input.visitanteId ||
    !ids.has(input.localId) ||
    !ids.has(input.visitanteId)
  ) {
    return MENSAJE_PARTICIPANTES;
  }
  if (!fechaValida(input.fecha) || !horaValida(input.hora)) return MENSAJE_FECHA;
  return validarLugar(input.lugar);
}

export function clubJuegaPartido(
  clubId: string | null,
  local: ParticipanteParaPartido,
  visitante: ParticipanteParaPartido,
): boolean {
  if (!clubId) return false;
  return local.clubId === clubId || visitante.clubId === clubId;
}

export function ningunClubDeLaAppJuega(
  local: ParticipanteParaPartido,
  visitante: ParticipanteParaPartido,
): boolean {
  return local.clubId === null && visitante.clubId === null;
}

export function puedeEnviarResultado(params: {
  soloLectura: boolean;
  puedeGestionar: boolean;
  clubId: string | null;
  local: ParticipanteParaPartido;
  visitante: ParticipanteParaPartido;
  confirmado: boolean;
}): boolean {
  if (params.soloLectura || !params.puedeGestionar || params.confirmado) {
    return false;
  }
  return clubJuegaPartido(params.clubId, params.local, params.visitante);
}

export function puedeCambiarParticipantes(params: { confirmado: boolean }): boolean {
  return !params.confirmado;
}

export function puedeBorrarPartido(params: {
  confirmado: boolean;
  hayPropuestaPendiente: boolean;
}): boolean {
  return !params.confirmado && !params.hayPropuestaPendiente;
}

export function marcadorDeNoPresentacion(params: {
  noPresentado: LadoNoPresentado;
  rugby: boolean;
  otro: MarcadorCorto | null;
}): MarcadorCorto {
  if (params.noPresentado === "ambos") {
    return params.rugby
      ? { puntosLocal: 0, puntosVisitante: 0, triesLocal: 0, triesVisitante: 0 }
      : { puntosLocal: 0, puntosVisitante: 0, triesLocal: null, triesVisitante: null };
  }
  if (params.rugby) {
    if (params.noPresentado === "visitante") {
      return { puntosLocal: 28, puntosVisitante: 0, triesLocal: 4, triesVisitante: 0 };
    }
    return { puntosLocal: 0, puntosVisitante: 28, triesLocal: 0, triesVisitante: 4 };
  }
  if (params.otro) return params.otro;
  return {
    puntosLocal: 0,
    puntosVisitante: 0,
    triesLocal: null,
    triesVisitante: null,
  };
}

export function partidoCuentaEnTabla(partido: PartidoParaTabla): boolean {
  return partido.noPresentado !== "ambos";
}

function puntosDelLado(
  propios: number,
  ajenos: number,
  triesPropios: number | null,
  triesAjenos: number | null,
  puntuacion: PuntuacionTorneo,
  noPresentado: LadoNoPresentado | null,
  lado: "local" | "visitante",
): { resultado: "g" | "e" | "p"; bonus: number; puntos: number } {
  const ganoPorNoPresentacion =
    (noPresentado === "visitante" && lado === "local") ||
    (noPresentado === "local" && lado === "visitante");
  const perdioPorNoPresentacion =
    (noPresentado === "local" && lado === "local") ||
    (noPresentado === "visitante" && lado === "visitante");

  let resultado: "g" | "e" | "p";
  if (ganoPorNoPresentacion) resultado = "g";
  else if (perdioPorNoPresentacion) resultado = "p";
  else if (propios > ajenos) resultado = "g";
  else if (propios === ajenos) resultado = "e";
  else resultado = "p";

  let puntos =
    resultado === "g"
      ? puntuacion.ganado
      : resultado === "e"
        ? puntuacion.empate
        : puntuacion.perdido;
  let bonus = 0;

  const ofensivo = puntuacion.bonusOfensivo;
  if (ofensivo && triesPropios !== null) {
    const alcanza =
      ofensivo.tipo === "tries"
        ? triesPropios >= ofensivo.n
        : triesAjenos !== null && triesPropios - triesAjenos >= ofensivo.n;
    if (alcanza) {
      bonus += ofensivo.puntos;
      puntos += ofensivo.puntos;
    }
  }

  const defensivo = puntuacion.bonusDefensivo;
  if (
    defensivo &&
    resultado === "p" &&
    ajenos - propios <= defensivo.margen
  ) {
    bonus += defensivo.puntos;
    puntos += defensivo.puntos;
  }

  return { resultado, bonus, puntos };
}

type Acumulado = FilaTablaPosiciones & { triesConocidos: boolean };

function filaVacia(participante: ParticipanteParaPartido): Acumulado {
  return {
    id: participante.id,
    nombre: participante.nombre,
    pj: 0,
    pg: 0,
    pe: 0,
    pp: 0,
    tf: 0,
    tc: 0,
    tries: 0,
    bonus: 0,
    pts: 0,
    triesConocidos: true,
  };
}

function aplicarPartidos(
  filas: Map<string, Acumulado>,
  partidos: readonly PartidoParaTabla[],
  puntuacion: PuntuacionTorneo,
  soloEntre: ReadonlySet<string> | null,
) {
  for (const partido of partidos) {
    if (!partidoCuentaEnTabla(partido)) continue;
    if (
      soloEntre &&
      (!soloEntre.has(partido.localId) || !soloEntre.has(partido.visitanteId))
    ) {
      continue;
    }
    const local = filas.get(partido.localId);
    const visitante = filas.get(partido.visitanteId);
    if (!local || !visitante) continue;

    local.pj += 1;
    visitante.pj += 1;
    local.tf += partido.puntosLocal;
    local.tc += partido.puntosVisitante;
    visitante.tf += partido.puntosVisitante;
    visitante.tc += partido.puntosLocal;

    if (partido.triesLocal === null || partido.triesVisitante === null) {
      local.triesConocidos = false;
      visitante.triesConocidos = false;
    } else {
      local.tries = (local.tries ?? 0) + partido.triesLocal;
      visitante.tries = (visitante.tries ?? 0) + partido.triesVisitante;
    }

    const ladoLocal = puntosDelLado(
      partido.puntosLocal,
      partido.puntosVisitante,
      partido.triesLocal,
      partido.triesVisitante,
      puntuacion,
      partido.noPresentado,
      "local",
    );
    const ladoVisitante = puntosDelLado(
      partido.puntosVisitante,
      partido.puntosLocal,
      partido.triesVisitante,
      partido.triesLocal,
      puntuacion,
      partido.noPresentado,
      "visitante",
    );
    local.pg += ladoLocal.resultado === "g" ? 1 : 0;
    local.pe += ladoLocal.resultado === "e" ? 1 : 0;
    local.pp += ladoLocal.resultado === "p" ? 1 : 0;
    local.bonus += ladoLocal.bonus;
    local.pts += ladoLocal.puntos;
    visitante.pg += ladoVisitante.resultado === "g" ? 1 : 0;
    visitante.pe += ladoVisitante.resultado === "e" ? 1 : 0;
    visitante.pp += ladoVisitante.resultado === "p" ? 1 : 0;
    visitante.bonus += ladoVisitante.bonus;
    visitante.pts += ladoVisitante.puntos;
  }
}

function valorCriterio(
  criterio: CriterioDesempate,
  fila: Acumulado,
  entre: Map<string, Acumulado> | null,
  triesDisponibles: boolean,
): number | null {
  const fuente =
    criterio === "puntos_entre_igualados" ||
    criterio === "tries_entre_igualados" ||
    criterio === "diferencia_tantos_entre_igualados"
      ? entre?.get(fila.id)
      : fila;
  if (!fuente) return 0;
  if (criterio === "puntos" || criterio === "puntos_entre_igualados") {
    return fuente.pts;
  }
  if (criterio === "tries_entre_igualados") {
    if (!triesDisponibles || !fuente.triesConocidos) return null;
    return fuente.tries;
  }
  if (
    criterio === "diferencia_tantos" ||
    criterio === "diferencia_tantos_tabla" ||
    criterio === "diferencia_tantos_entre_igualados"
  ) {
    return fuente.tf - fuente.tc;
  }
  if (criterio === "tantos_a_favor") return fuente.tf;
  return 0;
}

function ordenarGrupo(
  grupo: Acumulado[],
  criterios: readonly CriterioDesempate[],
  partidos: readonly PartidoParaTabla[],
  puntuacion: PuntuacionTorneo,
  triesDisponibles: boolean,
): Acumulado[] {
  if (grupo.length <= 1 || criterios.length === 0) {
    return [...grupo].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }
  const criterio = criterios[0];
  const resto = criterios.slice(1);
  const ids = new Set(grupo.map((fila) => fila.id));
  const pideEntre =
    criterio === "puntos_entre_igualados" ||
    criterio === "tries_entre_igualados" ||
    criterio === "diferencia_tantos_entre_igualados";
  let entre: Map<string, Acumulado> | null = null;
  if (pideEntre) {
    entre = new Map(
      grupo.map((fila) => [
        fila.id,
        filaVacia({ id: fila.id, nombre: fila.nombre, clubId: null }),
      ]),
    );
    aplicarPartidos(entre, partidos, puntuacion, ids);
  }

  const valores = new Map<string, number | null>();
  let algunoNulo = false;
  for (const fila of grupo) {
    const valor = valorCriterio(criterio, fila, entre, triesDisponibles);
    if (valor === null) algunoNulo = true;
    valores.set(fila.id, valor);
  }
  if (algunoNulo) {
    return ordenarGrupo(grupo, resto, partidos, puntuacion, triesDisponibles);
  }

  const ordenados = [...grupo].sort(
    (a, b) => (valores.get(b.id) ?? 0) - (valores.get(a.id) ?? 0),
  );
  const salida: Acumulado[] = [];
  let i = 0;
  while (i < ordenados.length) {
    let j = i + 1;
    while (
      j < ordenados.length &&
      valores.get(ordenados[j].id) === valores.get(ordenados[i].id)
    ) {
      j += 1;
    }
    const empatados = ordenados.slice(i, j);
    salida.push(
      ...ordenarGrupo(empatados, resto, partidos, puntuacion, triesDisponibles),
    );
    i = j;
  }
  return salida;
}

export function tablaDePosiciones(params: {
  participantes: readonly ParticipanteParaPartido[];
  partidos: readonly PartidoParaTabla[];
  puntuacion: PuntuacionTorneo;
  desempate: readonly CriterioDesempate[];
}): FilaTablaPosiciones[] {
  const filas = new Map(
    params.participantes.map((item) => [item.id, filaVacia(item)]),
  );
  aplicarPartidos(filas, params.partidos, params.puntuacion, null);
  const triesDisponibles = [...filas.values()].every(
    (fila) => fila.pj === 0 || fila.triesConocidos,
  );

  const porPuntos = new Map<number, Acumulado[]>();
  for (const fila of filas.values()) {
    if (!fila.triesConocidos) fila.tries = null;
    const lista = porPuntos.get(fila.pts) ?? [];
    lista.push(fila);
    porPuntos.set(fila.pts, lista);
  }

  const puntos = [...porPuntos.keys()].sort((a, b) => b - a);
  const orden: Acumulado[] = [];
  for (const pts of puntos) {
    orden.push(
      ...ordenarGrupo(
        porPuntos.get(pts) ?? [],
        params.desempate,
        params.partidos,
        params.puntuacion,
        triesDisponibles,
      ),
    );
  }
  return orden.map((fila) => ({
    id: fila.id,
    nombre: fila.nombre,
    pj: fila.pj,
    pg: fila.pg,
    pe: fila.pe,
    pp: fila.pp,
    tf: fila.tf,
    tc: fila.tc,
    tries: fila.tries,
    bonus: fila.bonus,
    pts: fila.pts,
  }));
}

export function textoMarcador(
  marcador: MarcadorCorto | null,
  conTries: boolean,
): string {
  if (!marcador) return "—";
  const tantos = `${marcador.puntosLocal}–${marcador.puntosVisitante}`;
  if (!conTries) return tantos;
  return `${tantos} · tries ${marcador.triesLocal ?? "—"}–${marcador.triesVisitante ?? "—"}`;
}

export function etiquetaNoPresentado(
  lado: LadoNoPresentado,
  local: string,
  visitante: string,
): string {
  if (lado === "ambos") return "No se presentó ninguno";
  if (lado === "local") return `No se presentó ${local}`;
  return `No se presentó ${visitante}`;
}
