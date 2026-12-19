"use client";

import { useMemo, useState } from "react";
import { derivarPaleta } from "@/dominio/paleta";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Badge } from "@/ui/nativos/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/ui/nativos/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/nativos/dialog";
import { ProveedorPaleta } from "@/ui/fundamentos/proveedor-paleta";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { ProveedorAparienciaClub } from "@/ui/fundamentos/apariencia-club";
import { SelectorTemaSiCorresponde } from "@/ui/fundamentos/selector-tema-club";
import { paletaProducto } from "@/ui/fundamentos/tema";
import { CLASE_FOTO_COLOR } from "@/ui/fundamentos/imagenes";
import { VistaPreviaClub } from "@/ui/features/club/vista-previa-club";
import {
  EncabezadoPanel,
  Etiqueta,
  FotoDecorativa,
  NumeroAcento,
  Titular,
} from "@/ui/compartidos/estetica";
import { EtiquetaSoloSuperAdmin } from "@/ui/compartidos/etiqueta-solo-super-admin";
import { InicioClub } from "@/ui/features/club/inicio-club";
import { TarjetaContenido } from "@/ui/features/contenidos/tarjeta-contenido";
import { VistaPlanDelDia } from "@/ui/features/planes/vista-plan-del-dia";
import { VistaRutina } from "@/ui/features/rutinas/vista-rutina";
import { VistaRutinaPorPosicion } from "@/ui/features/rutinas/vista-rutina-por-posicion";
import { BotonPrincipal, Cabecera, MarcoAcceso } from "@/ui/compartidos/marco";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";

const PALETAS = {
  producto: { etiqueta: "Producto", paleta: paletaProducto },
  clubA: {
    etiqueta: "Club Atlético Ejemplo",
    paleta: derivarPaleta("#1f4b3a", "#c4a035"),
  },
  clubB: {
    etiqueta: "Club Social Ejemplo",
    paleta: derivarPaleta("#7a1f2b"),
  },
} as const;

type ClavePaleta = keyof typeof PALETAS;

export function CatalogoDesignSystem() {
  const [clave, setClave] = useState<ClavePaleta>("producto");
  const paleta = useMemo(() => PALETAS[clave].paleta, [clave]);

  return (
    <ProveedorPaleta paleta={paleta} className="min-h-svh bg-background px-6 py-10">
      <div className="flex w-full flex-col gap-10">
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-2">
            <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">
              Design system
            </p>
            <h1 className="font-display text-4xl tracking-tight uppercase">
              Catálogo
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SelectorTema />
            <label className="flex items-center gap-2 text-sm">
              Paleta
              <select
                className="h-8 rounded-md border border-border bg-background px-2"
                value={clave}
                onChange={(evento) =>
                  setClave(evento.target.value as ClavePaleta)
                }
              >
                {Object.entries(PALETAS).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.etiqueta}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Tokens</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Muestra nombre="Fondo" clase="bg-background text-foreground border" />
            <Muestra nombre="Texto" clase="bg-foreground text-background" />
            <Muestra nombre="Acento" clase="bg-primary text-primary-foreground" />
            <Muestra
              nombre="Secundario"
              clase="bg-secundario text-foreground border border-border"
            />
            <Muestra
              nombre="Gris"
              clase="bg-muted text-muted-foreground border border-border"
            />
            <Muestra nombre="Borde" clase="border border-border bg-card" />
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Radios</h2>
          <p className="text-sm text-muted-foreground">
            Superficies rectangulares: 4px. Círculo solo en avatares y puntos.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-40 items-end rounded-md border border-border bg-card p-2 text-xs">
              Tarjeta 4px
            </div>
            <Button>Botón 4px</Button>
            <div className="size-12 rounded-full bg-muted" aria-hidden />
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Posiciones de juego</h2>
          <p className="text-sm text-muted-foreground">
            Lista del catálogo de un deporte: orden, nombre y acciones en la misma fila.
          </p>
          <ol className="divide-y divide-border rounded-md border border-border bg-card">
            <li className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="w-5 text-xs text-muted-foreground">1</span>
              Pilar
            </li>
            <li className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="w-5 text-xs text-muted-foreground">2</span>
              Hooker
            </li>
          </ol>
          <p className="text-sm text-muted-foreground">
            En el plantel, la lista de la Persona se ve en chips y se edita en el lugar.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs">
              Wing
            </span>
            <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs">
              Fullback
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Ancho</h2>
          <p className="text-sm text-muted-foreground">
            El contenido del panel usa todo el ancho. Un párrafo de ayuda puede
            acotar su propio texto.
          </p>
          <div className="rounded-md border border-border bg-card p-4 text-sm">
            Lista, ficha y formulario a ancho completo.
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Tipografía</h2>
          <Etiqueta>Gestión deportiva</Etiqueta>
          <Titular className="text-5xl">Oswald titular</Titular>
          <p className="text-base">
            Barlow en texto, formularios y tablas. Club Atlético Ejemplo.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Componentes</h2>
          <div className="flex flex-wrap gap-2">
            <Button>Principal</Button>
            <Button variant="outline">Secundario</Button>
            <Button variant="ghost">Fantasma</Button>
            <Badge>Badge</Badge>
          </div>
          <div className="max-w-xs">
            <BotonPrincipal type="button" className="tracking-wide uppercase">
              Ingresar
            </BotonPrincipal>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="catalogo-input">Campo</Label>
              <Input id="catalogo-input" placeholder="Club Atlético Ejemplo" />
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Tarjeta</CardTitle>
                <CardDescription>Superficie con borde fino.</CardDescription>
              </CardHeader>
              <CardContent>Contenido de ejemplo.</CardContent>
            </Card>
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Abrir diálogo</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Diálogo</DialogTitle>
                <DialogDescription>
                  Componente nativo del catálogo.
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
          <div className="overflow-hidden rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Persona</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border">
                  <td className="px-3 py-2">Ana Ejemplo</td>
                  <td className="px-3 py-2">Activa</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">
            Todavía no hay elementos para mostrar.
          </p>
          <VistaPreviaClub
            nombre="Club Atlético Ejemplo"
            slug="club-atletico-ejemplo"
            escudo={null}
            paleta={paleta}
            paletaOscuro={paleta}
            dominioBase="clubejemplo.com.ar"
          />
          <InicioClub
            slug="club-atletico-ejemplo"
            etiqueta="Panel del club"
            resumen={{
              jugadores: 18,
              lesionados: 4,
              sesionesDeLaSemana: 1,
              proximas: [
                {
                  id: "s1",
                  divisionAnioId: "da-1",
                  divisionId: "m16",
                  deporteId: "rugby",
                  divisionNombre: "M16",
                  fecha: "2026-12-18",
                  horaInicio: "18:00",
                  horaFin: "19:30",
                  lugar: "Cancha 1",
                  suspendida: false,
                },
              ],
            }}
          />
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <TarjetaContenido
              contenido={{
                id: "demo-yt",
                link: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
                titulo: "Pase corto",
                descripcion: "Trabajo de manos.",
                plataforma: "youtube",
                tags: ["pase"],
                subidoPorUsuarioId: "u1",
                subidoPorNombre: "Ana Pérez",
              }}
            />
            <TarjetaContenido
              contenido={{
                id: "demo-otra",
                link: "https://vimeo.com/123456",
                titulo: "Charla técnica",
                descripcion: null,
                plataforma: "otra",
                tags: ["charla"],
                subidoPorUsuarioId: "u2",
                subidoPorNombre: "Leo Díaz",
              }}
            />
          </div>
          <VistaPlanDelDia
            fecha="2026-12-21"
            divisiones={["M17 19:00–20:30", "M19 19:00–20:30"]}
            cuerpo={{
              objetivos: ["Salir jugando", "Defender el breakdown"],
              filas: [
                {
                  bloque: "JUEGO",
                  minutos: 20,
                  intensidad: "MEDIA",
                  objetivo: "Ocupar el espacio",
                  actividad: "Juego reducido 7 vs 7",
                  puntos: "Mirar al compañero",
                  contenidoId: null,
                },
              ],
            }}
          />
          <VistaRutina
            jugadores={[
              { nombre: "Ana Pérez", divisionNombre: "M17" },
              { nombre: "Leo Díaz", divisionNombre: "M19" },
            ]}
            cuerpo={{
              objetivos: ["Mejorar el pase"],
              filas: [
                {
                  bloque: "HÁBITOS",
                  minutos: 15,
                  intensidad: "MEDIA",
                  objetivo: "Pasar con precisión",
                  actividad: "Pases cortos",
                  puntos: "Mirar al receptor",
                  contenidoId: null,
                },
              ],
            }}
          />
          <VistaRutinaPorPosicion
            posiciones={["Wing", "Centro"]}
            divisiones={["M17", "M19"]}
            jugadores={[
              {
                nombre: "Ana Pérez",
                divisionNombre: "M17",
                posicionesQueCorresponden: ["Wing", "Centro"],
              },
              {
                nombre: "Leo Díaz",
                divisionNombre: "M19",
                posicionesQueCorresponden: ["Wing"],
              },
            ]}
            cuerpo={{
              objetivos: ["Mejorar el pase"],
              filas: [
                {
                  bloque: "HÁBITOS",
                  minutos: 15,
                  intensidad: "MEDIA",
                  objetivo: "Pasar con precisión",
                  actividad: "Pases cortos",
                  puntos: "Mirar al receptor",
                  contenidoId: null,
                },
              ],
            }}
          />
          <EncabezadoPanel etiqueta="Panel del club" titulo="Personas" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumeroAcento valor="18" etiqueta="Plantel" />
            <NumeroAcento valor="4" etiqueta="Candidatos" />
            <NumeroAcento valor="1" etiqueta="Conflicto" />
          </div>
          <p className="text-sm text-muted-foreground">
            En el panel del club, el Admin deja el selector Claro / Oscuro /
            Sistema o fija un modo. Si el modo está fijo, el selector no
            aparece.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <ProveedorAparienciaClub selectorVisible>
              <SelectorTemaSiCorresponde />
            </ProveedorAparienciaClub>
            <ProveedorAparienciaClub selectorVisible={false}>
              <SelectorTemaSiCorresponde />
              <span className="text-xs text-muted-foreground">
                Modo fijo: sin selector
              </span>
            </ProveedorAparienciaClub>
          </div>
          <EtiquetaSoloSuperAdmin />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Marcos</h2>
          <Cabecera titulo="El Club App" huecoSelector={false} />
          <div className="h-[28rem] overflow-hidden border border-border">
            <MarcoAcceso
              className="min-h-[28rem]"
              foto={{ src: "/fotos/entrenamiento.svg", alt: "Entrenamiento" }}
              panel={
                <div>
                  <Etiqueta>Ingreso</Etiqueta>
                  <Titular className="mt-2 text-4xl">La app del club</Titular>
                </div>
              }
            >
              <p className="px-5 py-8 text-sm text-muted-foreground">
                Formulario de ingreso.
              </p>
            </MarcoAcceso>
          </div>
          <div className="h-[28rem] overflow-hidden border border-border">
            <ShellAdmin
              titulo="Inicio"
              subtitulo="Super Admin"
              paneles={{ esSuperAdmin: true, clubes: [] }}
              activo="inicio"
            >
              <p className="text-sm text-muted-foreground">
                Panel del Super Admin.
              </p>
            </ShellAdmin>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl uppercase">Imágenes</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <figure className="flex flex-col gap-2">
              <FotoDecorativa
                src="/fotos/cancha.svg"
                alt="Cancha de entrenamiento"
                className="h-28 w-full"
              />
              <figcaption className="text-xs text-muted-foreground">
                Decorativa: escala de grises
              </figcaption>
            </figure>
            <figure className="flex flex-col gap-2">
              <div
                className={`flex h-28 items-center justify-center bg-primary text-primary-foreground ${CLASE_FOTO_COLOR}`}
              >
                Escudo / perfil
              </div>
              <figcaption className="text-xs text-muted-foreground">
                Escudo y perfil: siempre en color
              </figcaption>
            </figure>
          </div>
        </section>
      </div>
    </ProveedorPaleta>
  );
}

function Muestra({ nombre, clase }: { nombre: string; clase: string }) {
  return (
    <div className={`flex h-16 items-end rounded-md p-2 text-xs ${clase}`}>
      {nombre}
    </div>
  );
}
