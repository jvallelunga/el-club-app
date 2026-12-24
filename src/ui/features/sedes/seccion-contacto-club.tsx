import type { ContactoClub } from "@/dominio/contacto";
import type { ResultadoSimple } from "@/dominio/resultado";
import { FormularioContactoClub } from "./formulario-contacto-club";

/** «Contacto y redes» de la ficha de un club, igual en su panel y en el del Super Admin. */
export function SeccionContactoClub({
  contacto,
  guardar,
}: {
  contacto: ContactoClub;
  guardar: (formData: FormData) => Promise<ResultadoSimple>;
}) {
  return (
    <section
      id="contacto"
      className="flex scroll-mt-28 flex-col gap-4 border-t border-border pt-6"
    >
      <div className="flex max-w-2xl flex-col gap-1">
        <h2 className="text-lg font-medium tracking-tight">Contacto y redes</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Todos los campos son opcionales. Los puede editar un Admin del club o un Super Admin. Las
          redes se eligen de una lista (y se puede agregar otra) y se reordenan.
        </p>
      </div>
      <FormularioContactoClub
        inicial={{
          telefono: contacto.telefono,
          email: contacto.email,
          direccion: contacto.direccion,
          web: contacto.web,
          redes: contacto.redes.map(({ id, red, etiqueta, valor }) => ({
            id,
            red,
            etiqueta: etiqueta ?? undefined,
            valor,
          })),
        }}
        guardar={guardar}
      />
    </section>
  );
}
