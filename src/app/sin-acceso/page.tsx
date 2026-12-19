import { BotonSalir } from "@/ui/compartidos/boton-salir";
import { ShieldOff } from "lucide-react";
import {
  Contenido,
  MarcoAcceso,
} from "@/ui/compartidos/marco";
import { sesionRequerida } from "@/datos/consultas/acceso";
import { Etiqueta, Titular } from "@/ui/compartidos/estetica";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";

export const dynamic = "force-dynamic";

export default async function PaginaSinAcceso() {
  const sesion = await sesionRequerida("/sin-acceso");

  return (
    <MarcoAcceso>
      <Contenido className="justify-center gap-6 py-10 md:px-0 md:py-0">
        <div className="flex justify-end">
          <SelectorTema />
        </div>
        <div className="flex size-14 items-center justify-center rounded-md border border-border bg-muted">
          <ShieldOff className="size-6 text-muted-foreground" />
        </div>
        <div className="flex flex-col gap-3">
          <Etiqueta>Acceso</Etiqueta>
          <Titular className="text-4xl">Todavía no tenés acceso</Titular>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ingresaste con{" "}
            <span className="font-medium text-foreground">{sesion.email}</span>
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ese email no está como Super Admin ni como Admin de un club.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Pedile al Super Admin que te dé de alta. Cuando lo haga, la próxima
            vez que entres ya vas a ver tu club.
          </p>
        </div>
        <BotonSalir
          variant="outline"
          className="h-12 w-full text-base tracking-wide uppercase"
        >
          Cerrar sesión
        </BotonSalir>
      </Contenido>
    </MarcoAcceso>
  );
}
