import Link from "next/link";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type {
  RivalExternoDetalle,
  RivalExternoEnLista,
} from "@/dominio/rival-externo";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { Button } from "@/ui/nativos/button";
import { FormularioRivalExterno } from "./formulario-rival-externo";

export function PanelRivalesExternos({
  rivales,
  elegido,
  hrefLista,
  hrefRival,
  hrefNuevo,
  puedeEditar,
  guardar,
}: {
  rivales: readonly RivalExternoEnLista[];
  elegido: RivalExternoDetalle | null;
  hrefLista: string;
  hrefRival: (id: string) => string;
  hrefNuevo: string;
  puedeEditar: boolean;
  guardar: (formData: FormData) => Promise<ResultadoConId | ResultadoSimple>;
}) {
  const creando = elegido === null && hrefNuevo.endsWith("/nuevo");

  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,18rem)_1fr]">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Lista compartida</h2>
          {puedeEditar ? (
            <Button asChild>
              <Link href={hrefNuevo}>Nuevo</Link>
            </Button>
          ) : null}
        </div>
        {rivales.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay rivales externos.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {rivales.map((rival) => (
              <li key={rival.id}>
                <Link
                  href={hrefRival(rival.id)}
                  className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2"
                >
                  <EscudoClub club={{ ...rival, escudo: rival.logoUrl }} tamano="sm" />
                  <span className="font-medium">{rival.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {elegido || creando || hrefLista ? (
          elegido || puedeEditar ? (
            <FormularioRivalExterno
              key={elegido?.id ?? "nuevo"}
              inicial={elegido ?? undefined}
              puedeEditar={puedeEditar}
              volverHref={hrefLista}
              guardar={guardar}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Elegí un rival de la lista.</p>
          )
        ) : null}
      </div>
    </div>
  );
}
