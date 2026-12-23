import Link from "next/link";
import { Plus, Shapes } from "lucide-react";
import type { ElementoPersonalizado } from "@/dominio/elemento-personalizado";
import { EtiquetaSoloSuperAdmin } from "@/ui/compartidos/etiqueta-solo-super-admin";
import { GrillaDeLista, IconoDeLista, TarjetaDeLista, VacioDeLista } from "@/ui/compartidos/lista";
import { Button } from "@/ui/nativos/button";

/**
 * Los elementos personalizados del club, en la pantalla «Sedes» (#240): de acá
 * se crean y se editan. Borde punteado y etiqueta: es solo del Super Admin.
 */
export function SeccionElementos({
  elementos,
  hrefElementos,
}: {
  elementos: readonly ElementoPersonalizado[];
  /** Prefijo de las pantallas: `/nuevo` y `/${id}`. */
  hrefElementos: string;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-md border border-dashed border-border p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-medium tracking-tight">Elementos personalizados</h2>
            <EtiquetaSoloSuperAdmin />
          </div>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Lo propio del club que no es una instalación, como un arco de entrada. Se arma acá con
            piezas simples y se ubica desde el editor del predio de cada sede.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`${hrefElementos}/nuevo`}>
            <Plus className="size-4" />
            Nuevo elemento
          </Link>
        </Button>
      </div>
      {elementos.length === 0 ? (
        <VacioDeLista>Este club todavía no tiene elementos personalizados.</VacioDeLista>
      ) : (
        <GrillaDeLista>
          {elementos.map(({ id, nombre, piezas }) => (
            <TarjetaDeLista
              key={id}
              href={`${hrefElementos}/${id}`}
              media={
                <IconoDeLista>
                  <Shapes aria-hidden />
                </IconoDeLista>
              }
              titulo={nombre}
            >
              <p className="text-xs text-muted-foreground">
                {piezas.length === 1 ? "1 pieza" : `${piezas.length} piezas`}
              </p>
            </TarjetaDeLista>
          ))}
        </GrillaDeLista>
      )}
    </section>
  );
}
