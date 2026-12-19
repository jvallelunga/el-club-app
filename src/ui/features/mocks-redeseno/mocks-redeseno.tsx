"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PANTALLAS_MOCK,
  esPantallaProducto,
  hrefMock,
  paletaDePantalla,
  vistaMobileRequerida,
  type ModoAparienciaMock,
  type ParametrosMock,
} from "@/dominio/mocks-redeseno";
import { variablesCssAcento } from "@/ui/fundamentos/tema";
import { paletaDelMock, ETIQUETA_PALETA } from "./paletas";
import {
  PantallaAsistencia,
  PantallaClub,
  PantallaDivision,
  PantallaFicha,
  PantallaIngreso,
  PantallaInicio,
  PantallaPersonas,
  PantallaPortada,
} from "./pantallas";

function Marco({
  modo,
  paleta,
  children,
}: {
  modo: ModoAparienciaMock;
  paleta: ReturnType<typeof paletaDelMock>;
  children: React.ReactNode;
}) {
  return (
    <div
      data-paleta=""
      className={modo === "oscuro" ? "modo-oscuro overflow-hidden border border-border" : "modo-claro overflow-hidden border border-border"}
      style={variablesCssAcento(paleta)}
    >
      <p className="border-b border-border px-3 py-2 text-[10px] tracking-[0.2em] uppercase">
        {modo === "oscuro" ? "Modo oscuro" : "Modo claro"}
      </p>
      {children}
    </div>
  );
}

function renderPantalla(
  params: ParametrosMock,
  fondo: string,
  marco: ModoAparienciaMock,
  onModoClub: (modo: ParametrosMock["modoClub"]) => void,
) {
  const mobile = params.vista === "mobile";
  const comunes = {
    paleta: params.paleta,
    modoClub: params.modoClub,
    modo: marco,
    mobile,
    fondo,
  };
  switch (params.pantalla) {
    case "portada":
      return <PantallaPortada mobile={mobile} modo={marco} />;
    case "ingreso":
      return <PantallaIngreso modo={marco} />;
    case "inicio":
      return <PantallaInicio {...comunes} />;
    case "personas":
      return <PantallaPersonas modoClub={params.modoClub} modo={marco} />;
    case "ficha":
      return <PantallaFicha modoClub={params.modoClub} modo={marco} />;
    case "division":
      return <PantallaDivision {...comunes} />;
    case "asistencia":
      return <PantallaAsistencia {...comunes} />;
    case "club":
      return (
        <PantallaClub
          key={params.paleta}
          paleta={params.paleta}
          modoClub={params.modoClub}
          onModoClub={onModoClub}
          modo={marco}
        />
      );
  }
}

export function MocksRedeseno({ inicial }: { inicial: ParametrosMock }) {
  const router = useRouter();
  const paletaClave = paletaDePantalla(inicial.pantalla, inicial.paleta);
  const params: ParametrosMock = { ...inicial, paleta: paletaClave };
  const producto = esPantallaProducto(params.pantalla);
  const mobileOk = vistaMobileRequerida(params.pantalla);

  function ir(parcial: Partial<ParametrosMock>) {
    router.push(hrefMock({ ...params, ...parcial, pantalla: parcial.pantalla ?? params.pantalla }));
  }

  return (
    <div className="min-h-svh bg-gris-100 text-black">
      <header className="sticky top-0 z-20 border-b border-gris-300 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] tracking-[0.22em] text-gris-500 uppercase">
                Mock · #171
              </p>
              <h1 className="font-display text-3xl tracking-tight uppercase">
                Restyling
              </h1>
            </div>
            <p className="max-w-md text-xs text-gris-600">
              Datos de Club Atlético Ejemplo. Cada pantalla se ve en claro y en
              oscuro. Esto no es la app real.
            </p>
          </div>
          <nav className="flex flex-wrap gap-1">
            {PANTALLAS_MOCK.map((pantalla) => (
              <Link
                key={pantalla.id}
                href={hrefMock({
                  ...params,
                  pantalla: pantalla.id,
                  paleta: paletaDePantalla(pantalla.id, params.paleta),
                  vista:
                    params.vista === "mobile" && vistaMobileRequerida(pantalla.id)
                      ? "mobile"
                      : "escritorio",
                })}
                className={`mock-accion px-3 py-1.5 text-xs tracking-wide uppercase ${
                  params.pantalla === pantalla.id
                    ? "bg-black text-white"
                    : "border border-gris-300 bg-white hover:bg-gris-100"
                }`}
              >
                {pantalla.etiqueta}
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap gap-3 text-xs">
            {!producto ? (
              <label className="flex items-center gap-2">
                Paleta
                <select
                  className="h-8 border border-gris-300 bg-white px-2"
                  value={params.paleta}
                  onChange={(e) => ir({ paleta: e.target.value as ParametrosMock["paleta"] })}
                >
                  <option value="club-oscuro">{ETIQUETA_PALETA["club-oscuro"]}</option>
                  <option value="club-claro">{ETIQUETA_PALETA["club-claro"]}</option>
                </select>
              </label>
            ) : (
              <p className="self-center text-gris-600">Acento: naranja de producto</p>
            )}
            {mobileOk ? (
              <label className="flex items-center gap-2">
                Vista
                <select
                  className="h-8 border border-gris-300 bg-white px-2"
                  value={params.vista}
                  onChange={(e) => ir({ vista: e.target.value as ParametrosMock["vista"] })}
                >
                  <option value="escritorio">Escritorio</option>
                  <option value="mobile">Mobile</option>
                </select>
              </label>
            ) : null}
            {!producto ? (
              <label className="flex items-center gap-2">
                Modo del club
                <select
                  className="h-8 border border-gris-300 bg-white px-2"
                  value={params.modoClub}
                  onChange={(e) =>
                    ir({ modoClub: e.target.value as ParametrosMock["modoClub"] })
                  }
                >
                  <option value="libre">Libre</option>
                  <option value="fijo-claro">Fijo claro</option>
                  <option value="fijo-oscuro">Fijo oscuro</option>
                  <option value="fijo-sistema">Fijo sistema</option>
                </select>
              </label>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1100px] gap-6 px-4 py-6">
        {(["claro", "oscuro"] as const).map((modo) => {
          const fondo = modo === "oscuro" ? "#000000" : "#ffffff";
          const marco = (
            <Marco modo={modo} paleta={paletaDelMock(params.paleta, modo)}>
              {renderPantalla(params, fondo, modo, (modoClub) => ir({ modoClub }))}
            </Marco>
          );
          if (params.vista === "mobile" && mobileOk) {
            return (
              <div key={modo} className="flex justify-center">
                <div className="w-[390px]">{marco}</div>
              </div>
            );
          }
          return <div key={modo}>{marco}</div>;
        })}
      </main>
    </div>
  );
}
