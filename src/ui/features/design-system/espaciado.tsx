"use client";

import { useState, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { Badge } from "@/ui/nativos/badge";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
import { CLASE_CAMPO, SeccionDeFormulario } from "@/ui/compartidos/formulario";
import { BarraDeLista, GrillaDeLista, TarjetaDeLista } from "@/ui/compartidos/lista";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";

const CLUB = {
  nombre: "Los Cardos",
  escudo: null,
  colorPrincipal: "#1f4b3a",
  color2: "#c4a035",
};

/** La escala de `docs/design-system.md`, «Espaciado», con un caso real de cada nivel. */
export function EjemploDeEspaciado() {
  const [busqueda, setBusqueda] = useState("");
  return (
    <section id="espaciado" className="flex flex-col gap-4">
      <h2 className="font-display text-2xl uppercase">Espaciado</h2>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Cinco niveles, elegidos por lo que separan. Siempre con gap en el contenedor, nunca
        con márgenes ni space-*. Un valor fuera de la escala no pasa el lint.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <Nivel medidas={[24]} clases="gap-6" uso="Bloques principales de una pantalla" ancho>
          <SeccionDePanel
            descripcion="SeccionDePanel: el contenedor de toda pantalla. Pone los 24px entre la descripción, el buscador y el contenido."
            accion={<Button variant="outline">Acción</Button>}
          >
            <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre" />
            <GrillaDeLista>
              {["Primera tarjeta", "Segunda tarjeta"].map((titulo) => (
                <TarjetaDeLista
                  key={titulo}
                  titulo={titulo}
                  media={<EscudoClub club={CLUB} />}
                >
                  <p className="text-xs text-muted-foreground">Contenido de la sección</p>
                </TarjetaDeLista>
              ))}
            </GrillaDeLista>
          </SeccionDePanel>
        </Nivel>
        <Nivel medidas={[16]} clases="gap-4" uso="Contenido dentro de una sección">
          <SeccionDeFormulario titulo="Contacto">
            <Campo id="espaciado-telefono" etiqueta="Teléfono" />
            <Campo id="espaciado-email" etiqueta="Email" />
          </SeccionDeFormulario>
        </Nivel>
        <Nivel
          medidas={[12]}
          clases="gap-3"
          uso="Tarjetas de una grilla, controles en fila, avatar y texto"
        >
          <div className="flex items-center gap-3">
            <EscudoClub club={CLUB} />
            <p className="text-sm">Avatar y texto</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md border border-border bg-card p-3 text-sm">Tarjeta</div>
            <div className="rounded-md border border-border bg-card p-3 text-sm">Tarjeta</div>
          </div>
        </Nivel>
        <Nivel medidas={[8]} clases="gap-2" uso="Acciones y elementos chicos">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline">Cancelar</Button>
            <Button>Guardar</Button>
          </div>
          <p className="flex items-center gap-2 text-sm">
            <MapPin aria-hidden className="size-4" />
            Ícono y texto
          </p>
        </Nivel>
        <Nivel
          medidas={[6, 4]}
          clases="gap-1.5 · gap-1"
          uso="Etiqueta y su campo (6px); título y subtítulo, o badges (4px)"
        >
          <Campo id="espaciado-nombre" etiqueta="Nombre" />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">Título</p>
            <p className="text-xs text-muted-foreground">Subtítulo</p>
          </div>
          <div className="flex flex-wrap gap-1">
            <Badge variant="outline">Suspendida</Badge>
            <Badge variant="outline">Extra</Badge>
          </div>
        </Nivel>
      </div>
    </section>
  );
}

function Nivel({
  medidas,
  clases,
  uso,
  ancho = false,
  children,
}: {
  /** En px, de mayor a menor. */
  medidas: readonly number[];
  clases: string;
  uso: string;
  ancho?: boolean;
  children: ReactNode;
}) {
  return (
    <article
      className={`flex flex-col gap-4 rounded-md border border-border p-4 ${ancho ? "md:col-span-2" : ""}`}
    >
      <header className="flex items-center gap-3">
        <span aria-hidden className="flex shrink-0 items-center gap-1">
          {medidas.map((medida) => (
            <span key={medida} className="h-6 bg-primary" style={{ width: medida }} />
          ))}
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">
            {medidas.map((medida) => `${medida}px`).join(" · ")}{" "}
            <code className="font-mono text-xs text-muted-foreground">{clases}</code>
          </h3>
          <p className="text-xs text-muted-foreground">{uso}</p>
        </div>
      </header>
      {children}
    </article>
  );
}

function Campo({ id, etiqueta }: { id: string; etiqueta: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} className={CLASE_CAMPO} />
    </div>
  );
}
