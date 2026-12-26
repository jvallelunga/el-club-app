"use client";

import { useCallback, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Lock, Plus, ShieldCheck } from "lucide-react";
import {
  CATALOGO_PERMISOS,
  MODULOS_PERMISOS,
  permisoEsSoloClub,
  type ClaveModuloPermiso,
} from "@/dominio/catalogo-permisos";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import {
  LARGO_MAXIMO_DESCRIPCION_ROL,
  LARGO_MAXIMO_NOMBRE_ROL,
  alcanceAdmitePermisosSoloClub,
  textoAlcanceRol,
  type AlcanceRol,
  type AsignacionActivaResumen,
  type Rol,
} from "@/dominio/roles";
import { coincideBusqueda } from "@/dominio/busqueda";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
import { CLASE_CAMPO } from "@/ui/compartidos/formulario";
import {
  BarraDeLista,
  GrillaDeLista,
  IconoDeLista,
  TarjetaDeLista,
  VacioDeLista,
} from "@/ui/compartidos/lista";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/ui/nativos/sheet";
import { cn } from "@/lib/utils";
import { DESCRIPCION_ROLES_CLUB } from "@/ui/compartidos/descripciones-panel";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { useAccionDeLista } from "@/ui/compartidos/shell-admin";

type Edicion = {
  id: string | null;
  nombre: string;
  descripcion: string;
  alcance: AlcanceRol;
  permisos: string[];
};

export function CatalogoRoles({
  roles,
  asignacionesPorRol,
  crear,
  editar,
  eliminar,
  puedeEditar = true,
  ayuda = DESCRIPCION_ROLES_CLUB,
}: {
  roles: Rol[];
  asignacionesPorRol: Record<string, AsignacionActivaResumen[]>;
  crear: (formData: FormData) => Promise<ResultadoConId>;
  editar: (rolId: string, formData: FormData) => Promise<ResultadoSimple>;
  eliminar: (rolId: string) => Promise<ResultadoSimple>;
  puedeEditar?: boolean;
  ayuda?: string;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState<Edicion | null>(null);
  const [busqueda, setBusqueda] = useState("");

  const abrirNuevo = useCallback(() => {
    setEditando({
      id: null,
      nombre: "",
      descripcion: "",
      alcance: "club",
      permisos: [],
    });
  }, [setEditando]);
  const accionNuevo = useMemo(
    () =>
      puedeEditar ? (
        <Button type="button" onClick={abrirNuevo}>
          <Plus className="size-4" />
          Nuevo rol
        </Button>
      ) : null,
    [puedeEditar, abrirNuevo],
  );
  const accionEnTopBar = useAccionDeLista(accionNuevo);

  function abrirEditar(rol: Rol) {
    setEditando({
      id: rol.id,
      nombre: rol.nombre,
      descripcion: rol.descripcion ?? "",
      alcance: rol.alcance,
      permisos: [...rol.permisos],
    });
  }

  const visibles = roles.filter((rol) =>
    coincideBusqueda(busqueda, [rol.nombre, rol.descripcion, textoAlcanceRol(rol.alcance)]),
  );
  const rolEditado = roles.find((rol) => rol.id === editando?.id);
  const asignaciones = rolEditado ? (asignacionesPorRol[rolEditado.id] ?? []) : [];

  return (
    <SeccionDePanel descripcion={ayuda} accion={accionEnTopBar ? null : accionNuevo}>
      <BarraDeLista busqueda={busqueda} onBuscar={setBusqueda} placeholder="Nombre o nivel" />

      {visibles.length === 0 ? (
        <VacioDeLista>Ningún rol coincide con la búsqueda.</VacioDeLista>
      ) : (
        <GrillaDeLista>
          {visibles.map((rol) => {
            const cantidad = rol.permisos.length;
            return (
              <TarjetaDeLista
                key={rol.id}
                onAbrir={!rol.fijo && puedeEditar ? () => abrirEditar(rol) : undefined}
                media={
                  <IconoDeLista>
                    {rol.fijo ? <Lock aria-hidden /> : <ShieldCheck aria-hidden />}
                  </IconoDeLista>
                }
                titulo={rol.nombre}
              >
                <p className="truncate text-xs text-muted-foreground">
                  {rol.fijo
                    ? "Fijo · todos los permisos · todos los clubes"
                    : `Nivel: ${textoAlcanceRol(rol.alcance)} · ${cantidad} ${
                        cantidad === 1 ? "permiso" : "permisos"
                      }`}
                </p>
                {rol.descripcion && !rol.fijo ? (
                  <p className="truncate text-xs text-muted-foreground">{rol.descripcion}</p>
                ) : null}
              </TarjetaDeLista>
            );
          })}
        </GrillaDeLista>
      )}

      {editando ? (
        <FormularioRol
          edicion={editando}
          onClose={() => setEditando(null)}
          crear={crear}
          editar={editar}
          accionEliminar={
            rolEditado ? (
              <BotonEliminar
                etiqueta="Eliminar rol"
                titulo={`¿Eliminar «${rolEditado.nombre}»?`}
                eliminar={async () =>
                  asignaciones.length > 0
                    ? {
                        ok: false,
                        error: `${textoAsignaciones(asignaciones.length)}. Revocalas antes de eliminarlo.`,
                      }
                    : eliminar(rolEditado.id)
                }
                alEliminar={() => {
                  setEditando(null);
                  router.refresh();
                }}
              >
                {asignaciones.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p>
                      {textoAsignaciones(asignaciones.length)}. Revocalas antes de eliminarlo.
                    </p>
                    <ul className="list-inside list-disc text-sm">
                      {asignaciones.slice(0, 8).map((a, i) => (
                        <li key={`${a.personaNombre}-${i}`}>
                          {a.personaNombre} · {a.detalle}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p>Se elimina de los roles de este club. Esta acción no se puede deshacer.</p>
                )}
              </BotonEliminar>
            ) : null
          }
        />
      ) : null}
    </SeccionDePanel>
  );
}

function textoAsignaciones(cantidad: number): string {
  return `Este rol tiene ${cantidad} ${cantidad === 1 ? "asignación activa" : "asignaciones activas"}`;
}

function FormularioRol({
  edicion,
  onClose,
  crear,
  editar,
  accionEliminar,
}: {
  accionEliminar: ReactNode;
  edicion: Edicion;
  onClose: () => void;
  crear: (formData: FormData) => Promise<ResultadoConId>;
  editar: (rolId: string, formData: FormData) => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(edicion.nombre);
  const [descripcion, setDescripcion] = useState(edicion.descripcion);
  const [alcance, setAlcance] = useState<AlcanceRol>(edicion.alcance);
  const [permisos, setPermisos] = useState<string[]>(edicion.permisos);
  const [modulosAbiertos, setModulosAbiertos] = useState<Set<ClaveModuloPermiso>>(
    () => new Set(MODULOS_PERMISOS.map((m) => m.clave)),
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();

  const esNuevo = edicion.id === null;
  const { hayCambios } = useCambios(
    { nombre, descripcion, alcance, permisos: [...permisos].sort() },
    { activo: !esNuevo },
  );
  const confirmarSalida = useConfirmarSalida();

  const permisosVisibles = useMemo(() => {
    return CATALOGO_PERMISOS.map((p) => ({
      ...p,
      deshabilitado:
        !alcanceAdmitePermisosSoloClub(alcance) && permisoEsSoloClub(p.codigo),
    }));
  }, [alcance]);

  function togglePermiso(codigo: string, deshabilitado: boolean) {
    if (deshabilitado) return;
    setPermisos((actual) =>
      actual.includes(codigo)
        ? actual.filter((c) => c !== codigo)
        : [...actual, codigo],
    );
  }

  function seleccionarModulo(modulo: ClaveModuloPermiso, todos: boolean) {
    const delModulo = permisosVisibles.filter(
      (p) => p.modulo === modulo && !p.deshabilitado,
    );
    const codigos = delModulo.map((p) => p.codigo);
    setPermisos((actual) => {
      const sin = actual.filter((c) => !codigos.includes(c));
      return todos ? [...sin, ...codigos] : sin;
    });
  }

  function alCambiarAlcance(nuevo: AlcanceRol) {
    setAlcance(nuevo);
    if (!alcanceAdmitePermisosSoloClub(nuevo)) {
      setPermisos((actual) => actual.filter((c) => !permisoEsSoloClub(c)));
    }
  }

  function guardar() {
    const formData = new FormData();
    formData.set("nombre", nombre);
    formData.set("descripcion", descripcion);
    formData.set("alcance", alcance);
    for (const codigo of permisos) {
      formData.append("permisos", codigo);
    }
    startGuardar(async () => {
      setError(null);
      const resultado = esNuevo
        ? await crear(formData)
        : await editar(edicion.id!, formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onClose();
      router.refresh();
    });
  }

  return (
    <Sheet open onOpenChange={(abierto) => !abierto && !guardando && confirmarSalida(onClose)}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{esNuevo ? "Nuevo rol" : "Editar rol"}</SheetTitle>
          <SheetDescription>
            Nombre, nivel y permisos del catálogo agrupados por módulo.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rol-nombre">Nombre</Label>
            <Input
              id="rol-nombre"
              className={CLASE_CAMPO}
              value={nombre}
              maxLength={LARGO_MAXIMO_NOMBRE_ROL}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Coordinador de inferiores"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rol-descripcion">Descripción</Label>
            <Input
              id="rol-descripcion"
              className={CLASE_CAMPO}
              value={descripcion}
              maxLength={LARGO_MAXIMO_DESCRIPCION_ROL}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Visión global de las inferiores"
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Nivel</legend>
            {(
              [
                ["club", "Club"],
                ["deporte_club", "Deporte del club"],
                ["actividad", "Actividad"],
                ["division_anio", "División-año"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <label key={valor} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="alcance"
                  checked={alcance === valor}
                  onChange={() => alCambiarAlcance(valor)}
                />
                {etiqueta}
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-4">
            <p className="text-sm font-medium">Permisos</p>
            {MODULOS_PERMISOS.map((modulo) => {
              const delModulo = permisosVisibles.filter((p) => p.modulo === modulo.clave);
              const abiertos = modulosAbiertos.has(modulo.clave);
              const elegibles = delModulo.filter((p) => !p.deshabilitado);
              const todosMarcados =
                elegibles.length > 0 &&
                elegibles.every((p) => permisos.includes(p.codigo));
              return (
                <div key={modulo.clave} className="rounded-lg border border-border">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium"
                    onClick={() =>
                      setModulosAbiertos((actual) => {
                        const next = new Set(actual);
                        if (next.has(modulo.clave)) next.delete(modulo.clave);
                        else next.add(modulo.clave);
                        return next;
                      })
                    }
                  >
                    <span>{modulo.nombre}</span>
                    <span className="text-xs text-muted-foreground">
                      {abiertos ? "▾" : "▸"}
                    </span>
                  </button>
                  {abiertos ? (
                    <div className="flex flex-col gap-2 border-t border-border px-3 py-2">
                      {delModulo.map((permiso) => (
                        <label
                          key={permiso.codigo}
                          className={cn(
                            "flex items-start gap-2 text-sm",
                            permiso.deshabilitado && "opacity-50",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={permisos.includes(permiso.codigo)}
                            disabled={permiso.deshabilitado}
                            onChange={() =>
                              togglePermiso(permiso.codigo, permiso.deshabilitado)
                            }
                          />
                          <span>
                            <span className="font-medium">{permiso.nombre}</span>
                            <span className="block text-xs text-muted-foreground">
                              {permiso.descripcion}
                              {permiso.deshabilitado
                                ? " (solo a nivel club)"
                                : ""}
                            </span>
                          </span>
                        </label>
                      ))}
                      {elegibles.length > 0 ? (
                        <div className="flex gap-3 pt-1 text-xs">
                          <button
                            type="button"
                            className="text-muted-foreground underline-offset-2 hover:underline"
                            onClick={() => seleccionarModulo(modulo.clave, !todosMarcados)}
                          >
                            {todosMarcados ? "Limpiar" : "Seleccionar todo el módulo"}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <SheetFooter className="flex-row justify-end gap-2 border-t border-border px-4 py-3">
          <div className="mr-auto">{accionEliminar}</div>
          <Button
            type="button"
            variant="outline"
            disabled={guardando}
            onClick={() => confirmarSalida(onClose)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={guardando || (!esNuevo && !hayCambios)}
            onClick={guardar}
          >
            {guardando ? "Guardando…" : esNuevo ? "Guardar" : "Guardar cambios"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
