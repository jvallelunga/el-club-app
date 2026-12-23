"use client";

import { useState } from "react";
import { acentoVisible, textoConContrasteAA } from "@/dominio/paleta";
import type {
  ModoAparienciaMock,
  ModoClubMock,
  PaletaMock,
} from "@/dominio/mocks-redeseno";
import { selectorTemaVisible } from "@/dominio/mocks-redeseno";
import { PERSONAS, SESIONES } from "./datos-ejemplo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/ui/nativos/dialog";
import { variablesCssAcento } from "@/ui/fundamentos/tema";
import {
  COLORES_PALETA_MOCK,
  paletaDesdeColores,
  paletaDelMock,
} from "./paletas";
import {
  BotonAcento,
  BotonLinea,
  EscudoEjemplo,
  Etiqueta,
  FotoColor,
  FotoDecorativa,
  SelectorTemaMock,
  ShellClubMock,
  Titular,
} from "./piezas";

type PropsPantalla = {
  paleta: PaletaMock;
  modoClub: ModoClubMock;
  modo: ModoAparienciaMock;
  mobile?: boolean;
  fondo: string;
};

function NumeroAcento({
  valor,
  etiqueta,
  paleta,
  modo,
  fondo,
}: {
  valor: string;
  etiqueta: string;
  paleta: PaletaMock;
  modo: ModoAparienciaMock;
  fondo: string;
}) {
  const color = acentoVisible(paletaDelMock(paleta, modo).marca, fondo);
  return (
    <div className="border border-border bg-card p-4">
      <p className="font-display text-5xl leading-none" style={{ color }}>
        {valor}
      </p>
      <p className="mt-2 text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
        {etiqueta}
      </p>
    </div>
  );
}

export function PantallaPortada({
  mobile,
  modo,
}: {
  mobile?: boolean;
  modo: ModoAparienciaMock;
}) {
  return (
    <div className="relative min-h-[640px] overflow-hidden bg-background text-foreground">
      <FotoDecorativa
        src="/mocks/redeseno/foto-cancha.svg"
        alt="Cancha de entrenamiento"
        className="absolute inset-0 size-full opacity-55"
      />
      <div
        className={
          mobile
            ? "relative flex min-h-[640px] flex-col justify-between px-6 py-6"
            : "relative flex min-h-[640px] flex-col justify-between px-6 py-6 md:px-10"
        }
      >
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FotoColor src="/marca/logo-icon.svg" alt="El Club App" className="size-10" />
            {mobile ? null : (
              <span className="text-sm font-medium tracking-wide">El Club App</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {mobile ? null : <SelectorTemaMock visible modo={modo} />}
            <BotonLinea className="h-9 px-3 text-xs">Ingresar</BotonLinea>
          </div>
        </header>
        {mobile ? (
          <div className="mt-3">
            <SelectorTemaMock visible modo={modo} />
          </div>
        ) : null}
        <div className={mobile ? "pb-8" : "max-w-3xl pb-16"}>
          <Etiqueta>Gestión deportiva</Etiqueta>
          <Titular
            compacto={mobile}
            className={mobile ? "mt-3 text-6xl" : "mt-4 text-7xl md:text-8xl"}
          >
            El club
            <br />
            app
          </Titular>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Planteles, asistencia y el día a día del club, con la marca de cada
            institución.
          </p>
          <BotonAcento className="mt-8">Ingresar →</BotonAcento>
        </div>
      </div>
    </div>
  );
}

export function PantallaIngreso({ modo }: { modo: ModoAparienciaMock }) {
  return (
    <div className="grid min-h-[640px] bg-background text-foreground md:grid-cols-2">
      <div className="relative hidden min-h-[640px] md:block">
        <FotoDecorativa
          src="/mocks/redeseno/foto-entrenamiento.svg"
          alt="Entrenamiento"
          className="absolute inset-0 size-full"
        />
        <div className="absolute inset-0 bg-background/35" />
        <div className="relative flex h-full flex-col justify-end p-8">
          <Etiqueta>Ingreso</Etiqueta>
          <Titular className="mt-3">La app del club</Titular>
        </div>
      </div>
      <div className="flex flex-col justify-center gap-6 px-6 py-10">
        <div className="flex items-center justify-between">
          <FotoColor src="/marca/logo-icon.svg" alt="" className="size-9" />
          <SelectorTemaMock visible modo={modo} />
        </div>
        <div>
          <Etiqueta>Invitación</Etiqueta>
          <Titular className="mt-2 text-4xl">Ingresá</Titular>
          <p className="mt-3 text-sm text-muted-foreground">
            Entrá con tu email o con Google. El Super Admin te da de alta.
          </p>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          Email
          <input
            className="h-11 border border-input bg-background px-3 outline-none focus-visible:border-ring"
            placeholder="tu@email.com"
            readOnly
          />
        </label>
        <BotonAcento>Enviarme el link</BotonAcento>
        <BotonLinea>Continuar con Google</BotonLinea>
      </div>
    </div>
  );
}

export function PantallaInicio({ paleta, modoClub, modo, mobile, fondo }: PropsPantalla) {
  const secundario = paletaDelMock(paleta, modo).secundario;
  return (
    <ShellClubMock
      activo="Inicio"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
      mobile={mobile}
    >
      <div className="flex flex-col gap-6">
        <div>
          <Etiqueta>Panel del club</Etiqueta>
          <Titular compacto={mobile} className={mobile ? "mt-2 text-4xl" : "mt-2 text-4xl md:text-5xl"}>
            Inicio
          </Titular>
        </div>
        <div className={mobile ? "grid grid-cols-1 gap-3" : "grid grid-cols-3 gap-3"}>
          <NumeroAcento valor="24" etiqueta="Jugadores" paleta={paleta} modo={modo} fondo={fondo} />
          <NumeroAcento valor="3" etiqueta="Lesionados" paleta={paleta} modo={modo} fondo={fondo} />
          <NumeroAcento valor="2" etiqueta="Sesiones" paleta={paleta} modo={modo} fondo={fondo} />
        </div>
        <section className="border border-border">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <Etiqueta>Próximas sesiones</Etiqueta>
            <span
              className="px-2 py-0.5 text-xs font-medium tracking-wide uppercase"
              style={{
                background: secundario,
                color: textoConContrasteAA(secundario),
              }}
            >
              Semana
            </span>
          </div>
          <ul>
            {SESIONES.map((sesion) => (
              <li
                key={sesion.id}
                className="flex items-center justify-between border-b border-border px-4 py-3 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium">{sesion.titulo}</p>
                  <p className="text-xs text-muted-foreground">{sesion.lugar}</p>
                </div>
                <p className="text-sm text-muted-foreground">{sesion.cuando}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ShellClubMock>
  );
}

export function PantallaPersonas({
  modoClub,
  modo,
}: Pick<PropsPantalla, "modoClub" | "modo">) {
  return (
    <ShellClubMock
      activo="Personas"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <Etiqueta>Padrón</Etiqueta>
            <Titular className="mt-2 text-4xl">Personas</Titular>
          </div>
          <BotonAcento className="h-9">Nueva persona</BotonAcento>
        </div>
        <input
          className="h-10 border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring"
          placeholder="Buscar por nombre o documento"
          readOnly
        />
        <ul className="border border-border">
          {PERSONAS.map((persona) => (
            <li
              key={persona.id}
              className="mock-accion flex items-center gap-3 border-b border-border px-3 py-3 last:border-b-0 hover:bg-muted"
            >
              <FotoColor src={persona.foto} alt="" className="size-10 rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{persona.nombre}</p>
                <p className="text-xs text-muted-foreground">{persona.vinculo}</p>
              </div>
              {persona.estado ? (
                <span className="border border-border px-2 py-0.5 text-[10px] tracking-wide uppercase">
                  {persona.estado}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </ShellClubMock>
  );
}

export function PantallaFicha({
  modoClub,
  modo,
}: Pick<PropsPantalla, "modoClub" | "modo">) {
  const persona = PERSONAS[1];
  return (
    <ShellClubMock
      activo="Personas"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <FotoColor src={persona.foto} alt="" className="size-16 rounded-full" />
          <div>
            <Etiqueta>Ficha</Etiqueta>
            <Titular className="mt-1 text-4xl">{persona.nombre}</Titular>
            <p className="text-sm text-muted-foreground">
              {persona.vinculo} · {persona.edad} años
            </p>
          </div>
        </div>
        <div className="flex gap-2 text-xs tracking-wide uppercase">
          {["Datos", "Roles", "Lesiones", "Historial"].map((tab, i) => (
            <span
              key={tab}
              className={
                i === 0
                  ? "border-b-2 border-primary pb-1 font-medium"
                  : "pb-1 text-muted-foreground"
              }
            >
              {tab}
            </span>
          ))}
        </div>
        <dl className="grid grid-cols-2 gap-3 border border-border p-4 text-sm">
          <div>
            <Etiqueta>Documento</Etiqueta>
            <dd className="mt-1">{persona.documento}</dd>
          </div>
          <div>
            <Etiqueta>Estado operativo</Etiqueta>
            <dd className="mt-1">{persona.estado}</dd>
          </div>
        </dl>
      </div>
    </ShellClubMock>
  );
}

export function PantallaDivision({ paleta, modoClub, modo, fondo }: PropsPantalla) {
  return (
    <ShellClubMock
      activo="Deportes"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-end justify-between">
          <div>
            <Etiqueta>Rugby masculino · 2026</Etiqueta>
            <Titular className="mt-2 text-4xl">M16</Titular>
          </div>
          <BotonLinea className="h-9">Agregar</BotonLinea>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <NumeroAcento valor="18" etiqueta="Plantel" paleta={paleta} modo={modo} fondo={fondo} />
          <NumeroAcento valor="4" etiqueta="Candidatos" paleta={paleta} modo={modo} fondo={fondo} />
          <NumeroAcento valor="1" etiqueta="Conflicto" paleta={paleta} modo={modo} fondo={fondo} />
        </div>
        <ul className="border border-border">
          {PERSONAS.filter((p) => p.vinculo.startsWith("Jugador")).map((persona) => (
            <li
              key={persona.id}
              className="flex items-center gap-3 border-b border-border px-3 py-3 last:border-b-0"
            >
              <FotoColor src={persona.foto} alt="" className="size-9 rounded-full" />
              <div className="flex-1">
                <p className="text-sm font-medium">{persona.nombre}</p>
                <p className="text-xs text-muted-foreground">{persona.edad} años en 2026</p>
              </div>
              {persona.estado ? (
                <span className="text-[10px] tracking-wide text-muted-foreground uppercase">
                  {persona.estado}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </ShellClubMock>
  );
}

export function PantallaAsistencia({ paleta, modoClub, modo, mobile }: PropsPantalla) {
  const [marcas, setMarcas] = useState<Record<string, "presente" | "ausente">>({
    p1: "presente",
    p2: "ausente",
  });
  const [guardado, setGuardado] = useState(false);

  return (
    <ShellClubMock
      activo="Deportes"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
      mobile={mobile}
    >
      <div className="flex flex-col gap-4">
        <div>
          <Etiqueta>Pase de asistencia</Etiqueta>
          <Titular compacto={mobile} className={mobile ? "mt-2 text-3xl" : "mt-2 text-3xl md:text-4xl"}>
            M16 · Hoy 18:00
          </Titular>
          <p className="mt-1 text-sm text-muted-foreground">Cancha 1 · Entrenamiento</p>
        </div>
        <ul className="border border-border">
          {PERSONAS.filter((p) => p.vinculo.startsWith("Jugador")).map((persona) => {
            const marca = marcas[persona.id];
            return (
              <li key={persona.id} className="border-b border-border px-3 py-3 last:border-b-0">
                <div className="flex items-center gap-3">
                  <FotoColor src={persona.foto} alt="" className="size-9 rounded-full" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{persona.nombre}</p>
                    {persona.estado ? (
                      <p className="text-[10px] tracking-wide text-muted-foreground uppercase">
                        {persona.estado}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className={`mock-accion h-9 flex-1 border text-xs tracking-wide uppercase ${
                      marca === "presente"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:bg-muted"
                    }`}
                    onClick={() =>
                      setMarcas((actual) => ({ ...actual, [persona.id]: "presente" }))
                    }
                  >
                    Presente
                  </button>
                  <button
                    type="button"
                    className={`mock-accion h-9 flex-1 border text-xs tracking-wide uppercase ${
                      marca === "ausente"
                        ? "border-foreground bg-foreground text-background"
                        : "border-border hover:bg-muted"
                    }`}
                    onClick={() =>
                      setMarcas((actual) => ({ ...actual, [persona.id]: "ausente" }))
                    }
                  >
                    Ausente
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <BotonAcento className="w-full" onClick={() => setGuardado(true)}>
          Guardar asistencia
        </BotonAcento>
        <Dialog open={guardado} onOpenChange={setGuardado}>
          <DialogContent
            data-paleta=""
            className={modo === "oscuro" ? "mock-entrar modo-oscuro" : "mock-entrar modo-claro"}
            style={variablesCssAcento(paletaDelMock(paleta, modo))}
          >
            <DialogHeader>
              <DialogTitle>Asistencia guardada</DialogTitle>
              <DialogDescription>
                El pase de M16 quedó registrado.
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>
    </ShellClubMock>
  );
}

export function PantallaClub({
  paleta,
  modoClub,
  onModoClub,
  modo,
}: {
  paleta: PaletaMock;
  modoClub: ModoClubMock;
  onModoClub: (modo: ModoClubMock) => void;
  modo: ModoAparienciaMock;
}) {
  const clave = paleta === "producto" ? "club-oscuro" : paleta;
  const iniciales = COLORES_PALETA_MOCK[clave];
  const [mismosColores, setMismosColores] = useState(false);
  const [principalClaro, setPrincipalClaro] = useState<string>(iniciales.principalClaro);
  const [principalOscuro, setPrincipalOscuro] = useState<string>(iniciales.principalOscuro);
  const [secundarioClaro, setSecundarioClaro] = useState<string>(iniciales.secundarioClaro);
  const [secundarioOscuro, setSecundarioOscuro] = useState<string>(iniciales.secundarioOscuro);
  const paletaClaro = paletaDesdeColores(principalClaro, secundarioClaro, "claro");
  const paletaOscuro = paletaDesdeColores(
    mismosColores ? principalClaro : principalOscuro,
    mismosColores ? secundarioClaro : secundarioOscuro,
    "oscuro",
  );

  return (
    <ShellClubMock
      activo="Club"
      selectorVisible={selectorTemaVisible(modoClub)}
      modo={modo}
    >
      <div className="flex flex-col gap-6">
        <div>
          <Etiqueta>Estética</Etiqueta>
          <Titular className="mt-2 text-4xl">Club y estética</Titular>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            El Admin elige si las personas pueden usar claro, oscuro o sistema,
            o fija un modo. También puede cargar colores distintos por modo.
          </p>
        </div>

        <section className="border border-border p-4">
          <Etiqueta>Modo de color del club</Etiqueta>
          <div className="mt-3 grid gap-2">
            {(
              [
                ["libre", "Las personas eligen claro, oscuro o sistema"],
                ["fijo-claro", "Fijar modo claro"],
                ["fijo-oscuro", "Fijar modo oscuro"],
                ["fijo-sistema", "Fijar según el sistema"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <label
                key={valor}
                className="mock-accion flex cursor-pointer items-center gap-3 border border-border px-3 py-2 hover:bg-muted"
              >
                <input
                  type="radio"
                  name={`modo-club-${modo}`}
                  checked={modoClub === valor}
                  onChange={() => onModoClub(valor)}
                />
                <span className="text-sm">{etiqueta}</span>
              </label>
            ))}
          </div>
          {!selectorTemaVisible(modoClub) ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Con un modo fijo, el selector no se muestra: el club se ve siempre
              igual.
            </p>
          ) : null}
        </section>

        <section className="grid gap-4 border border-border p-4">
          <div className="flex flex-col gap-3">
            <Etiqueta>Colores</Etiqueta>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={mismosColores}
                onChange={(e) => setMismosColores(e.target.checked)}
              />
              Usar los mismos colores en claro y oscuro
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Principal · modo claro
              <input
                type="color"
                value={principalClaro}
                onChange={(e) => setPrincipalClaro(e.target.value)}
                className="h-9 w-14"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Principal · modo oscuro
              <input
                type="color"
                value={mismosColores ? principalClaro : principalOscuro}
                onChange={(e) => setPrincipalOscuro(e.target.value)}
                disabled={mismosColores}
                className="h-9 w-14"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Secundario · modo claro
              <input
                type="color"
                value={secundarioClaro}
                onChange={(e) => setSecundarioClaro(e.target.value)}
                className="h-9 w-14"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Secundario · modo oscuro
              <input
                type="color"
                value={mismosColores ? secundarioClaro : secundarioOscuro}
                onChange={(e) => setSecundarioOscuro(e.target.value)}
                disabled={mismosColores}
                className="h-9 w-14"
              />
            </label>
            <div className="flex items-center gap-3">
              <EscudoEjemplo className="size-12" />
              <p className="text-xs text-muted-foreground">
                El escudo se ve en color. El secundario solo aparece en detalles.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div
              data-paleta=""
              className="modo-claro border border-border p-3"
              style={variablesCssAcento(paletaClaro)}
            >
              <Etiqueta>Claro</Etiqueta>
              <p
                className="mt-3 font-display text-4xl"
                style={{ color: paletaClaro.marca }}
              >
                24
              </p>
              <BotonAcento className="mt-3 h-9 w-full">Guardar</BotonAcento>
            </div>
            <div
              data-paleta=""
              className="modo-oscuro border border-border p-3"
              style={variablesCssAcento(paletaOscuro)}
            >
              <Etiqueta>Oscuro</Etiqueta>
              <p
                className="mt-3 font-display text-4xl"
                style={{ color: paletaOscuro.marca }}
              >
                24
              </p>
              <BotonAcento className="mt-3 h-9 w-full">Guardar</BotonAcento>
            </div>
          </div>
        </section>
        <BotonAcento className="self-start">Guardar estética</BotonAcento>
      </div>
    </ShellClubMock>
  );
}
