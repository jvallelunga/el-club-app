"use client";

import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from "lucide-react";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Button } from "@/ui/nativos/button";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import { cn } from "@/lib/utils";
import {
  REDES_SOCIALES,
  type ErroresContacto,
  type IdRedSocial,
} from "@/dominio/contacto";

export type RedSocialFormulario = {
  id: string;
  red: IdRedSocial;
  etiqueta?: string | null;
  valor: string;
};

export type ContactoClubFormulario = {
  telefono: string;
  email: string;
  direccion: string;
  web: string;
  redes: RedSocialFormulario[];
};

const SELECT = cn(CLASE_CAMPO, "w-full border border-input bg-background");

function nuevaRed(): RedSocialFormulario {
  return {
    id: `r-${crypto.randomUUID()}`,
    red: "instagram",
    valor: "",
  };
}

/** «Contacto y redes» dentro del formulario del club, que lo guarda junto con el resto. */
export function CamposContactoClub({
  valor,
  onCambiar,
  errores = {},
}: {
  valor: ContactoClubFormulario;
  onCambiar: (valor: ContactoClubFormulario) => void;
  errores?: ErroresContacto;
}) {
  const { telefono, email, direccion, web, redes } = valor;
  const cambiar = (cambio: Partial<ContactoClubFormulario>) => onCambiar({ ...valor, ...cambio });

  function actualizarRed(id: string, cambio: Partial<RedSocialFormulario>) {
    cambiar({ redes: redes.map((red) => (red.id === id ? { ...red, ...cambio } : red)) });
  }

  function mover(indice: number, delta: -1 | 1) {
    const copia = [...redes];
    const [item] = copia.splice(indice, 1);
    copia.splice(indice + delta, 0, item);
    cambiar({ redes: copia });
  }

  return (
    <section
      id="contacto"
      className="flex scroll-mt-28 flex-col gap-6 border-t border-border pt-6"
    >
      <div className="flex max-w-2xl flex-col gap-1">
        <h2 className="text-lg font-medium tracking-tight">Contacto y redes</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Todos los campos son opcionales. Las redes se eligen de una lista (y se puede agregar
          otra) y se reordenan.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contacto-telefono" className="text-sm">
            Teléfono{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="contacto-telefono"
            type="tel"
            value={telefono}
            onChange={(e) => cambiar({ telefono: e.target.value })}
            placeholder="+54 11 0000-0000"
            autoComplete="tel"
            className={CLASE_CAMPO}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contacto-email" className="text-sm">
            Email{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="contacto-email"
            type="email"
            value={email}
            onChange={(e) => cambiar({ email: e.target.value })}
            placeholder="contacto@club.com"
            autoComplete="email"
            className={CLASE_CAMPO}
            aria-invalid={Boolean(errores.email)}
          />
          {errores.email ? (
            <p className="text-sm text-destructive" role="alert">
              {errores.email}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <Label htmlFor="contacto-direccion" className="text-sm">
            Dirección{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="contacto-direccion"
            value={direccion}
            onChange={(e) => cambiar({ direccion: e.target.value })}
            placeholder="Calle y número, ciudad"
            autoComplete="street-address"
            className={CLASE_CAMPO}
          />
        </div>
        <div className="flex flex-col gap-1.5 md:col-span-2">
          <Label htmlFor="contacto-web" className="text-sm">
            Web{" "}
            <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="contacto-web"
            type="url"
            value={web}
            onChange={(e) => cambiar({ web: e.target.value })}
            placeholder="https://"
            autoComplete="url"
            className={CLASE_CAMPO}
            aria-invalid={Boolean(errores.web)}
          />
          {errores.web ? (
            <p className="text-sm text-destructive" role="alert">
              {errores.web}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-medium">Redes sociales</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Todas opcionales. Podés sumar Instagram, Facebook, X, YouTube, TikTok, WhatsApp,
            LinkedIn u otra red, y cambiar el orden.
          </p>
        </div>

        {redes.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            Todavía no hay redes. Agregá la primera cuando quieras.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {redes.map((red, indice) => (
              <li
                key={red.id}
                className="flex flex-col gap-4 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-start"
              >
                <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`red-${red.id}`} className="text-sm">
                      Red
                    </Label>
                    <select
                      id={`red-${red.id}`}
                      value={red.red}
                      onChange={(e) =>
                        actualizarRed(red.id, {
                          red: e.target.value as IdRedSocial,
                          etiqueta:
                            e.target.value === "otra" ? red.etiqueta : undefined,
                        })
                      }
                      className={SELECT}
                    >
                      {REDES_SOCIALES.map((opcion) => (
                        <option key={opcion.id} value={opcion.id}>
                          {opcion.etiqueta}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`valor-${red.id}`} className="text-sm">
                      {red.red === "whatsapp" ? "Número o link" : "URL o usuario"}
                    </Label>
                    <Input
                      id={`valor-${red.id}`}
                      value={red.valor}
                      onChange={(e) =>
                        actualizarRed(red.id, { valor: e.target.value })
                      }
                      placeholder={
                        red.red === "instagram"
                          ? "@club"
                          : red.red === "whatsapp"
                            ? "+54 11 0000-0000"
                            : "https://"
                      }
                      className={CLASE_CAMPO}
                    />
                  </div>
                  {red.red === "otra" ? (
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <Label htmlFor={`etiqueta-${red.id}`} className="text-sm">
                        Nombre de la red
                      </Label>
                      <Input
                        id={`etiqueta-${red.id}`}
                        value={red.etiqueta ?? ""}
                        onChange={(e) =>
                          actualizarRed(red.id, { etiqueta: e.target.value })
                        }
                        placeholder="Por ejemplo, canal de videos"
                        className={CLASE_CAMPO}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:flex-col sm:pt-7">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11"
                    aria-label="Subir"
                    disabled={indice === 0}
                    onClick={() => mover(indice, -1)}
                  >
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11"
                    aria-label="Bajar"
                    disabled={indice === redes.length - 1}
                    onClick={() => mover(indice, 1)}
                  >
                    <ChevronDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 text-destructive"
                    aria-label="Quitar red"
                    onClick={() =>
                      cambiar({ redes: redes.filter((item) => item.id !== red.id) })
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full rounded-xl sm:w-auto"
          onClick={() => cambiar({ redes: [...redes, nuevaRed()] })}
        >
          <Plus className="size-4" />
          Agregar red
        </Button>
        {errores.redes ? (
          <p className="text-sm text-destructive" role="alert">
            {errores.redes}
          </p>
        ) : null}
      </div>
    </section>
  );
}
