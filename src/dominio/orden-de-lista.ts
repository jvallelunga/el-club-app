/** Reordenar una lista arrastrando: a dónde cae una fila y cómo queda el orden. */

/**
 * El lugar (desde 0) donde cae la fila `desde` si se la corre `corrimiento`
 * píxeles. Cambia de lugar cuando su borde pasa la mitad de la fila vecina.
 */
export function destinoAlArrastrar(
  altos: readonly number[],
  desde: number,
  corrimiento: number,
): number {
  let destino = desde;
  let recorrido = 0;
  if (corrimiento > 0) {
    for (let i = desde + 1; i < altos.length; i++) {
      if (corrimiento <= recorrido + altos[i] / 2) break;
      recorrido += altos[i];
      destino = i;
    }
  } else {
    for (let i = desde - 1; i >= 0; i--) {
      if (-corrimiento <= recorrido + altos[i] / 2) break;
      recorrido += altos[i];
      destino = i;
    }
  }
  return destino;
}

export function moverEnLista<T>(lista: readonly T[], desde: number, hacia: number): T[] {
  const nueva = [...lista];
  const [movido] = nueva.splice(desde, 1);
  nueva.splice(hacia, 0, movido);
  return nueva;
}

/** Los elementos en el orden de `ids`. Los que no figuran quedan al final. */
export function ordenarSegun<T extends { id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] {
  const lugar = (item: T) => {
    const indice = ids.indexOf(item.id);
    return indice < 0 ? ids.length : indice;
  };
  return [...items].sort((a, b) => lugar(a) - lugar(b));
}
