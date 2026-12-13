const SECCIONES = ["plantel", "staff", "entrenamientos", "asistencia"] as const;

export type SeccionDivision = (typeof SECCIONES)[number];

export function seccionInicialDeLaDivision(
  valor: string | undefined,
): SeccionDivision {
  if (
    valor === "staff" ||
    valor === "entrenamientos" ||
    valor === "plantel" ||
    valor === "asistencia"
  ) {
    return valor;
  }
  return "plantel";
}
