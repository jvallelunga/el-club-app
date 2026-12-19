/** El catálogo del design system: Super Admin, o cualquiera fuera de producción. */
export function puedeVerCatalogoDesignSystem({
  esProduccion,
  esSuperAdmin,
}: {
  esProduccion: boolean;
  esSuperAdmin: boolean;
}): boolean {
  return !esProduccion || esSuperAdmin;
}
