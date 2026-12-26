"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { huella, huellaDeFormulario, saleDeLaPantalla } from "@/dominio/cambios-sin-guardar";
import { DialogoConfirmar } from "./dialogo-confirmar";

/**
 * Si al ir de `actual` a `destino` el formulario sigue montado con lo cargado. Al
 * volver atrás, `window.location` ya es el destino: por eso `actual` viene aparte.
 */
type ConservaEn = (destino: URL, actual: URL) => boolean;

type Guardia = {
  registrar: (id: string, conservaEn: ConservaEn | undefined) => () => void;
  confirmarSalida: (seguir: () => void) => void;
};

/** Sin proveedor (los tests) no hay nada que cuidar. */
const GuardiaContext = createContext<Guardia>({
  registrar: () => () => {},
  confirmarSalida: (seguir) => seguir(),
});

/**
 * Avisa antes de perder cambios sin guardar (#247). Los formularios se anotan
 * con `useCambios` o `useCambiosDeFormulario`; mientras haya uno con cambios,
 * frena los links, «atrás» y «adelante», y el navegador avisa al recargar o
 * cerrar la pestaña.
 */
export function ProveedorCambiosSinGuardar({ children }: { children: ReactNode }) {
  const router = useRouter();
  const ruta = usePathname();
  const parametros = useSearchParams().toString();
  const formularios = useRef(new Map<string, ConservaEn | undefined>());
  const [hayCambios, setHayCambios] = useState(false);
  const [seguirSaliendo, setSeguirSaliendo] = useState<{ accion: () => void } | null>(null);
  /** La entrada del historial donde están los cambios, para volver a ella. */
  const lugar = useRef<{ url: string; estado: unknown } | null>(null);
  const volviendo = useRef(false);

  const guardia = useMemo<Guardia>(
    () => ({
      registrar(id, conservaEn) {
        formularios.current.set(id, conservaEn);
        setHayCambios(true);
        return () => {
          formularios.current.delete(id);
          setHayCambios(formularios.current.size > 0);
        };
      },
      confirmarSalida(seguir) {
        if (formularios.current.size > 0) setSeguirSaliendo({ accion: seguir });
        else seguir();
      },
    }),
    [],
  );

  useEffect(() => {
    lugar.current = hayCambios
      ? { url: window.location.href, estado: window.history.state }
      : null;
  }, [hayCambios, ruta, parametros]);

  const sePierden = useCallback(
    (actual: string, destino: string) =>
      saleDeLaPantalla(actual, destino) &&
      [...formularios.current.values()].some(
        (conservaEn) => !conservaEn?.(new URL(destino), new URL(actual)),
      ),
    [],
  );

  // «Atrás» y «adelante». Se escucha desde el montaje y no solo cuando hay
  // cambios: los avisos de `window` llegan en el orden en que se anotaron, y este
  // efecto corre antes que el del router de Next, que está más arriba en el árbol.
  useEffect(() => {
    // Cuando llega el aviso, la URL ya cambió. Se vuelve a poner la entrada de
    // esta pantalla encima de la de destino, así salir es siempre un «atrás».
    const alVolver = (evento: PopStateEvent) => {
      if (volviendo.current) {
        volviendo.current = false;
        return;
      }
      const actual = lugar.current;
      if (!actual || !sePierden(actual.url, window.location.href)) return;
      evento.stopImmediatePropagation();
      window.history.pushState(actual.estado, "", actual.url);
      setSeguirSaliendo({
        accion: () => {
          volviendo.current = true;
          window.history.back();
        },
      });
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, [sePierden]);

  useEffect(() => {
    if (!hayCambios) return;

    // Con el evento cancelado, el `Link` de Next no navega; el menú que lo
    // contiene se cierra igual.
    const alTocar = (evento: MouseEvent) => {
      if (evento.defaultPrevented || evento.button !== 0) return;
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      if (!(evento.target instanceof Element)) return;
      const enlace = evento.target.closest("a[href]");
      if (!(enlace instanceof HTMLAnchorElement)) return;
      if ((enlace.target && enlace.target !== "_self") || enlace.hasAttribute("download")) return;
      if (!sePierden(window.location.href, enlace.href)) return;
      evento.preventDefault();
      const { pathname, search, hash } = new URL(enlace.href);
      setSeguirSaliendo({ accion: () => router.push(`${pathname}${search}${hash}`) });
    };

    const alCerrar = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = "";
    };

    window.addEventListener("click", alTocar, true);
    window.addEventListener("beforeunload", alCerrar);
    return () => {
      window.removeEventListener("click", alTocar, true);
      window.removeEventListener("beforeunload", alCerrar);
    };
  }, [hayCambios, router, sePierden]);

  return (
    <GuardiaContext.Provider value={guardia}>
      {children}
      <DialogoSalirSinGuardar
        abierto={seguirSaliendo !== null}
        onSeguirEditando={() => setSeguirSaliendo(null)}
        onSalir={() => {
          setSeguirSaliendo(null);
          seguirSaliendo?.accion();
        }}
      />
    </GuardiaContext.Provider>
  );
}

/** El aviso de cambios sin guardar. Es uno solo en toda la app. */
export function DialogoSalirSinGuardar({
  abierto,
  onSeguirEditando,
  onSalir,
}: {
  abierto: boolean;
  onSeguirEditando: () => void;
  onSalir: () => void;
}) {
  return (
    <DialogoConfirmar
      abierto={abierto}
      onCerrar={onSeguirEditando}
      titulo="¿Salir sin guardar?"
      cancelar="Seguir editando"
      accion="Salir sin guardar"
      onConfirmar={onSalir}
    >
      <p>Hay cambios que todavía no guardaste. Si salís, se pierden.</p>
    </DialogoConfirmar>
  );
}

/**
 * Para lo que descarta un formulario sin ser un link: cerrar su panel o
 * navegar desde un desplegable. Si hay cambios, pregunta antes de seguir.
 */
export function useConfirmarSalida(): (seguir: () => void) => void {
  return useContext(GuardiaContext).confirmarSalida;
}

type Opciones = {
  /**
   * A dónde se puede ir sin perder lo cargado. Una función estable, definida
   * fuera del componente.
   */
  conservaEn?: ConservaEn;
  /** Para los formularios que también sirven de alta, que no avisan. */
  activo?: boolean;
};

function useAviso(hayCambios: boolean, conservaEn: ConservaEn | undefined) {
  const id = useId();
  const { registrar } = useContext(GuardiaContext);
  useEffect(
    () => (hayCambios ? registrar(id, conservaEn) : undefined),
    [hayCambios, registrar, id, conservaEn],
  );
}

/**
 * Si `valor` (lo que se guardaría) difiere de lo que había al abrir el
 * formulario. `marcarGuardado` se llama cuando el guardado salió bien: lo que se
 * envió pasa a ser lo guardado, o lo que se le pase si el formulario se acomoda
 * al guardar (un archivo ya subido deja de estar elegido).
 */
export function useCambios(valor: unknown, { conservaEn, activo = true }: Opciones = {}) {
  const actual = huella(valor);
  const [guardado, setGuardado] = useState(actual);
  const hayCambios = activo && actual !== guardado;
  useAviso(hayCambios, conservaEn);
  const marcarGuardado = useCallback(
    (nuevo?: unknown) => setGuardado(nuevo === undefined ? actual : huella(nuevo)),
    [actual],
  );
  return { hayCambios, marcarGuardado };
}

/**
 * Lo mismo que `useCambios` para un formulario con campos no controlados
 * (`defaultValue`): `formulario` va en el `ref` del `<form>`.
 */
export function useCambiosDeFormulario({ conservaEn, activo = true }: Opciones = {}) {
  const [guardado, setGuardado] = useState("");
  const [actual, setActual] = useState("");
  const formulario = useCallback((nodo: HTMLFormElement | null) => {
    if (!nodo) return;
    const medir = () => huellaDeFormulario(new FormData(nodo));
    const inicial = medir();
    setGuardado(inicial);
    setActual(inicial);
    // Después de que React aplique el cambio: puede sumar o quitar campos.
    let espera: ReturnType<typeof setTimeout> | undefined;
    const alCambiar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => setActual(medir()));
    };
    nodo.addEventListener("input", alCambiar);
    nodo.addEventListener("change", alCambiar);
    nodo.addEventListener("click", alCambiar);
    return () => {
      clearTimeout(espera);
      nodo.removeEventListener("input", alCambiar);
      nodo.removeEventListener("change", alCambiar);
      nodo.removeEventListener("click", alCambiar);
    };
  }, []);
  const hayCambios = activo && actual !== guardado;
  useAviso(hayCambios, conservaEn);
  const marcarGuardado = useCallback(() => setGuardado(actual), [actual]);
  return { formulario, hayCambios, marcarGuardado };
}
