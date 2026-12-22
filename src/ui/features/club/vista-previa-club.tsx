"use client";

import { useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import type { ClubConAvatar } from "@/dominio/avatar-club";
import {
  ESTADOS_SISTEMA,
  textoConContrasteAA,
  type PaletaDerivada,
} from "@/dominio/paleta";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { Interruptor } from "@/ui/compartidos/interruptor";

export function VistaPreviaClub({
  nombre,
  slug,
  escudo,
  colorPrincipal,
  color2,
  paleta,
  paletaOscuro,
  empiezaEnOscuro = false,
  dominioBase,
}: {
  nombre: string;
  slug: string;
  escudo: string | null;
  /** Los colores tal como se guardan: el avatar no usa los ajustados de la paleta. */
  colorPrincipal: string | null;
  color2: string | null;
  paleta: PaletaDerivada;
  paletaOscuro?: PaletaDerivada;
  /** Qué modo se ve mientras no se toca el interruptor. */
  empiezaEnOscuro?: boolean;
  dominioBase: string;
}) {
  const hayNombre = Boolean(nombre.trim());
  const visible = hayNombre ? nombre.trim() : "Nombre del club";
  const avatar = { nombre, escudo, colorPrincipal, color2 };
  const rival = "Rival de ejemplo";
  const [elegido, setElegido] = useState<boolean | null>(null);
  const oscuro = Boolean(paletaOscuro) && (elegido ?? empiezaEnOscuro);

  return (
    <aside className="flex flex-col gap-3">
      <div className="flex min-h-6 items-center justify-between gap-3">
        <p className="text-sm font-medium">Vista previa</p>
        {paletaOscuro ? (
          <div className="flex items-center gap-2">
            <Sun className="size-4 text-muted-foreground" aria-hidden />
            <Interruptor
              encendido={oscuro}
              etiqueta="Ver la vista previa en modo oscuro"
              onClick={() => setElegido(!oscuro)}
            />
            <Moon className="size-4 text-muted-foreground" aria-hidden />
          </div>
        ) : null}
      </div>
      <MarcoPreview
        visible={visible}
        avatar={avatar}
        paleta={oscuro && paletaOscuro ? paletaOscuro : paleta}
        rival={rival}
        slug={slug}
        dominioBase={dominioBase}
        estados={oscuro ? "oscuro" : "claro"}
      />
    </aside>
  );
}

function MarcoPreview({
  visible,
  avatar,
  paleta,
  rival,
  slug,
  dominioBase,
  estados,
}: {
  visible: string;
  avatar: ClubConAvatar;
  paleta: PaletaDerivada;
  rival: string;
  slug: string;
  dominioBase: string;
  estados: "claro" | "oscuro";
}) {
  return (
    <div
      className={
        estados === "oscuro"
          ? "modo-oscuro overflow-hidden rounded-md border border-border bg-card shadow-sm"
          : "modo-claro overflow-hidden rounded-md border border-border bg-card shadow-sm"
      }
    >
      <EncabezadoPreview visible={visible} avatar={avatar} paleta={paleta} />
      <div className="flex flex-col gap-3 bg-background p-3">
        <FilaColores paleta={paleta} />
        <div className="flex gap-2">
          <BotonMarca paleta={paleta} tono="marca">
            Ver club
          </BotonMarca>
          <BotonMarca paleta={paleta} tono="hover">
            Hover
          </BotonMarca>
          <BotonMarca paleta={paleta} tono="pressed">
            Pressed
          </BotonMarca>
        </div>
        <TarjetaEjemplo visible={visible} rival={rival} paleta={paleta} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          {dominioBase.trim()
            ? `App: admin.${dominioBase.trim()} y vivo.${dominioBase.trim()}`
            : `Sin dominio: /c/${slug || "identificador"}`}
        </p>
      </div>
      <div className="flex flex-col gap-2 border-t border-border bg-muted/40 px-3 py-2.5">
        <p className="text-xs font-medium text-muted-foreground">
          Estados del sistema (fijos)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {Object.values(ESTADOS_SISTEMA).map((estado) => (
            <span
              key={estado.etiqueta}
              className="rounded-sm px-2 py-0.5 text-xs font-medium tracking-wide uppercase"
              style={{
                background: estados === "oscuro" ? estado.oscuro : estado.claro,
                color: textoConContrasteAA(
                  estados === "oscuro" ? estado.oscuro : estado.claro,
                ),
              }}
            >
              {estado.etiqueta}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function FilaColores({ paleta }: { paleta: PaletaDerivada }) {
  const colores = [
    { color: paleta.marca, etiqueta: "Principal" },
    {
      color: paleta.secundario,
      etiqueta: paleta.secundarioExplicito ? "Secundario" : "Secundario (gris)",
    },
  ];
  return (
    <div className="flex gap-1.5" aria-label="Colores del club">
      {colores.map((item) => (
        <span
          key={item.etiqueta}
          className="flex h-7 flex-1 flex-col overflow-hidden rounded-sm ring-1 ring-black/10"
          title={item.etiqueta}
        >
          <span className="min-h-0 flex-1" style={{ background: item.color }} />
          <span className="bg-background px-1 py-0.5 text-center text-xs leading-none text-muted-foreground">
            {item.etiqueta}
          </span>
        </span>
      ))}
    </div>
  );
}

function EncabezadoPreview({
  visible,
  avatar,
  paleta,
}: {
  visible: string;
  avatar: ClubConAvatar;
  paleta: PaletaDerivada;
}) {
  return (
    <div
      className="flex items-center gap-3 border-b-2 px-3 py-3"
      style={{
        background: paleta.marca,
        color: paleta.textoSobreMarca,
        borderColor: paleta.secundario,
      }}
    >
      {/* El anillo separa el avatar de una cabecera del mismo color. */}
      <EscudoClub club={avatar} tamano="sm" className="ring-2 ring-current/40" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{visible}</p>
        <p className="truncate text-xs opacity-80">Admin</p>
      </div>
    </div>
  );
}

function BotonMarca({
  paleta,
  tono,
  children,
}: {
  paleta: PaletaDerivada;
  tono: "marca" | "hover" | "pressed";
  children: ReactNode;
}) {
  const fondo =
    tono === "hover" ? paleta.hover : tono === "pressed" ? paleta.pressed : paleta.marca;
  const texto = textoConContrasteAA(fondo);
  return (
    <span
      className="inline-flex h-8 flex-1 items-center justify-center rounded-sm px-2 text-xs font-medium"
      style={{ background: fondo, color: texto }}
    >
      {children}
    </span>
  );
}

function TarjetaEjemplo({
  visible,
  rival,
  paleta,
}: {
  visible: string;
  rival: string;
  paleta: PaletaDerivada;
}) {
  const linea = paleta.secundario;

  return (
    <div
      className="flex flex-col gap-2 rounded-sm border border-border bg-card p-3 text-card-foreground"
      style={{ boxShadow: `inset 3px 0 0 ${linea}` }}
    >
      <div
        className="h-0.5 w-full"
        style={{ background: linea }}
        aria-hidden
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium tracking-wide uppercase opacity-70">
          Próximo partido
        </p>
        <span
          className="rounded-sm px-2 py-0.5 text-xs font-medium tracking-wide uppercase"
          style={{
            background: paleta.secundario,
            color: textoConContrasteAA(paleta.secundario),
          }}
        >
          En vivo
        </span>
      </div>
      <p className="text-sm font-medium leading-snug">
        {visible} vs {rival}
      </p>
      <p className="text-xs opacity-70">Sáb 15:00 · Cancha 1</p>
    </div>
  );
}
