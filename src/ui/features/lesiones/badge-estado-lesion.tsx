import type { EstadoLesion } from "@/dominio/lesiones";
import { ETIQUETAS_ESTADO_LESION } from "@/dominio/lesiones";
import { Badge } from "@/ui/nativos/badge";

export function BadgeEstadoLesion({ estado }: { estado: EstadoLesion }) {
  return (
    <Badge variant={estado === "reposo_total" ? "destructive" : estado === "diferenciado" ? "secondary" : "outline"}>
      {ETIQUETAS_ESTADO_LESION[estado]}
    </Badge>
  );
}
