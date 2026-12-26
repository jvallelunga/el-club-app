import type { MetadataRoute } from "next";

/** Lo que usan iOS y Android al agregar la app a la pantalla de inicio. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "El Club App",
    short_name: "El Club",
    description: "App del club para organizar torneos y el día a día del club.",
    lang: "es-AR",
    // Con la sesión abierta, sigue de largo al panel.
    start_url: "/ingreso",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/iconos/icono-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
