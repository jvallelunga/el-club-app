"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageIcon, Trash2 } from "lucide-react";
import type { ClubConAvatar } from "@/dominio/avatar-club";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/nativos/button";
import { EscudoClub } from "./escudo-club";

export type CambioDeImagen = {
  /** El archivo recién elegido. */
  archivo: File | null;
  /** Lo que hay que mostrar: la elegida, la guardada o nada. */
  vista: string | null;
  /** Hay que borrar la imagen guardada. */
  quitar: boolean;
};

/** Lo que el campo cambiaría al guardar, para `useCambios`: nada si quedó como estaba. */
export function imagenPorGuardar(cambio: CambioDeImagen | null): File | "quitar" | null {
  return cambio?.archivo ?? (cambio?.quitar ? "quitar" : null);
}

type Props = {
  id: string;
  /** El nombre del archivo en el formulario. */
  name: string;
  /** Se manda con «si» cuando hay que borrar la imagen guardada. */
  nombreQuitar: string;
  accept: string;
  /** La URL de la imagen guardada. */
  actual: string | null;
  /** Para un club, sin imagen se muestra su avatar. */
  club?: Omit<ClubConAvatar, "escudo">;
  ayuda?: ReactNode;
  error?: string | null;
  disabled?: boolean;
  /** Un error deja la imagen como estaba. */
  validar?: (archivo: File) => string | null;
  onCambiar?: (cambio: CambioDeImagen) => void;
};

/**
 * Cargar, reemplazar y quitar la imagen de un formulario (escudo o logo). La
 * miniatura va a la izquierda, tan alta como el campo y su ayuda.
 */
export function CampoImagen(props: Props) {
  // Al guardar cambia la imagen guardada: se descarta lo elegido o quitado.
  return <Campo key={props.actual ?? ""} {...props} />;
}

function Campo({
  id,
  name,
  nombreQuitar,
  accept,
  actual,
  club,
  ayuda,
  error,
  disabled = false,
  validar,
  onCambiar,
}: Props) {
  const columna = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const [lado, setLado] = useState(80);
  const [elegida, setElegida] = useState<{ nombre: string; vista: string } | null>(null);
  const [quitada, setQuitada] = useState(false);
  const [errorPropio, setErrorPropio] = useState<string | null>(null);

  useEffect(() => {
    const nodo = columna.current;
    if (!nodo) return;
    const observador = new ResizeObserver(() => setLado(nodo.offsetHeight));
    observador.observe(nodo);
    return () => observador.disconnect();
  }, []);

  const guardada = quitada ? null : actual;
  const vista = elegida?.vista ?? guardada;
  const mensaje = errorPropio ?? error;

  function vaciarEntrada() {
    if (entrada.current) entrada.current.value = "";
  }

  function elegir(archivo: File | undefined) {
    if (!archivo) return;
    const fallo = validar?.(archivo) ?? null;
    setErrorPropio(fallo);
    if (fallo) {
      vaciarEntrada();
      setElegida(null);
      onCambiar?.({ archivo: null, vista: guardada, quitar: quitada });
      return;
    }
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result !== "string") return;
      setElegida({ nombre: archivo.name, vista: lector.result });
      setQuitada(false);
      onCambiar?.({ archivo, vista: lector.result, quitar: false });
    };
    lector.readAsDataURL(archivo);
  }

  function quitar() {
    const borrarGuardada = Boolean(actual);
    vaciarEntrada();
    setElegida(null);
    setErrorPropio(null);
    setQuitada(borrarGuardada);
    onCambiar?.({ archivo: null, vista: null, quitar: borrarGuardada });
  }

  function deshacer() {
    setQuitada(false);
    onCambiar?.({ archivo: null, vista: actual, quitar: false });
  }

  const textoArchivo = elegida
    ? elegida.nombre
    : quitada
      ? "Se quita al guardar"
      : actual
        ? "Imagen actual"
        : "Ninguna imagen elegida";

  return (
    <div className="flex items-start gap-3">
      <div className="shrink-0" style={{ width: lado, height: lado }}>
        {club ? (
          <EscudoClub club={{ ...club, escudo: vista }} className="size-full text-xl" />
        ) : (
          <span className="flex size-full items-center justify-center overflow-hidden rounded-md border border-border bg-muted">
            {vista ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vista} alt="" className="size-full object-contain" />
            ) : (
              <ImageIcon aria-hidden className="size-5 text-muted-foreground" />
            )}
          </span>
        )}
      </div>
      <div ref={columna} className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-h-12 items-center gap-2 rounded-xl border border-input pr-1.5 pl-1.5">
          <input
            ref={entrada}
            id={id}
            name={name}
            type="file"
            accept={accept}
            disabled={disabled}
            onChange={(evento) => elegir(evento.target.files?.[0])}
            className="peer sr-only"
          />
          <label
            htmlFor={id}
            className={cn(
              "shrink-0 rounded-lg bg-muted px-3 py-1.5 text-sm font-medium whitespace-nowrap peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
              disabled ? "opacity-50" : "cursor-pointer",
            )}
          >
            {actual || elegida ? "Reemplazar imagen" : "Subir imagen"}
          </label>
          <span className="w-0 min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {textoArchivo}
          </span>
          {disabled ? null : vista ? (
            <Button type="button" variant="destructive" aria-label="Quitar imagen" onClick={quitar}>
              <Trash2 className="size-4" />
              <span className="max-sm:hidden">Quitar</span>
            </Button>
          ) : quitada ? (
            <Button type="button" variant="ghost" onClick={deshacer}>
              Deshacer
            </Button>
          ) : null}
        </div>
        {quitada ? <input type="hidden" name={nombreQuitar} value="si" /> : null}
        {ayuda ? <p className="text-xs leading-relaxed text-muted-foreground">{ayuda}</p> : null}
        {mensaje ? (
          <p className="text-sm text-destructive" role="alert">
            {mensaje}
          </p>
        ) : null}
      </div>
    </div>
  );
}
