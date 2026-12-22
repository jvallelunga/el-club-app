/** Sin acentos ni mayúsculas, para comparar lo que se escribe en un buscador. */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").trim();
}

/** Cada palabra de la consulta tiene que aparecer en alguno de los campos. */
export function coincideBusqueda(
  consulta: string,
  campos: readonly (string | number | null | undefined)[],
): boolean {
  const palabras = normalizarBusqueda(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizarBusqueda(
    campos.filter((campo) => campo !== null && campo !== undefined).join(" "),
  );
  return palabras.every((palabra) => texto.includes(palabra));
}
