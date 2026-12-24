/**
 * El fondo de toda capa que tapa la pantalla (diálogos, menú del celular y
 * paneles laterales): apenas oscuro y desenfocado. Tocarlo la cierra.
 */
export const CLASE_FONDO_DE_CAPA =
  "fixed inset-0 isolate z-50 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0"

/** El portal sale del árbol; se ancla a la paleta más interna para no perder el acento del club. */
export function contenedorDePaleta(): HTMLElement | undefined {
  if (typeof document === "undefined") return undefined
  const paletas = document.querySelectorAll("[data-paleta]")
  const ultima = paletas[paletas.length - 1]
  return ultima instanceof HTMLElement ? ultima : undefined
}
