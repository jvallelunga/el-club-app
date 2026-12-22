"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { REDES_SOCIALES, type RedSocialInput } from "@/dominio/contacto";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  LOGO_RIVAL_ACCEPT,
  type RivalExternoDetalle,
} from "@/dominio/rival-externo";
import type { SedeInput } from "@/dominio/sedes";
import { Casilla } from "@/ui/compartidos/casilla";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { CampoColor } from "@/ui/features/club/campo-color";
import { MapaEstatico } from "@/ui/features/sedes/mapa-estatico";
import { BotoneraDeFormulario } from "@/ui/compartidos/shell-admin";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";

const SEDE_VACIA: SedeInput = { nombre: "", direccion: "", mapsUrl: "" };
const RED_VACIA: RedSocialInput = { red: "instagram", etiqueta: "", valor: "" };

export function FormularioRivalExterno({
  inicial,
  puedeEditar,
  volverHref,
  guardar,
  deportes,
  deportesFijos,
  textoGuardar = "Guardar club",
  usarBarra = false,
  cancelarHref,
}: {
  inicial?: RivalExternoDetalle;
  puedeEditar: boolean;
  volverHref: string;
  guardar: (formData: FormData) => Promise<ResultadoConId | ResultadoSimple>;
  deportes?: readonly { id: string; nombre: string }[];
  deportesFijos?: boolean;
  textoGuardar?: string;
  usarBarra?: boolean;
  cancelarHref?: string;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [colorPrincipal, setColorPrincipal] = useState(inicial?.colorPrincipal ?? "");
  const [color2, setColor2] = useState(inicial?.color2 ?? "");
  const [telefono, setTelefono] = useState(inicial?.telefono ?? "");
  const [email, setEmail] = useState(inicial?.email ?? "");
  const [direccion, setDireccion] = useState(inicial?.direccion ?? "");
  const [web, setWeb] = useState(inicial?.web ?? "");
  const [ubicacion, setUbicacion] = useState(inicial?.ubicacion ?? "");
  const [redes, setRedes] = useState<RedSocialInput[]>(
    inicial?.redes.length ? inicial.redes : [],
  );
  const [sedes, setSedes] = useState<SedeInput[]>(
    inicial?.sedes.length ? inicial.sedes : [],
  );
  const [deporteIds, setDeporteIds] = useState<string[]>(inicial?.deporteIds ?? []);
  const [escudoElegido, setEscudoElegido] = useState<string | null>(null);
  const [quitarEscudo, setQuitarEscudo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const miniatura = escudoElegido ?? (quitarEscudo ? null : (inicial?.logoUrl ?? null));

  function elegirEscudo(archivo: File | undefined) {
    if (!archivo) {
      setEscudoElegido(null);
      return;
    }
    setQuitarEscudo(false);
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string") setEscudoElegido(lector.result);
    };
    lector.readAsDataURL(archivo);
  }

  return (
    <form
      id="formulario-rival"
      className="flex w-full flex-col gap-5"
      onSubmit={(evento) => {
        evento.preventDefault();
        if (!puedeEditar) return;
        setError(null);
        const form = new FormData(evento.currentTarget);
        form.set("nombre", nombre);
        form.set("colorPrincipal", colorPrincipal);
        form.set("color2", color2);
        form.set("telefono", telefono);
        form.set("email", email);
        form.set("direccion", direccion);
        form.set("web", web);
        form.set("ubicacion", ubicacion);
        form.set("redes", JSON.stringify(redes));
        form.set("sedes", JSON.stringify(sedes));
        form.set("deportes", JSON.stringify(deporteIds));
        startTransition(async () => {
          const resultado = await guardar(form);
          if (!resultado.ok) {
            setError(resultado.error);
            return;
          }
          if ("id" in resultado && resultado.id) {
            router.push(`${volverHref}/${resultado.id}`);
          }
          router.refresh();
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="rival-nombre">Nombre</Label>
        <Input
          id="rival-nombre"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          disabled={!puedeEditar || pendiente}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-end gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Label htmlFor="logo">Escudo opcional</Label>
            <Input
              id="logo"
              name="logo"
              type="file"
              accept={LOGO_RIVAL_ACCEPT}
              disabled={!puedeEditar || pendiente}
              onChange={(evento) => elegirEscudo(evento.target.files?.[0])}
            />
          </div>
          {miniatura ? (
            <EscudoClub
              club={{ nombre, escudo: miniatura, colorPrincipal: null, color2: null }}
              className="size-[3.375rem]"
            />
          ) : null}
        </div>
        {inicial?.logoUrl && puedeEditar ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="quitarLogo"
              value="si"
              checked={quitarEscudo}
              disabled={pendiente}
              onChange={(evento) => {
                setQuitarEscudo(evento.target.checked);
                if (!evento.target.checked) return;
                setEscudoElegido(null);
                const archivo = evento.target.form?.elements.namedItem("logo");
                if (archivo instanceof HTMLInputElement) archivo.value = "";
              }}
            />
            Quitar el escudo
          </label>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoColor
          id="rival-color-1"
          etiqueta="Color principal"
          valor={colorPrincipal}
          onChange={setColorPrincipal}
          ayuda="Opcional. El selector o el hexadecimal."
          opcional
          disabled={!puedeEditar || pendiente}
        />
        <CampoColor
          id="rival-color-2"
          etiqueta="Segundo color"
          valor={color2}
          onChange={setColor2}
          ayuda="Opcional. El selector o el hexadecimal."
          opcional
          disabled={!puedeEditar || pendiente}
          onQuitar={puedeEditar && color2 ? () => setColor2("") : undefined}
        />
      </div>

      <Campo id="rival-telefono" etiqueta="Teléfono" valor={telefono} onChange={setTelefono} disabled={!puedeEditar || pendiente} />
      <Campo id="rival-email" etiqueta="Email" valor={email} onChange={setEmail} disabled={!puedeEditar || pendiente} />
      <Campo id="rival-direccion" etiqueta="Dirección" valor={direccion} onChange={setDireccion} disabled={!puedeEditar || pendiente} />
      <Campo id="rival-web" etiqueta="Web" valor={web} onChange={setWeb} disabled={!puedeEditar || pendiente} />
      <Campo id="rival-ubicacion" etiqueta="Ubicación" valor={ubicacion} onChange={setUbicacion} disabled={!puedeEditar || pendiente} />

      {deportes && deportes.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Deportes</legend>
          {deportes.map((deporte) => (
            <label key={deporte.id} className="flex items-center gap-2 text-sm">
              <Casilla
                checked={deporteIds.includes(deporte.id)}
                disabled={!puedeEditar || pendiente || deportesFijos}
                onChange={(evento) =>
                  setDeporteIds((lista) =>
                    evento.target.checked
                      ? [...lista, deporte.id]
                      : lista.filter((id) => id !== deporte.id),
                  )
                }
              />
              {deporte.nombre}
            </label>
          ))}
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium">Redes</legend>
        {redes.map((red, indice) => (
          <div key={`red-${indice}`} className="grid gap-2 sm:grid-cols-[10rem_1fr]">
            <Select
              value={red.red}
              disabled={!puedeEditar || pendiente}
              onChange={(evento) =>
                setRedes((lista) =>
                  lista.map((item, i) =>
                    i === indice ? { ...item, red: evento.target.value } : item,
                  ),
                )
              }
            >
              {REDES_SOCIALES.map((opcion) => (
                <option key={opcion.id} value={opcion.id}>
                  {opcion.etiqueta}
                </option>
              ))}
            </Select>
            <Input
              value={red.valor}
              disabled={!puedeEditar || pendiente}
              placeholder="Usuario, link o número"
              onChange={(evento) =>
                setRedes((lista) =>
                  lista.map((item, i) =>
                    i === indice ? { ...item, valor: evento.target.value } : item,
                  ),
                )
              }
            />
            {red.red === "otra" ? (
              <Input
                value={red.etiqueta ?? ""}
                disabled={!puedeEditar || pendiente}
                placeholder="Nombre de la red"
                onChange={(evento) =>
                  setRedes((lista) =>
                    lista.map((item, i) =>
                      i === indice ? { ...item, etiqueta: evento.target.value } : item,
                    ),
                  )
                }
              />
            ) : null}
          </div>
        ))}
        {puedeEditar ? (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => setRedes((lista) => [...lista, { ...RED_VACIA }])}
          >
            Agregar red
          </Button>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="text-sm font-medium">Sedes</legend>
        {sedes.map((sede, indice) => (
          <div key={`sede-${indice}`} className="flex flex-col gap-2 rounded-md border border-border p-3">
            <Input
              value={sede.nombre}
              disabled={!puedeEditar || pendiente}
              placeholder="Nombre"
              onChange={(evento) =>
                setSedes((lista) =>
                  lista.map((item, i) =>
                    i === indice ? { ...item, nombre: evento.target.value } : item,
                  ),
                )
              }
            />
            <Input
              value={sede.direccion}
              disabled={!puedeEditar || pendiente}
              placeholder="Dirección"
              onChange={(evento) =>
                setSedes((lista) =>
                  lista.map((item, i) =>
                    i === indice ? { ...item, direccion: evento.target.value } : item,
                  ),
                )
              }
            />
            <Input
              value={sede.mapsUrl}
              disabled={!puedeEditar || pendiente}
              placeholder="Ubicación (link de Google Maps)"
              onChange={(evento) =>
                setSedes((lista) =>
                  lista.map((item, i) =>
                    i === indice ? { ...item, mapsUrl: evento.target.value } : item,
                  ),
                )
              }
            />
            <MapaEstatico link={sede.mapsUrl} direccion={sede.direccion} />
          </div>
        ))}
        {puedeEditar ? (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => setSedes((lista) => [...lista, { ...SEDE_VACIA }])}
          >
            Agregar sede
          </Button>
        ) : null}
      </fieldset>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {puedeEditar ? (
        <BotoneraDeFormulario
          formId="formulario-rival"
          cancelarHref={cancelarHref ?? volverHref}
          etiqueta={textoGuardar}
          pendiente={pendiente}
          activa={usarBarra}
        />
      ) : null}
    </form>
  );
}

function Campo({
  id,
  etiqueta,
  valor,
  onChange,
  disabled,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {etiqueta} <span className="font-normal text-muted-foreground">(opcional)</span>
      </Label>
      <Input
        id={id}
        value={valor}
        disabled={disabled}
        onChange={(evento) => onChange(evento.target.value)}
      />
    </div>
  );
}
