/**
 * Cuándo un formulario tiene cambios sin guardar (#247): se compara lo cargado
 * con lo guardado, así deshacer un cambio a mano también cuenta como volver atrás.
 */

/**
 * Un texto que representa el valor de un formulario. Dos valores que se
 * guardarían igual dan la misma huella: no cuentan los espacios de los
 * costados ni si un campo vacío es `""`, `null` o falta.
 */
export function huella(valor: unknown): string {
  return JSON.stringify(normalizar(valor));
}

function normalizar(valor: unknown): unknown {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "string") return valor.trim();
  if (valor instanceof File) {
    if (valor.size === 0 && !valor.name) return "";
    return { archivo: valor.name, bytes: valor.size, modificado: valor.lastModified };
  }
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (typeof valor === "object") {
    return Object.entries(valor)
      .map(([clave, item]) => [clave, normalizar(item)] as const)
      .filter(([, item]) => item !== "")
      .sort(([a], [b]) => (a < b ? -1 : 1));
  }
  return valor;
}

/**
 * La huella de un formulario con campos no controlados, desde su `FormData`. No
 * cuenta en qué lugar del formulario está cada campo, y sí el orden de los que
 * se repiten.
 */
export function huellaDeFormulario(datos: FormData): string {
  const campos = [...new Set(datos.keys())].sort();
  return huella(campos.map((campo) => [campo, datos.getAll(campo)]));
}

/**
 * Si ir a `destino` deja la pantalla actual sin que el navegador lo avise. Otra
 * pestaña (`?pestana=`) es otra pantalla; un ancla, no. A otro sitio se sale con
 * una carga completa, y de eso avisa el navegador.
 */
export function saleDeLaPantalla(actual: string, destino: string): boolean {
  const desde = new URL(actual);
  const hasta = new URL(destino, desde);
  if (hasta.origin !== desde.origin) return false;
  return hasta.pathname !== desde.pathname || hasta.search !== desde.search;
}
