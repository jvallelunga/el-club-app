import Link from "next/link";
import { LogoElClub } from "@/ui/marca/logo-el-club";
import { SelectorTema } from "@/ui/fundamentos/selector-tema";
import { Etiqueta, FotoDecorativa, Titular } from "@/ui/compartidos/estetica";
import { Button } from "@/ui/nativos/button";

export default function Inicio() {
  return (
    <main className="relative min-h-svh overflow-hidden bg-background text-foreground">
      <FotoDecorativa
        src="/fotos/cancha.svg"
        alt="Cancha de entrenamiento"
        className="absolute inset-0 size-full opacity-55"
      />
      <div className="relative flex min-h-svh flex-col justify-between px-6 py-6 md:px-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LogoElClub className="size-10" />
            <span className="hidden text-sm font-medium tracking-wide sm:inline">
              El Club App
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex">
              <SelectorTema />
            </span>
            <Button
              asChild
              variant="outline"
              className="h-9 px-3 text-xs tracking-wide uppercase"
            >
              <Link href="/ingreso">Ingresar</Link>
            </Button>
          </div>
        </header>
        <div className="mt-3 sm:hidden">
          <SelectorTema />
        </div>
        <div className="max-w-3xl pb-10 md:pb-16">
          <Etiqueta>Gestión deportiva</Etiqueta>
          <Titular className="mt-4 text-6xl md:text-8xl">
            El club
            <br />
            app
          </Titular>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Planteles, asistencia y el día a día del club, con la marca de cada
            institución.
          </p>
          <Button
            asChild
            className="mt-8 h-11 px-5 text-sm tracking-wide uppercase"
          >
            <Link href="/ingreso">Ingresar →</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
