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
import { useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { CampoImagen, imagenPorGuardar, type CambioDeImagen } from "@/ui/compartidos/campo-imagen";
import { CLASE_CAMPO, ResultadoDeFormulario, SeccionDeFormulario } from "@/ui/compartidos/formulario";
import { CampoColor } from "@/ui/features/club/campo-color";
import {
  SeleccionDeDeportes,
  type DeporteElegible,
} from "@/ui/features/deportes/seleccion-de-deportes";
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
  textoGuardar = inicial ? "Guardar cambios" : "Guardar club",
  usarBarra = false,
  cancelarHref,
}: {
  inicial?: RivalExternoDetalle;
  puedeEditar: boolean;
  volverHref: string;
  guardar: (formData: FormData) => Promise<ResultadoConId | ResultadoSimple>;
  deportes?: readonly DeporteElegible[];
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
  const [logo, setLogo] = useState<CambioDeImagen | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const datos = {
    nombre,
    colorPrincipal,
    color2,
    telefono,
    email,
    direccion,
    web,
    ubicacion,
    // Una fila que quedó vacía no se guarda.
    redes: redes.filter((red) => red.valor.trim()),
    sedes: sedes.filter((sede) => sede.nombre.trim() || sede.direccion.trim() || sede.mapsUrl.trim()),
    deporteIds: [...deporteIds].sort(),
  };
  const { hayCambios, marcarGuardado } = useCambios(
    { ...datos, logo: imagenPorGuardar(logo) },
    { activo: Boolean(inicial) && puedeEditar },
  );

  return (
    <form
      id="formulario-rival"
      className="flex w-full flex-col gap-6"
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
          } else {
            setLogo(null);
            marcarGuardado({ ...datos, logo: null });
            setGuardado(true);
          }
          router.refresh();
        });
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rival-nombre">Nombre</Label>
          <Input
            className={CLASE_CAMPO}
            id="rival-nombre"
            value={nombre}
            onChange={(evento) => setNombre(evento.target.value)}
            disabled={!puedeEditar || pendiente}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="logo">Escudo opcional</Label>
          <CampoImagen
            id="logo"
            name="logo"
            nombreQuitar="quitarLogo"
            accept={LOGO_RIVAL_ACCEPT}
            actual={inicial?.logoUrl ?? null}
            club={{ nombre, colorPrincipal, color2 }}
            ayuda="PNG, JPG, WebP o GIF, hasta 2 MB. Sin escudo, van las iniciales."
            disabled={!puedeEditar || pendiente}
            onCambiar={setLogo}
          />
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
      </div>

      {deportes && deportes.length > 0 ? (
        <SeleccionDeDeportes
          titulo="Deportes"
          deportes={deportes}
          elegidos={deporteIds}
          onCambiar={setDeporteIds}
          deshabilitado={!puedeEditar || pendiente || deportesFijos}
        />
      ) : null}

      <SeccionDeFormulario titulo="Redes">
        {redes.map((red, indice) => (
          <div key={`red-${indice}`} className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <Select
              className={CLASE_CAMPO}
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
              className={CLASE_CAMPO}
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
                className={CLASE_CAMPO}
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
      </SeccionDeFormulario>

      <SeccionDeFormulario titulo="Sedes">
        {sedes.map((sede, indice) => (
          <div key={`sede-${indice}`} className="flex flex-col gap-4 rounded-md border border-border p-3">
            <Input
              className={CLASE_CAMPO}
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
              className={CLASE_CAMPO}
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
              className={CLASE_CAMPO}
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
      </SeccionDeFormulario>

      <ResultadoDeFormulario error={error} guardado={guardado && !hayCambios} />

      {puedeEditar ? (
        <BotoneraDeFormulario
          formId="formulario-rival"
          cancelarHref={cancelarHref ?? volverHref}
          etiqueta={textoGuardar}
          pendiente={pendiente}
          deshabilitado={Boolean(inicial) && !hayCambios}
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
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {etiqueta} <span className="font-normal text-muted-foreground">(opcional)</span>
      </Label>
      <Input
        className={CLASE_CAMPO}
        id={id}
        value={valor}
        disabled={disabled}
        onChange={(evento) => onChange(evento.target.value)}
      />
    </div>
  );
}
