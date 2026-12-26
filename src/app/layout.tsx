import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Barlow, Oswald } from "next/font/google";
import { cn } from "@/lib/utils";
import { ProveedorConsulta } from "@/datos/proveedor-consulta";
import { ProveedorTema } from "@/ui/fundamentos/proveedor-tema";
import "./globals.css";
import { paletasDelClub, selectorTemaDelClubVisible, temaForzadoDelClub } from "@/dominio/estetica-club";
import { marcaClubDePeticion } from "@/datos/consultas/marca-club";
import { hayConfiguracionSupabase } from "@/datos/env-supabase";
import { sesionDelPedido } from "@/datos/consultas/sesion";
import { ProveedorPaleta } from "@/ui/fundamentos/proveedor-paleta";
import { ProveedorAparienciaClub } from "@/ui/fundamentos/apariencia-club";
import { ProveedorCambiosSinGuardar } from "@/ui/compartidos/cambios-sin-guardar";
import { ProveedorCuenta } from "@/ui/compartidos/cuenta-sesion";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { paletaProducto } from "@/ui/fundamentos/tema";

const barlow = Barlow({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const oswald = Oswald({
  subsets: ["latin"],
  variable: "--font-oswald",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "El Club App",
  description: "App del club para organizar torneos y el día a día del club.",
  appleWebApp: { capable: true, title: "El Club App", statusBarStyle: "default" },
  // Al declarar uno, Next deja de sumar `icon.svg` por su cuenta.
  icons: {
    icon: { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    apple: { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
  },
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const ruta = (await headers()).get("x-pathname") ?? "";
  const acentoProducto =
    ruta === "/" ||
    ruta === "/ingreso" ||
    ruta.startsWith("/super-admin") ||
    ruta.startsWith("/design-system") ||
    ruta.startsWith("/mocks/redeseno");
  const clubHost = acentoProducto ? null : await marcaClubDePeticion();
  const paletasClub = clubHost ? paletasDelClub(clubHost) : null;
  const paleta = paletasClub?.claro ?? paletaProducto;
  const paletaOscuro = paletasClub?.oscuro ?? paletaProducto;
  const temaForzado = clubHost
    ? temaForzadoDelClub(clubHost.modo_color)
    : undefined;
  const selectorClubVisible = clubHost
    ? selectorTemaDelClubVisible(clubHost.modo_color)
    : true;
  const sesion = hayConfiguracionSupabase() ? await sesionDelPedido() : null;
  const cuenta = sesion
    ? {
        nombre: sesion.nombre,
        email: sesion.email,
        fotoUrl: sesion.fotoUrl ?? null,
      }
    : null;
  const ocultarSelectorFlotante =
    ruta.startsWith("/mocks/redeseno") ||
    ruta === "/" ||
    ruta === "/ingreso" ||
    ruta.startsWith("/super-admin") ||
    ruta.startsWith("/c/") ||
    ruta.startsWith("/design-system") ||
    ruta === "/elegir-club" ||
    ruta === "/sin-acceso";

  return (
    <html
      lang="es-AR"
      translate="no"
      suppressHydrationWarning
      className={cn(barlow.variable, oswald.variable, "font-sans")}
    >
      <body>
        <ProveedorTema tema={temaForzado}>
          <ProveedorPaleta paleta={paleta} paletaOscuro={paletaOscuro}>
            <ProveedorAparienciaClub selectorVisible={selectorClubVisible}>
              <ProveedorCuenta cuenta={cuenta}>
                <ProveedorConsulta>
                  {ocultarSelectorFlotante ? null : (
                    <div className="fixed top-3 right-3 z-50">
                      <SelectorTema />
                    </div>
                  )}
                  <ProveedorCambiosSinGuardar>{children}</ProveedorCambiosSinGuardar>
                </ProveedorConsulta>
              </ProveedorCuenta>
            </ProveedorAparienciaClub>
          </ProveedorPaleta>
        </ProveedorTema>
      </body>
    </html>
  );
}
