"use client";

import { Suspense, useMemo, useState } from "react";
import type { ConteosAsistencia } from "@/dominio/asistencia";
import type { ContenidoEnLista } from "@/dominio/contenidos";
import type { SedeParaEsquema } from "@/dominio/esquema-semanal";
import { derivarPaleta } from "@/dominio/paleta";
import type {
  DivisionParaArmarPlan,
  FilaPlanInput,
  PlanDeLaSesion,
  SesionParaArmarPlan,
} from "@/dominio/plan-del-dia";
import {
  textoFechaSesion,
  type SesionEnLista,
} from "@/dominio/sesion-entrenamiento";
import type { JugadorParaArmarRutina } from "@/dominio/rutina-ratos-libres";
import type {
  DivisionParaArmarRutinaPorPosicion,
  JugadorParaArmarRutinaPorPosicion,
  PosicionParaArmarRutina,
} from "@/dominio/rutina-por-posicion-de-juego";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { Textarea } from "@/ui/nativos/textarea";
import { Badge } from "@/ui/nativos/badge";
import { Casilla } from "@/ui/compartidos/casilla";
import { EscudoClub } from "@/ui/compartidos/escudo-club";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/ui/nativos/sheet";
import { ProveedorPaleta } from "@/ui/fundamentos/proveedor-paleta";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { ProveedorAparienciaClub } from "@/ui/fundamentos/apariencia-club";
import { SelectorTemaSiCorresponde } from "@/ui/fundamentos/selector-tema-club";
import { paletaProducto } from "@/ui/fundamentos/tema";
import { CLASE_FOTO_COLOR } from "@/ui/fundamentos/imagenes";
import { EjemploDeEspaciado } from "@/ui/features/design-system/espaciado";
import { VistaPreviaClub } from "@/ui/features/club/vista-previa-club";
import {
  Etiqueta,
  FotoDecorativa,
  NumeroAcento,
  Titular,
} from "@/ui/compartidos/estetica";
import { EtiquetaSoloSuperAdmin } from "@/ui/compartidos/etiqueta-solo-super-admin";
import { InicioClub } from "@/ui/features/club/inicio-club";
import { BaseContenidos } from "@/ui/features/contenidos/base-contenidos";
import { SesionesDeLaDivision } from "@/ui/features/deportes/sesiones-de-la-division";
import {
  CuerpoPlanCampos,
  filaVacia,
} from "@/ui/features/planes/cuerpo-plan-campos";
import { FormularioPlanDelDia } from "@/ui/features/planes/formulario-plan-del-dia";
import { ListaPlanesDelDia } from "@/ui/features/planes/lista-planes-del-dia";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";
import { ListaTorneos } from "@/ui/features/torneos/lista-torneos";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";
import { ListaClubesSuperAdmin } from "@/ui/features/admin/lista-clubes-super-admin";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { CampoImagen } from "@/ui/compartidos/campo-imagen";
import { CLASE_CAMPO, SeccionDeFormulario } from "@/ui/compartidos/formulario";
import {
  BarraDeLista,
  FiltroDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { ListaSedes } from "@/ui/features/sedes/lista-sedes";
import { AccionesClubPropuesto } from "@/ui/features/admin/acciones-club-propuesto";
import { PartidosTorneo } from "@/ui/features/torneos/partidos-torneo";
import { TablaParticipantesTorneo } from "@/ui/features/torneos/tabla-participantes-torneo";
import { FormularioRivalExterno } from "@/ui/features/torneos/formulario-rival-externo";
import { desempatePorDefecto, puntuacionPorDefecto } from "@/dominio/torneo";
import { CONDICION_VACIA } from "@/dominio/condicion";
import { VistaPlanDelDia } from "@/ui/features/planes/vista-plan-del-dia";
import { FormularioRutina } from "@/ui/features/rutinas/formulario-rutina";
import { FormularioRutinaPorPosicion } from "@/ui/features/rutinas/formulario-rutina-por-posicion";
import { ListaRutinas } from "@/ui/features/rutinas/lista-rutinas";
import { VistaRutina } from "@/ui/features/rutinas/vista-rutina";
import { VistaRutinaPorPosicion } from "@/ui/features/rutinas/vista-rutina-por-posicion";
import { BotonPrincipal, Cabecera, MarcoAcceso } from "@/ui/compartidos/marco";
import { AccionesEnFila, BotoneraDeFormulario, ShellAdmin } from "@/ui/compartidos/shell-admin";
import { ProveedorCuenta } from "@/ui/compartidos/cuenta-sesion";
import { MenuCuenta } from "@/ui/compartidos/menu-cuenta";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import { CatalogoRoles } from "@/ui/features/roles/catalogo-roles";
import { SeccionRoles } from "@/ui/features/personas/seccion-roles";
import type { PersonaEnFicha } from "@/dominio/personas";
import { PersonasMasterDetail } from "@/ui/features/personas/personas-master-detail";
import { PersonasConLesion } from "@/ui/features/personas/personas-con-lesion";
import { AdminsDelClub } from "@/ui/features/admin/admins-del-club";
import { DialogoSalirSinGuardar, useCambios } from "@/ui/compartidos/cambios-sin-guardar";
import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import type { PersonaEnLista } from "@/dominio/lista-personas";
import type { FichaDeLesiones } from "@/dominio/lesiones";
import type { PestanaDeSeccion } from "@/dominio/secciones-del-club";
import { PESTANAS_DEL_TORNEO, pestanasConLink } from "@/dominio/pestanas-de-detalle";
import { DeportesDelClub } from "@/ui/features/deportes/deportes-del-club";
import { DivisionesDelDeporte } from "@/ui/features/deportes/divisiones-del-deporte";
import { CatalogoDeportes } from "@/ui/features/deportes/catalogo-deportes";
import { FormularioDeporte } from "@/ui/features/deportes/formulario-deporte";
import { ListaPosicionesDeJuego } from "@/ui/features/deportes/lista-posiciones-de-juego";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { CatalogoPredio3D } from "./catalogo-predio-3d";
import type { DatosBarraSimulacion } from "@/dominio/simulacion";
import type { Deporte, DeporteDelClub, FormatoDeporte } from "@/dominio/deportes";
import type { Actividad } from "@/dominio/actividades";
import type { Division } from "@/dominio/divisiones";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";

const AVATARES_CATALOGO = [
  {
    caso: "Con escudo",
    nombre: "Club Ejemplo",
    escudo: "/marca/logo-icon.svg",
    colorPrincipal: "#1f4b3a",
    color2: "#c4a035",
  },
  {
    caso: "Dos colores",
    nombre: "Club Ejemplo",
    escudo: null,
    colorPrincipal: "#1f4b3a",
    color2: "#c4a035",
  },
  {
    caso: "Sin secundario",
    nombre: "Once Unidos",
    escudo: null,
    colorPrincipal: "#7a1f2b",
    color2: null,
  },
  {
    caso: "Sin colores",
    nombre: "Club del Valle",
    escudo: null,
    colorPrincipal: null,
    color2: null,
  },
  {
    caso: "Sin nombre",
    nombre: "",
    escudo: null,
    colorPrincipal: "#1d4ed8",
    color2: "#facc15",
  },
];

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

const PESTANAS_CATALOGO: PestanaDeSeccion<string>[] = [
  { clave: "general", etiqueta: "General", href: "/design-system" },
  { clave: "sedes", etiqueta: "Sedes", href: "/design-system" },
  { clave: "accesos", etiqueta: "Accesos", href: "/design-system" },
];

function personaConLesionCatalogo(
  datos: Pick<PersonaEnLista, "id" | "nombre" | "apellido" | "lesion">,
  division: string,
): PersonaEnLista {
  return {
    ...datos,
    vinculos: [
      {
        id: `${datos.id}-jugador`,
        tipo: "jugador",
        etiqueta: `Jugador · ${division}`,
        rol: "Jugador",
        deporteId: "rugby",
        deporte: "Rugby",
        divisionId: division.toLowerCase(),
        division,
      },
    ],
  };
}

const PERSONAS_CON_LESION_CATALOGO: PersonaEnLista[] = [
  personaConLesionCatalogo(
    { id: "demo-diego", nombre: "Diego", apellido: "Ejemplo", lesion: "reposo_total" },
    "M17",
  ),
  personaConLesionCatalogo(
    { id: "demo-marta", nombre: "Marta", apellido: "Prueba", lesion: "diferenciado" },
    "M19",
  ),
];

const PERSONAS_CATALOGO: PersonaEnFicha[] = PERSONAS_CON_LESION_CATALOGO.map(
  (persona, indice) => ({
    ...persona,
    vinculos: [...persona.vinculos],
    documento: `4000000${indice}`,
    nacimiento: "2009-05-01",
    sexo: "M",
    email: null,
    telefono: null,
    fotoUrl: null,
    fotoNoSePudoMostrar: false,
    comoJugador: [],
    comoStaff: [],
    asignaciones: [],
    nombresDeportes: ["Rugby"],
  }),
);

const FICHA_LESIONES_CATALOGO: FichaDeLesiones = {
  puedeGestionar: true,
  lesiones: [
    {
      id: "demo-lesion",
      clubId: "club-ejemplo",
      personaId: "demo-diego",
      fechaInicio: "2026-12-10",
      estado: "reposo_total",
      zonaCuerpo: "rodilla",
      descripcion: "Esguince",
      lateralidad: "derecha",
      origen: "entrenamiento",
      severidad: "moderada",
      fechaEstimadaAlta: "2027-01-15",
      fechaAltaReal: null,
      notas: null,
      evolucion: [],
    },
  ],
};

const COMANDOS_LESIONES_CATALOGO = {
  cargarFicha: async () => ({ ok: true as const, ...FICHA_LESIONES_CATALOGO }),
  cargar: async () => ({ ok: true as const, id: "demo" }),
  evolucionar: async () => ({ ok: true as const }),
};

const CONTENIDOS_CATALOGO: ContenidoEnLista[] = [
  {
    id: "demo-yt",
    link: "https://www.youtube.com/shorts/dRda4rEClw4",
    titulo: "Pase corto",
    descripcion: "Trabajo de manos.",
    plataforma: "youtube",
    tags: ["pase"],
    subidoPorUsuarioId: "u1",
    subidoPorNombre: "Ana Pérez",
  },
  {
    id: "demo-otra",
    link: "https://vimeo.com/123456",
    titulo: "Charla técnica",
    descripcion: null,
    plataforma: "otra",
    tags: ["charla"],
    subidoPorUsuarioId: "u2",
    subidoPorNombre: "Leo Díaz",
  },
];

function fechaLocalHoy(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

const DIVISIONES_PLAN_CATALOGO: DivisionParaArmarPlan[] = [
  { id: "m17", nombre: "M17", deporteNombre: "Rugby" },
  { id: "m19", nombre: "M19", deporteNombre: "Rugby" },
];

function sesionesPlanCatalogo(fecha: string): SesionParaArmarPlan[] {
  return [
    {
      id: "ses-m17",
      divisionId: "m17",
      fecha,
      horaInicio: "19:00",
      horaFin: "20:30",
    },
    {
      id: "ses-m19",
      divisionId: "m19",
      fecha,
      horaInicio: "19:00",
      horaFin: "20:30",
    },
  ];
}

const JUGADORES_RUTINA_CATALOGO: JugadorParaArmarRutina[] = [
  {
    personaId: "p1",
    divisionAnioId: "da-m17",
    nombre: "Ana Pérez",
    divisionNombre: "M17",
  },
  {
    personaId: "p2",
    divisionAnioId: "da-m19",
    nombre: "Leo Díaz",
    divisionNombre: "M19",
  },
];

const DIVISIONES_POSICION_CATALOGO: DivisionParaArmarRutinaPorPosicion[] = [
  {
    divisionAnioId: "da-m17",
    nombre: "M17",
    deporteId: "rugby",
    deporteNombre: "Rugby",
  },
  {
    divisionAnioId: "da-m19",
    nombre: "M19",
    deporteId: "rugby",
    deporteNombre: "Rugby",
  },
];

const POSICIONES_CATALOGO: PosicionParaArmarRutina[] = [
  { id: "wing", nombre: "Wing", deporteId: "rugby" },
  { id: "centro", nombre: "Centro", deporteId: "rugby" },
];

const JUGADORES_POSICION_CATALOGO: JugadorParaArmarRutinaPorPosicion[] = [
  {
    personaId: "p1",
    divisionAnioId: "da-m17",
    nombre: "Ana Pérez",
    divisionNombre: "M17",
    posicionesIds: ["wing"],
  },
  {
    personaId: "p2",
    divisionAnioId: "da-m19",
    nombre: "Leo Díaz",
    divisionNombre: "M19",
    posicionesIds: ["centro"],
  },
];

async function guardarCatalogo() {
  return { ok: false as const, error: "El catálogo no guarda datos." };
}

async function okCatalogo() {
  return { ok: true as const };
}

async function okCatalogoConId() {
  return { ok: true as const, id: "demo" };
}

function sesionCatalogo(parcial: Pick<SesionEnLista, "id" | "fecha" | "lugarTexto">): SesionEnLista {
  return {
    fechaTexto: textoFechaSesion(parcial.fecha),
    horaInicio: "19:00",
    horaFin: "20:30",
    origen: "esquema",
    suspendida: false,
    motivoSuspension: null,
    modificada: false,
    aviso: null,
    instalacionId: "cancha-1",
    nota: null,
    lugarExterno: null,
    lugarExternoMapsUrl: null,
    sedeId: "sede-1",
    ...parcial,
  };
}

const SESIONES_CATALOGO: SesionEnLista[] = [
  sesionCatalogo({
    id: "ses-con-plan",
    fecha: "2026-12-08",
    lugarTexto: "Cancha 1",
  }),
  sesionCatalogo({
    id: "ses-sin-plan",
    fecha: "2026-12-15",
    lugarTexto: "Cancha 2",
  }),
];

const CONTEOS_SESIONES_CATALOGO: Record<string, ConteosAsistencia> = {
  "ses-con-plan": {
    presentes: 12,
    normales: 10,
    diferenciados: 2,
    noEntreno: 0,
    ausentes: 1,
    justificados: 1,
    sinJustificar: 0,
    sinCargar: 0,
  },
};

const PLANES_POR_SESION_CATALOGO: Record<string, PlanDeLaSesion> = {
  "ses-con-plan": { id: "plan-demo", fecha: "2026-12-08" },
};

const DATOS_BARRA_CATALOGO: DatosBarraSimulacion = {
  clubId: "club-ejemplo",
  slug: "club-ejemplo",
  nombreClub: "Club Ejemplo",
  estado: null,
  personas: [],
  roles: [],
  divisionesAnio: [],
};

const ACCIONES_BARRA_CATALOGO = {
  simularPersona: async () => ({ ok: true as const }),
  simularRoles: async () => ({ ok: true as const }),
  salir: async () => ({ ok: true as const }),
};

const DEPORTE_RUGBY_CATALOGO: Deporte = {
  id: "rugby",
  nombre: "Rugby",
  icono: "rugby",
  descripcion: "Rugby del club, de infantiles a plantel superior.",
  tipoCancha: "Cancha de rugby",
  borradoEn: null,
};

const DEPORTE_HOCKEY_CATALOGO: Deporte = {
  id: "hockey",
  nombre: "Hockey",
  icono: "hockey",
  descripcion: "",
  tipoCancha: "Cancha de hockey",
  borradoEn: null,
};

const DEPORTES_DEL_CLUB_CATALOGO: DeporteDelClub[] = [
  { ...DEPORTE_RUGBY_CATALOGO, enClub: true, archivado: false },
  { ...DEPORTE_HOCKEY_CATALOGO, enClub: true, archivado: false },
];

const FORMATOS_RUGBY_CATALOGO: FormatoDeporte[] = [
  {
    id: "fmt-15",
    deporteId: "rugby",
    nombre: "Rugby 15",
    tipoCancha: null,
    orden: 1,
  },
  {
    id: "fmt-7",
    deporteId: "rugby",
    nombre: "Rugby 7",
    tipoCancha: "Cancha de rugby 7",
    orden: 2,
  },
];

const POSICIONES_RUGBY_CATALOGO: PosicionDeJuego[] = [
  { id: "pilar", nombre: "Pilar", orden: 1, ofrecida: true },
  { id: "hooker", nombre: "Hooker", orden: 2, ofrecida: true },
];

const ACTIVIDADES_RUGBY_CATALOGO: Actividad[] = [
  {
    id: "act-infantil",
    clubId: "club-ejemplo",
    deporteId: "rugby",
    nombre: "Rugby infantil",
    condicion: { conector: "Y", items: [{ campo: "edad", hasta: 12 }] },
    formatoId: "fmt-15",
  },
];

const DIVISIONES_RUGBY_CATALOGO: Division[] = [
  {
    id: "div-charitos",
    clubId: "club-ejemplo",
    deporteId: "rugby",
    actividadId: "act-infantil",
    nombre: "Los Charitos",
    orden: 1,
    condicion: CONDICION_VACIA,
  },
  {
    id: "div-m8",
    clubId: "club-ejemplo",
    deporteId: "rugby",
    actividadId: "act-infantil",
    nombre: "M8",
    orden: 2,
    condicion: CONDICION_VACIA,
  },
];

const SEDES_SESIONES_CATALOGO: SedeParaEsquema[] = [
  {
    id: "sede-1",
    nombre: "Sede Ejemplo",
    instalaciones: [
      { id: "cancha-1", nombre: "Cancha 1" },
      { id: "cancha-2", nombre: "Cancha 2" },
    ],
  },
];

export function CatalogoDesignSystem() {
  const [clave, setClave] = useState<ClavePaleta>("producto");
  const paleta = useMemo(() => PALETAS[clave].paleta, [clave]);
  const [objetivosDemo, setObjetivosDemo] = useState(["Salir jugando"]);
  const [filasDemo, setFilasDemo] = useState<FilaPlanInput[]>([filaVacia()]);
  const fechaHoy = useMemo(() => fechaLocalHoy(), []);

  return (
    <ProveedorPaleta paleta={paleta} className="min-h-svh bg-background px-6 py-10">
      <div className="flex w-full flex-col gap-6">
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
              <Select
                className="w-auto"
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
              </Select>
            </label>
          </div>
        </header>

        <section className="flex flex-col gap-4">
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

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Radios</h2>
          <p className="text-sm text-muted-foreground">
            Superficies rectangulares: 4px. Círculo solo en avatares de personas y puntos.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-40 items-end rounded-md border border-border bg-card p-2 text-xs">
              Tarjeta 4px
            </div>
            <Button>Botón 4px</Button>
            <div className="size-12 rounded-full bg-muted" aria-hidden />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Avatar de club</h2>
          <p className="text-sm text-muted-foreground">
            Cuadrado de 4px, nunca circular. Sin escudo, las iniciales sobre el color principal
            con una franja inferior del secundario.
          </p>
          <ul className="flex flex-wrap items-end gap-4">
            {AVATARES_CATALOGO.map(({ caso, ...club }) => (
              <li key={caso} className="flex flex-col items-center gap-1.5 text-xs">
                <EscudoClub club={club} tamano="lg" />
                {caso}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-3">
            {(["xs", "sm", "md", "lg", "xl"] as const).map((tamano) => (
              <EscudoClub key={tamano} club={AVATARES_CATALOGO[1]} tamano={tamano} />
            ))}
          </div>
        </section>

        <EjemploDeEspaciado />

        <EjemploDeListadosYFormularios />

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Deportes y actividades</h2>
          <p className="text-sm text-muted-foreground">
            El deporte del catálogo no tiene condición: muestra el tipo de cancha.
            La actividad agrupa divisiones, con condición y formato opcional.
          </p>
          <CatalogoDeportes
            deportes={[DEPORTE_RUGBY_CATALOGO, DEPORTE_HOCKEY_CATALOGO]}
            clubesPorDeporte={{ rugby: 1, hockey: 1 }}
            jugadoresPorDeporte={{ rugby: 18, hockey: 12 }}
            rutaDeportes="#deportes"
          />
          <p className="text-sm text-muted-foreground">
            El alta y el detalle de un deporte: datos básicos con la barra de abajo. El
            ícono es un campo con el elegido, que despliega el set completo. En el detalle,
            las posiciones de juego van en su pestaña y se guardan en el momento.
          </p>
          <FormularioDeporte guardar={okCatalogoConId} cancelarHref="/design-system" />
          <FormularioDeporte
            inicial={DEPORTE_RUGBY_CATALOGO}
            guardar={okCatalogo}
            cancelarHref="/design-system"
          />
          <DeportesDelClub
            nombreClub="Club Atlético Ejemplo"
            slugClub="club-atletico-ejemplo"
            deportes={DEPORTES_DEL_CLUB_CATALOGO}
            jugadoresPorDeporte={{ rugby: 18, hockey: 12 }}
            divisionesPorDeporte={{ rugby: 2, hockey: 1 }}
            actividadesPorDeporte={{ rugby: 1, hockey: 1 }}
            vinculosJugador={[]}
            puedeHabilitar
            sumar={okCatalogo}
            quitar={okCatalogo}
          />
          <DivisionesDelDeporte
            nombreDeporte="Rugby"
            icono="rugby"
            actividades={ACTIVIDADES_RUGBY_CATALOGO}
            divisiones={DIVISIONES_RUGBY_CATALOGO}
            formatos={FORMATOS_RUGBY_CATALOGO}
            baseRuta="/design-system"
            crearActividad={okCatalogoConId}
            editarActividad={okCatalogo}
            borrarActividad={okCatalogo}
            crear={okCatalogoConId}
            editar={okCatalogo}
            borrar={okCatalogo}
            reordenar={okCatalogo}
          />
          <FormularioNuevoClubReal
            modo="editar"
            crear={async () => ({ ok: true, slug: "club-atletico-ejemplo" })}
            despuesDeGuardar="/design-system"
            inicial={{
              nombre: "Club Atlético Ejemplo",
              slug: "club-atletico-ejemplo",
              escudo: null,
              colorPrincipal: "#1D4ED8",
              color2: null,
              colorPrincipalOscuro: null,
              color2Oscuro: null,
              modoColor: "libre",
              dominioBase: null,
            }}
            contacto={{
              telefono: "",
              email: "contacto@clubejemplo.com.ar",
              direccion: "",
              web: "",
              redes: [
                { id: "red-1", red: "instagram", etiqueta: null, valor: "@clubejemplo" },
              ],
            }}
          />
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Posiciones de juego</h2>
          <p className="text-sm text-muted-foreground">
            Lista con orden propio: se arrastra del asa o se mueve con las flechas. El menú de cada
            fila renombra y elimina. El alta y el cambio de nombre van en un diálogo.
          </p>
          <ListaPosicionesDeJuego
            deporteId="rugby"
            nombreDeporte="Rugby"
            posiciones={POSICIONES_RUGBY_CATALOGO}
            crear={okCatalogo}
            renombrar={okCatalogo}
            reordenar={okCatalogo}
            borrar={okCatalogo}
          />
          <p className="text-sm text-muted-foreground">
            En el plantel, la lista de la Persona se ve en chips y se edita en el lugar.
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs">
              Wing
            </span>
            <span className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs">
              Fullback
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Ancho</h2>
          <p className="text-sm text-muted-foreground">
            El contenido del panel usa todo el ancho. Un párrafo de ayuda puede
            acotar su propio texto.
          </p>
          <div className="rounded-md border border-border bg-card p-4 text-sm">
            Lista, ficha y formulario a ancho completo.
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Tipografía</h2>
          <Etiqueta>Gestión deportiva</Etiqueta>
          <Titular className="text-5xl">Oswald titular</Titular>
          <p className="text-base">
            Barlow en texto, formularios y tablas. Club Atlético Ejemplo.
          </p>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-display text-2xl uppercase">Componentes</h2>
          <div className="flex flex-wrap gap-2">
            <Button>Principal</Button>
            <Button variant="outline">Secundario</Button>
            <Button variant="ghost">Fantasma</Button>
            <Badge>Badge</Badge>
            <Badge variant="warning">No afiliado</Badge>
          </div>
          <div className="max-w-xs">
            <BotonPrincipal type="button" className="tracking-wide uppercase">
              Ingresar
            </BotonPrincipal>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="catalogo-input">Campo</Label>
                <Input id="catalogo-input" placeholder="Club Atlético Ejemplo" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="catalogo-select">Lista</Label>
                <Select id="catalogo-select" defaultValue="pase">
                  <option value="pase">Pase</option>
                  <option value="tacle">Tacle</option>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="catalogo-area">Texto largo</Label>
                <Textarea id="catalogo-area" placeholder="Actividad del bloque" />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Casilla defaultChecked />
                Casilla
              </label>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Tarjeta</CardTitle>
                <CardDescription>Superficie con borde fino.</CardDescription>
              </CardHeader>
              <CardContent>Contenido de ejemplo.</CardContent>
            </Card>
          </div>
          <p className="text-sm text-muted-foreground">
            Todo lo que se abre por encima (diálogo, hoja lateral, menú del celular) lleva el
            mismo fondo: un velo suave con desenfoque.
          </p>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-fit">Abrir diálogo</Button>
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
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="w-fit">Abrir hoja lateral</Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Hoja lateral</SheetTitle>
                <SheetDescription>La misma pieza del menú en el celular.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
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
            colorPrincipal={paleta.marca}
            color2={paleta.secundarioExplicito ? paleta.secundario : null}
            paleta={paleta}
            paletaOscuro={paleta}
            dominioBase="clubejemplo.com.ar"
          />
          <InicioClub
            slug="club-atletico-ejemplo"
            descripcion="El inicio del club, con un resumen y las próximas sesiones."
            veTodasLasPersonas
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
          <BaseContenidos
            contenidos={CONTENIDOS_CATALOGO}
            puedeGestionar
            cargar={async () => ({ ok: true, id: "demo" })}
          />
          <PestanasDeSeccion etiqueta="Club" pestanas={PESTANAS_CATALOGO} activa="accesos" />
          <p className="text-sm text-muted-foreground">
            Las mismas pestañas en el detalle de un club, un deporte o un torneo, con la pestaña en{" "}
            <code>?pestana=</code>.
          </p>
          <PestanasDeSeccion
            etiqueta="Torneo del Interior"
            pestanas={pestanasConLink(PESTANAS_DEL_TORNEO, "/design-system")}
            activa="puntuacion"
          />
          <div id="personas-con-lesion">
            <Suspense>
              <PersonasConLesion
                personas={PERSONAS_CON_LESION_CATALOGO}
                anioEnCurso={2026}
                lesiones={COMANDOS_LESIONES_CATALOGO}
              />
            </Suspense>
          </div>
          <Suspense>
            <PersonasMasterDetail
              personas={PERSONAS_CATALOGO}
              clubSlug="club-ejemplo"
              roles={[]}
              divisionesAnio={[]}
              anioEnCurso={2026}
              cargar={async () => ({ ok: true })}
              editar={async () => ({ ok: true })}
              borrar={async () => ({ ok: true })}
              asignarRol={async () => ({ ok: true, id: "demo" })}
              revocarAsignacion={async () => ({ ok: true })}
              habilitarAcceso={async () => ({ ok: true })}
              revocarAcceso={async () => ({ ok: true })}
              lesiones={COMANDOS_LESIONES_CATALOGO}
            />
          </Suspense>
          <Suspense>
            <AdminsDelClub
              nombreClub="Club Atlético Ejemplo"
              admins={[{ usuarioId: "u1", nombre: "Ana Pérez", email: "ana@ejemplo.com" }]}
              invitaciones={[{ id: "i1", email: "leo@ejemplo.com" }]}
              usuarioId="u2"
              esSuperAdmin={false}
              invitar={async () => ({ ok: true, aceptadaDeInmediato: false, linkEnviado: true })}
              quitar={async () => ({ ok: true })}
              cancelar={async () => ({ ok: true })}
              reenviar={async () => ({ ok: true })}
            />
          </Suspense>
          <CatalogoRoles
            roles={[
              {
                id: "rol-admin",
                nombre: "Admin de Club",
                descripcion: "Gestión completa del club.",
                alcance: "club",
                permisos: ["club.ver", "club.editar"],
                fijo: false,
                clave: "admin_club",
                clubId: "club-ejemplo",
              },
              {
                id: "rol-coord",
                nombre: "Coordinador de rugby",
                descripcion: "Todo el rugby del club.",
                alcance: "deporte_club",
                permisos: ["deportes.ver", "torneos.gestionar"],
                fijo: false,
                clave: null,
                clubId: "club-ejemplo",
              },
            ]}
            asignacionesPorRol={{}}
            crear={async () => ({ ok: true, id: "rol-nuevo" })}
            editar={async () => ({ ok: true })}
            eliminar={async () => ({ ok: true })}
          />
          <SeccionRoles
            emailPersona="ana@ejemplo.com"
            usuarioId={null}
            asignaciones={[
              {
                id: "as-club",
                rolId: "rol-admin",
                divisionAnioId: null,
                deporteId: null,
                actividadId: null,
                alta: "2026-03-01",
                baja: null,
                nombreRol: "Admin de Club",
                alcance: "club",
                etiquetaDivisionAnio: null,
              },
              {
                id: "as-rugby",
                rolId: "rol-coord",
                divisionAnioId: null,
                deporteId: "rugby",
                actividadId: null,
                alta: "2026-03-01",
                baja: null,
                nombreRol: "Coordinador de rugby",
                alcance: "deporte_club",
                etiquetaDivisionAnio: "Rugby",
              },
            ]}
            roles={[
              {
                id: "rol-admin",
                nombre: "Admin de Club",
                descripcion: "Gestión completa del club.",
                alcance: "club",
                permisos: ["club.ver"],
                fijo: false,
                clave: "admin_club",
                clubId: "club-ejemplo",
              },
              {
                id: "rol-coord",
                nombre: "Coordinador de rugby",
                descripcion: "Todo el rugby del club.",
                alcance: "deporte_club",
                permisos: ["deportes.ver"],
                fijo: false,
                clave: null,
                clubId: "club-ejemplo",
              },
              {
                id: "rol-coord-juvenil",
                nombre: "Coordinador de juveniles",
                descripcion: "Una actividad del club.",
                alcance: "actividad",
                permisos: ["deportes.ver"],
                fijo: false,
                clave: null,
                clubId: "club-ejemplo",
              },
              {
                id: "rol-entrenador",
                nombre: "Entrenador",
                descripcion: "Una división-año.",
                alcance: "division_anio",
                permisos: ["entrenamientos.tomar_asistencia"],
                fijo: false,
                clave: "entrenador",
                clubId: "club-ejemplo",
              },
            ]}
            divisionesAnio={[
              {
                id: "da-m18",
                etiqueta: "Rugby · M18 · 2026",
                anio: 2026,
                deporteId: "rugby",
                actividadId: "act-juvenil",
              },
            ]}
            deportesClub={[{ id: "rugby", etiqueta: "Rugby" }]}
            actividades={[
              { id: "act-juvenil", deporteId: "rugby", etiqueta: "Rugby · Juveniles" },
            ]}
            anioEnCurso={2026}
            asignar={async () => ({ ok: true, id: "as-nueva" })}
            revocar={async () => ({ ok: true })}
            habilitar={async () => ({ ok: true })}
            revocarAcceso={async () => ({ ok: true })}
          />
          <ListaTorneos
            torneos={[
              {
                id: "torneo-demo",
                nombre: "Torneo del Interior",
                anio: 2026,
                deporteNombre: "Rugby",
                logoUrl: null,
              },
            ]}
            hrefNuevo="/design-system"
            hrefTorneo="/design-system"
            puedeGestionar
          />
          <PanelRivalesExternos
            rivales={[
              {
                id: "rival-demo",
                nombre: "Once Unidos",
                logoUrl: null,
                colorPrincipal: "#1d4ed8",
                color2: "#ffffff",
                estado: "aprobado",
                creadoPorClubId: null,
              },
            ]}
            elegido={{
              id: "rival-demo",
              nombre: "Once Unidos",
              logoUrl: null,
              logoRuta: null,
              colorPrincipal: "#1d4ed8",
              color2: "#ffffff",
              telefono: "",
              email: "",
              direccion: "",
              web: "",
              ubicacion: "",
              estado: "aprobado",
              deporteIds: ["rugby"],
              redes: [],
              sedes: [
                {
                  nombre: "Predio",
                  direccion: "Ruta 226",
                  mapsUrl: "",
                },
              ],
              creadoPorClubId: null,
            }}
            hrefLista="/design-system"
            hrefRival={() => "/design-system"}
            hrefNuevo="/design-system"
            puedeEditar
            guardar={async () => ({ ok: true })}
          />
          <ListaClubesSuperAdmin
            afiliados={[
              {
                id: "club-demo",
                slug: "club-ejemplo",
                nombre: "Club Atlético Ejemplo",
                escudo: null,
                colorPrincipal: "#1f4b3a",
                color2: "#c4a035",
                textoAdmins: "1 Admin",
              },
              {
                id: "club-demo-2",
                slug: "sportivo-ejemplo",
                nombre: "Sportivo Ejemplo",
                escudo: null,
                colorPrincipal: "#7c2d12",
                color2: null,
                textoAdmins: "Sin Admins",
              },
            ]}
            eliminados={[
              {
                id: "club-eliminado-demo",
                slug: "union-ejemplo",
                nombre: "Unión Ejemplo",
                escudo: null,
                colorPrincipal: null,
                color2: null,
                textoAdmins: "Sin Admins",
              },
            ]}
            noAfiliados={[
              {
                id: "rival-aprobado",
                nombre: "Club del Valle",
                logoUrl: null,
                colorPrincipal: "#166534",
                color2: "#ffffff",
                estado: "aprobado",
                creadoPorClubId: null,
              },
              {
                id: "rival-demo",
                nombre: "Once Unidos",
                logoUrl: null,
                colorPrincipal: "#1d4ed8",
                color2: "#ffffff",
                estado: "propuesto",
                creadoPorClubId: "club-demo",
              },
            ]}
            restaurar={async () => ({ ok: true })}
          />
          <AccionesClubPropuesto
            club={{
              id: "rival-demo",
              nombre: "Once Unidos",
              logoUrl: null,
              logoRuta: null,
              colorPrincipal: "#1d4ed8",
              color2: "#ffffff",
              telefono: "",
              email: "",
              direccion: "",
              web: "",
              ubicacion: "",
              estado: "propuesto",
              deporteIds: ["rugby"],
              redes: [],
              sedes: [],
              creadoPorClubId: "club-demo",
            }}
            existentes={[]}
            aprobar={async () => ({ ok: true })}
            descartar={async () => ({ ok: true })}
            fusionar={async () => ({ ok: true })}
          />
          <FormularioTorneo
            deportes={[
              { id: "rugby", nombre: "Rugby" },
              { id: "futbol", nombre: "Fútbol" },
            ]}
            anioEnCurso={2026}
            inicial={{
              nombre: "Torneo del Interior",
              deporteId: "rugby",
              anio: 2026,
              condicion: CONDICION_VACIA,
              puntuacion: puntuacionPorDefecto("Rugby"),
              desempate: desempatePorDefecto("Rugby"),
              logoUrl: null,
            }}
            soloLectura={false}
            deporteYAnioFijos={false}
            puedeBorrar={false}
            volverHref="/design-system"
            guardar={guardarCatalogo}
          />
          <TablaParticipantesTorneo
            esCreador
            clubId="club-demo"
            puedeGestionar
            soloLectura={false}
            invitaciones={[
              {
                id: "inv-demo",
                clubId: "club-demo",
                clubNombre: "Club Atlético Ejemplo",
                nombreVisible: "Los Cardos A",
                estado: "aceptada",
                divisionAnioId: "da-demo",
                divisionNombre: "M17",
              },
              {
                id: "inv-pendiente",
                clubId: "club-otro",
                clubNombre: "Pueyrredón",
                nombreVisible: "Pueyrredón",
                estado: "pendiente",
                divisionAnioId: null,
                divisionNombre: null,
              },
            ]}
            rivales={[
              {
                id: "rival-torneo",
                rivalId: "rival-demo",
                nombre: "Once Unidos",
                estado: "propuesto",
                creadoPorClubId: "club-demo",
              },
            ]}
            clubes={[
              { id: "club-demo", nombre: "Club Atlético Ejemplo" },
              { id: "club-otro", nombre: "Pueyrredón" },
            ]}
            divisionesPorClub={{
              "club-demo": [{ id: "da-demo", nombre: "M17" }],
              "club-otro": [{ id: "da-otro", nombre: "M17" }],
            }}
            rivalesDisponibles={[]}
            planteles={{
              "inv-demo": [
                {
                  personaId: "p1",
                  nombre: "Juan",
                  apellido: "Ruiz",
                  cumple: true,
                },
                {
                  personaId: "p2",
                  nombre: "Leo",
                  apellido: "Díaz",
                  cumple: false,
                },
              ],
            }}
            idsConPartido={["inv-demo"]}
            invitar={async () => ({ ok: true })}
            retirar={async () => ({ ok: true })}
            aceptar={async () => ({ ok: true })}
            rechazar={async () => ({ ok: true })}
            renombrar={async () => ({ ok: true })}
            sacarEquipo={async () => ({ ok: true })}
            sumarRival={async () => ({ ok: true })}
            sacarRival={async () => ({ ok: true })}
            crearClubNoAfiliado={async () => ({ ok: true })}
            rutaClubNoAfiliado="/design-system"
          />
          <FormularioRivalExterno
            inicial={{
              id: "rival-demo",
              nombre: "Once Unidos",
              logoUrl: "/marca/logo-icon.svg",
              logoRuta: null,
              colorPrincipal: "#1d4ed8",
              color2: "#facc15",
              estado: "aprobado",
              creadoPorClubId: null,
              telefono: "",
              email: "",
              direccion: "",
              web: "",
              ubicacion: "",
              redes: [],
              sedes: [],
              deporteIds: ["rugby"],
            }}
            puedeEditar
            volverHref="/design-system"
            guardar={async () => ({ ok: true })}
            deportes={[DEPORTE_RUGBY_CATALOGO, DEPORTE_HOCKEY_CATALOGO]}
          />
          <PartidosTorneo
            esCreador
            clubId="club-demo"
            puedeGestionar
            soloLectura={false}
            rugby
            participantes={[
              { id: "inv-demo", nombre: "Los Cardos A", clubId: "club-demo" },
              { id: "inv-otro", nombre: "Pueyrredón", clubId: "club-otro" },
              { id: "rival-torneo", nombre: "Once Unidos", clubId: null },
            ]}
            lugares={[
              {
                tipo: "sede_club",
                id: "sede-demo",
                nombre: "Sede Los Cardos",
                detalle: "Club Atlético Ejemplo",
              },
            ]}
            partidos={[
              {
                id: "partido-demo",
                fecha: "2026-09-12",
                hora: "15:00",
                localId: "inv-demo",
                visitanteId: "inv-otro",
                lugar: {
                  tipo: "sede_club",
                  sedeId: "sede-demo",
                  rivalSedeId: null,
                  texto: "Sede Los Cardos",
                },
                resultado: {
                  puntosLocal: 27,
                  puntosVisitante: 20,
                  triesLocal: 4,
                  triesVisitante: 2,
                },
                noPresentado: null,
                propuestas: [],
              },
            ]}
            tabla={[
              {
                id: "inv-demo",
                nombre: "Los Cardos A",
                pj: 1,
                pg: 1,
                pe: 0,
                pp: 0,
                tf: 27,
                tc: 20,
                tries: 4,
                bonus: 1,
                pts: 5,
              },
              {
                id: "inv-otro",
                nombre: "Pueyrredón",
                pj: 1,
                pg: 0,
                pe: 0,
                pp: 1,
                tf: 20,
                tc: 27,
                tries: 2,
                bonus: 1,
                pts: 1,
              },
            ]}
            cargar={async () => ({ ok: true })}
            editar={async () => ({ ok: true })}
            borrar={async () => ({ ok: true })}
            enviar={async () => ({ ok: true })}
            confirmar={async () => ({ ok: true })}
            borrarResultado={async () => ({ ok: true })}
            descartar={async () => ({ ok: true })}
            marcarNoPresentacion={async () => ({ ok: true })}
            jugadores={{
              equipos: [
                {
                  invitacionId: "inv-demo",
                  nombre: "Los Cardos A",
                  divisionAnioId: "da-m19",
                  divisionNombre: "M19",
                },
              ],
              jugadoresPorEquipo: {
                "inv-demo": [
                  {
                    personaId: "p1",
                    nombre: "Juan",
                    apellido: "Ruiz",
                    nacimiento: "2008-03-01",
                    sexo: "M",
                    divisionAnioIds: ["da-m19"],
                    divisionNombres: ["M19"],
                    enConflicto: false,
                  },
                  {
                    personaId: "p2",
                    nombre: "Leo",
                    apellido: "Díaz",
                    nacimiento: "2008-04-01",
                    sexo: "M",
                    divisionAnioIds: ["da-m19"],
                    divisionNombres: ["M19"],
                    enConflicto: true,
                  },
                  {
                    personaId: "p3",
                    nombre: "Nico",
                    apellido: "Sosa",
                    nacimiento: "2007-02-01",
                    sexo: "M",
                    divisionAnioIds: ["da-m17"],
                    divisionNombres: ["M17"],
                    enConflicto: false,
                  },
                ],
              },
              elegidos: { "partido-demo:inv-demo": ["p1"] },
            }}
            divisionesDondeElige={["da-m19"]}
            condicion={CONDICION_VACIA}
            anio={2026}
            elegirJugador={async () => ({ ok: true })}
            sacarJugador={async () => ({ ok: true })}
          />
          <ListaPlanesDelDia
            slug="club-atletico-ejemplo"
            puedeGestionar
            planes={[
              {
                id: "plan-demo",
                fecha: "2026-12-21",
                divisiones: [
                  { divisionAnioId: "da-m17", nombre: "M17" },
                  { divisionAnioId: "da-m19", nombre: "M19" },
                ],
                objetivos: ["Salir jugando", "Defender el breakdown"],
              },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            Sesiones de la división: una con plan del día y otra sin plan.
          </p>
          <SesionesDeLaDivision
            anio={2026}
            hoy="2026-12-01"
            divisionAnioId="da-m17"
            soloLectura={false}
            sesiones={SESIONES_CATALOGO}
            conteos={CONTEOS_SESIONES_CATALOGO}
            rutaAsistencia="/c/club-atletico-ejemplo/sesiones"
            otras={[]}
            sedes={SEDES_SESIONES_CATALOGO}
            reprogramar={guardarCatalogo}
            suspender={guardarCatalogo}
            reactivar={guardarCatalogo}
            agregarExtra={guardarCatalogo}
            planesPorSesion={PLANES_POR_SESION_CATALOGO}
            slugClub="club-atletico-ejemplo"
          />
          <FormularioPlanDelDia
            slug="club-atletico-ejemplo"
            divisiones={DIVISIONES_PLAN_CATALOGO}
            sesiones={sesionesPlanCatalogo(fechaHoy)}
            contenidos={CONTENIDOS_CATALOGO.map((c) => ({
              id: c.id,
              titulo: c.titulo,
            }))}
            guardar={guardarCatalogo}
          />
          <ListaRutinas
            slug="club-atletico-ejemplo"
            puedeGestionar
            rutinasGrupo={[
              {
                id: "rutina-grupo",
                jugadores: [
                  { personaId: "p1", nombre: "Ana Pérez", divisionNombre: "M17" },
                  { personaId: "p2", nombre: "Leo Díaz", divisionNombre: "M19" },
                ],
                objetivos: ["Mejorar el pase"],
              },
            ]}
            rutinasPosicion={[
              {
                id: "rutina-posicion",
                posiciones: ["Wing", "Centro"],
                divisiones: ["M17", "M19"],
                objetivos: ["Mejorar el pase"],
              },
            ]}
          />
          <FormularioRutina
            slug="club-atletico-ejemplo"
            jugadores={JUGADORES_RUTINA_CATALOGO}
            contenidos={CONTENIDOS_CATALOGO.map((c) => ({
              id: c.id,
              titulo: c.titulo,
            }))}
            guardar={guardarCatalogo}
          />
          <FormularioRutinaPorPosicion
            slug="club-atletico-ejemplo"
            divisiones={DIVISIONES_POSICION_CATALOGO}
            posiciones={POSICIONES_CATALOGO}
            jugadores={JUGADORES_POSICION_CATALOGO}
            contenidos={CONTENIDOS_CATALOGO.map((c) => ({
              id: c.id,
              titulo: c.titulo,
            }))}
            guardar={guardarCatalogo}
          />
          <CuerpoPlanCampos
            objetivos={objetivosDemo}
            filas={filasDemo}
            contenidos={CONTENIDOS_CATALOGO.map((c) => ({
              id: c.id,
              titulo: c.titulo,
            }))}
            onObjetivos={setObjetivosDemo}
            onFilas={setFilasDemo}
          />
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumeroAcento valor="18" etiqueta="Plantel" />
            <NumeroAcento valor="4" etiqueta="Lesionados" href="#personas-con-lesion" />
            <NumeroAcento valor="1" etiqueta="Conflicto" />
          </div>
          <p className="text-sm text-muted-foreground">
            En el panel del club, el Admin deja elegir Claro / Oscuro /
            Sistema o fija un modo. Si el modo está fijo, el selector no
            aparece en la configuración de la cuenta.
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

        <CatalogoPredio3D />

        <section className="flex flex-col gap-4">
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
          <div className="h-[40rem] overflow-auto border border-border">
            <ProveedorCuenta
              cuenta={{
                nombre: "Cuenta Ejemplo",
                email: "cuenta@ejemplo.com",
                fotoUrl: null,
              }}
            >
              <ShellAdmin
                titulo="Rugby"
                subtitulo="Super Admin"
                atras={{ href: "/super-admin/deportes", etiqueta: "Volver a deportes" }}
                accion={
                  <Button type="button">Nueva posición</Button>
                }
                paneles={{ esSuperAdmin: true, clubes: [] }}
                activo="deportes"
                llenarMarco
              >
                <p className="text-sm text-muted-foreground">
                  Panel del Super Admin. En escritorio, la acción de la lista va
                  arriba a la derecha y el breadcrumb muestra el camino. En el
                  celular, la acción va en la barra de abajo y arriba queda una
                  fila: menú, volver, título y avatar.
                </p>
              </ShellAdmin>
            </ProveedorCuenta>
          </div>
          <p className="text-sm text-muted-foreground">
            En el panel de un club, la barra del Super Admin flota arriba, de
            unos pocos píxeles, y se abre al pasar el mouse. El avatar de la
            cuenta queda al pie del menú.
          </p>
          <div className="relative h-[48rem] overflow-hidden border border-border">
            <ProveedorCuenta
              cuenta={{
                nombre: "Cuenta Ejemplo",
                email: "cuenta@ejemplo.com",
                fotoUrl: null,
              }}
            >
              <ShellAdmin
                titulo="Inicio"
                subtitulo="Admin de Club"
                barraAcciones={
                  <AccionesEnFila
                    secundaria={<Button variant="outline">Cancelar</Button>}
                    principal={<Button>Guardar</Button>}
                  />
                }
                club={{
                  slug: "club-ejemplo",
                  nombre: "Club Ejemplo",
                  escudo: null,
                  colorPrincipal: "#1f4b3a",
                  color2: "#c4a035",
                }}
                paneles={{
                  esSuperAdmin: true,
                  clubes: [
                    {
                      slug: "club-ejemplo",
                      nombre: "Club Ejemplo",
                      escudo: null,
                      colorPrincipal: "#1f4b3a",
                      color2: "#c4a035",
                    },
                  ],
                }}
                activo="inicio"
                llenarMarco
                barraSuperior={
                  <BarraSimulacion
                    datos={DATOS_BARRA_CATALOGO}
                    acciones={ACCIONES_BARRA_CATALOGO}
                  />
                }
              >
                <p className="text-sm text-muted-foreground">
                  Panel del club, visto por el Super Admin. La barra de abajo
                  usa el mismo alto que el bloque de la cuenta.
                </p>
              </ShellAdmin>
            </ProveedorCuenta>
          </div>
          <BotoneraDeFormulario
            formId="catalogo-formulario"
            cancelarHref="/design-system"
            etiqueta="Guardar"
          />
          <div className="flex flex-wrap items-start gap-6">
            <ProveedorCuenta
              cuenta={{
                nombre: "Cuenta Ejemplo",
                email: "cuenta@ejemplo.com",
                fotoUrl: null,
              }}
            >
              <MenuCuenta hacia="abajo" alinear="izquierda" conNombre />
            </ProveedorCuenta>
            <ProveedorAparienciaClub selectorVisible={false}>
              <ProveedorCuenta
                cuenta={{
                  nombre: "Cuenta Ejemplo",
                  email: "cuenta@ejemplo.com",
                  fotoUrl: null,
                }}
              >
                <MenuCuenta hacia="abajo" alinear="izquierda" conNombre />
              </ProveedorCuenta>
              <p className="mt-2 text-xs text-muted-foreground">
                Modo fijo: el menú no muestra el selector
              </p>
            </ProveedorAparienciaClub>
          </div>
        </section>

        <section className="flex flex-col gap-4">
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

function EjemploDeListadosYFormularios() {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl uppercase">Listados y formularios</h2>
      <p className="text-sm text-muted-foreground">
        Todo listado: buscador primero, filtros después y una grilla de tarjetas. Se toca la
        tarjeta para entrar a editar; eliminar vive en la edición, en rojo y a la izquierda.
      </p>
      <BarraDeLista
        busqueda={busqueda}
        onBuscar={setBusqueda}
        placeholder="Nombre"
        resumen="2 clubes"
      >
        <FiltroDeLista etiqueta="Mostrar" valor={estado} onCambiar={setEstado}>
          <option value="">Todos</option>
          <option value="activos">Activos</option>
        </FiltroDeLista>
      </BarraDeLista>
      <GrillaDeLista>
        <TarjetaDeLista
          href="#listados"
          media={<EscudoClub club={AVATARES_CATALOGO[1]} tamano="lg" />}
          titulo="Tarjeta con avatar"
        >
          <p className="text-xs text-muted-foreground">Toda la tarjeta es el link.</p>
        </TarjetaDeLista>
        <TarjetaDeLista
          onAbrir={() => {}}
          media={
            <IconoDeLista>
              <span aria-hidden>Ab</span>
            </IconoDeLista>
          }
          titulo="Tarjeta con acción aparte"
          accion={<Badge variant="outline">Archivado</Badge>}
        >
          <p className="text-xs text-muted-foreground">Abre un panel de edición.</p>
        </TarjetaDeLista>
      </GrillaDeLista>
      <VacioDeLista>Ningún resultado coincide con la búsqueda.</VacioDeLista>
      <ListaSedes
        sedes={[
          {
            id: "predio",
            nombre: "Predio",
            direccion: "Ruta 226",
            cantidadInstalaciones: 3,
          },
        ]}
        hrefSede="#sedes"
      />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="catalogo-campo">Campo de formulario</Label>
          <Input id="catalogo-campo" className={CLASE_CAMPO} placeholder="Nombre" />
        </div>
        <CampoImagen
          id="catalogo-imagen"
          name="imagenDeEjemplo"
          nombreQuitar="quitarImagenDeEjemplo"
          accept="image/png,image/jpeg"
          actual="/marca/logo-icon.svg"
          ayuda="PNG o JPG."
        />
        <SeccionDeFormulario titulo="Sección de formulario">
          <p className="text-sm text-muted-foreground">Agrupa campos relacionados.</p>
        </SeccionDeFormulario>
        <div>
          <BotonEliminar
            etiqueta="Eliminar club"
            titulo="¿Eliminar Club Atlético Ejemplo?"
            siempreConTexto
            eliminar={async () => ({ ok: true })}
          >
            <p>Esta acción no se puede deshacer.</p>
          </BotonEliminar>
        </div>
        <EjemploCambiosSinGuardar />
      </div>
    </section>
  );
}

/** Usa el aviso real: con el nombre cambiado, tocar un link de la página pregunta. */
function EjemploCambiosSinGuardar() {
  const [nombre, setNombre] = useState("Club Ejemplo");
  const [avisando, setAvisando] = useState(false);
  const { hayCambios, marcarGuardado } = useCambios(nombre);
  return (
    <SeccionDeFormulario titulo="Cambios sin guardar">
      <p className="text-sm text-muted-foreground">
        Guardar cambios se habilita si hay algo distinto de lo guardado, y salir con cambios
        pregunta antes.
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="catalogo-cambios">Nombre</Label>
        <Input
          id="catalogo-cambios"
          className={CLASE_CAMPO}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!hayCambios} onClick={() => marcarGuardado()}>
          Guardar cambios
        </Button>
        <Button type="button" variant="outline" onClick={() => setAvisando(true)}>
          Ver el aviso
        </Button>
      </div>
      <DialogoSalirSinGuardar
        abierto={avisando}
        onSeguirEditando={() => setAvisando(false)}
        onSalir={() => setAvisando(false)}
      />
    </SeccionDeFormulario>
  );
}

function Muestra({ nombre, clase }: { nombre: string; clase: string }) {
  return (
    <div className={`flex h-16 items-end rounded-md p-2 text-xs ${clase}`}>
      {nombre}
    </div>
  );
}
