"use client";

import type { ReactNode } from "react";
import { inicialesDesdeNombre } from "@/dominio/slug";
import {
  ESTADOS_SISTEMA,
  textoConContrasteAA,
  type PaletaDerivada,
} from "@/dominio/paleta";
import { CLASE_FOTO_COLOR } from "@/ui/fundamentos/imagenes";

export function VistaPreviaClub({
  nombre,
  slug,
  escudo,
  paleta,
  paletaOscuro,
  dominioBase,
}: {
  nombre: string;
  slug: string;
  escudo: string | null;
  paleta: PaletaDerivada;
  paletaOscuro?: PaletaDerivada;
  dominioBase: string;
}) {
  const hayNombre = Boolean(nombre.trim());
  const visible = hayNombre ? nombre.trim() : "Nombre del club";
  const iniciales = hayNombre ? inicialesDesdeNombre(visible) || "?" : "?";
  const rival = "Rival de ejemplo";

  return (
    <aside className="flex flex-col gap-3">
      <p className="text-sm font-medium">Vista previa</p>
      <MarcoPreview
        etiqueta="Claro"
        visible={visible}
        iniciales={iniciales}
        escudo={escudo}
        paleta={paleta}
        rival={rival}
        slug={slug}
        dominioBase={dominioBase}
        estados="claro"
      />
      {paletaOscuro ? (
        <MarcoPreview
          etiqueta="Oscuro"
          visible={visible}
          iniciales={iniciales}
          escudo={escudo}
          paleta={paletaOscuro}
          rival={rival}
          slug={slug}
          dominioBase={dominioBase}
          estados="oscuro"
        />
      ) : null}
    </aside>
  );
}

function MarcoPreview({
  etiqueta,
  visible,
  iniciales,
  escudo,
  paleta,
  rival,
  slug,
  dominioBase,
  estados,
}: {
  etiqueta: string;
  visible: string;
  iniciales: string;
  escudo: string | null;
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
      <p className="border-b border-border px-3 py-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {etiqueta}
      </p>
      <EncabezadoPreview
        visible={visible}
        iniciales={iniciales}
        escudo={escudo}
        paleta={paleta}
      />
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
  iniciales,
  escudo,
  paleta,
}: {
  visible: string;
  iniciales: string;
  escudo: string | null;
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
      <div
        className="flex size-10 shrink-0 items-center justify-center overflow-hidden bg-background ring-1 ring-foreground/10"
        style={{ borderRadius: escudo ? "0.25rem" : "9999px" }}
      >
        {escudo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={escudo}
            alt=""
            className={`size-full object-contain p-0.5 ${CLASE_FOTO_COLOR}`}
          />
        ) : (
          <span
            className="text-xs font-medium"
            style={{ color: paleta.marca }}
          >
            {iniciales}
          </span>
        )}
      </div>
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
