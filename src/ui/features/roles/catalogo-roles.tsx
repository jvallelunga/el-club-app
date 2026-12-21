"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, MoreHorizontal, Plus, Trash2 } from "lucide-react";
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
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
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
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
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
  const [menuId, setMenuId] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<Rol | null>(null);
  const [errorEliminar, setErrorEliminar] = useState<string | null>(null);
  const [eliminando, startEliminar] = useTransition();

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
    if (rol.fijo) return;
    setMenuId(null);
    setEditando({
      id: rol.id,
      nombre: rol.nombre,
      descripcion: rol.descripcion ?? "",
      alcance: rol.alcance,
      permisos: [...rol.permisos],
    });
  }

  function confirmarEliminar() {
    if (!aEliminar) return;
    const id = aEliminar.id;
    startEliminar(async () => {
      const resultado = await eliminar(id);
      if (!resultado.ok) {
        setErrorEliminar(resultado.error);
        return;
      }
      setAEliminar(null);
      router.refresh();
    });
  }

  const asignaciones = aEliminar
    ? (asignacionesPorRol[aEliminar.id] ?? [])
    : [];

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <EncabezadoPanel>{ayuda}</EncabezadoPanel>
        {accionEnTopBar ? null : accionNuevo}
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card">
        {roles.map((rol) => {
          const cantidad = rol.permisos.length;
          return (
            <li
              key={rol.id}
              className="flex items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {rol.fijo ? (
                    <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  ) : null}
                  <span className="font-medium">{rol.nombre}</span>
                  {rol.fijo ? (
                    <span className="text-xs text-muted-foreground">
                      Fijo · todos los permisos · todos los clubes
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Nivel: {textoAlcanceRol(rol.alcance)}
                      {" · "}
                      {cantidad} {cantidad === 1 ? "permiso" : "permisos"}
                    </span>
                  )}
                </div>
                {rol.descripcion && !rol.fijo ? (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {rol.descripcion}
                  </p>
                ) : null}
              </div>
              {!rol.fijo && puedeEditar ? (
                <div className="relative shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9"
                    aria-label={`Acciones de ${rol.nombre}`}
                    onClick={() =>
                      setMenuId((actual) => (actual === rol.id ? null : rol.id))
                    }
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                  {menuId === rol.id ? (
                    <div className="absolute right-0 z-10 mt-1 min-w-36 rounded-lg border border-border bg-popover py-1 shadow-md">
                      <button
                        type="button"
                        className="block w-full px-3 py-1.5 text-left text-sm hover:bg-muted"
                        onClick={() => abrirEditar(rol)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-destructive hover:bg-muted"
                        onClick={() => {
                          setMenuId(null);
                          setErrorEliminar(null);
                          setAEliminar(rol);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                        Eliminar
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {editando ? (
        <FormularioRol
          edicion={editando}
          onClose={() => setEditando(null)}
          crear={crear}
          editar={editar}
        />
      ) : null}

      <DialogoConfirmar
        abierto={Boolean(aEliminar)}
        onCerrar={() => {
          if (eliminando) return;
          setAEliminar(null);
          setErrorEliminar(null);
        }}
        titulo={aEliminar ? `¿Eliminar «${aEliminar.nombre}»?` : "¿Eliminar rol?"}
        accion="Eliminar"
        accionPendiente="Eliminando…"
        pendiente={eliminando}
        error={errorEliminar}
        onConfirmar={() => {
          if (asignaciones.length > 0) {
            setErrorEliminar(
              `Este rol tiene ${asignaciones.length} ${
                asignaciones.length === 1
                  ? "asignación activa"
                  : "asignaciones activas"
              }. Revocalas antes de eliminarlo.`,
            );
            return;
          }
          confirmarEliminar();
        }}
      >
        {asignaciones.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p>
              Este rol tiene {asignaciones.length}{" "}
              {asignaciones.length === 1
                ? "asignación activa"
                : "asignaciones activas"}
              . Revocalas antes de eliminarlo.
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
      </DialogoConfirmar>
    </div>
  );
}

function FormularioRol({
  edicion,
  onClose,
  crear,
  editar,
}: {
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
    <Sheet open onOpenChange={(abierto) => !abierto && !guardando && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{esNuevo ? "Nuevo rol" : "Editar rol"}</SheetTitle>
          <SheetDescription>
            Nombre, nivel y permisos del catálogo agrupados por módulo.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-5 px-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="rol-nombre">Nombre</Label>
            <Input
              id="rol-nombre"
              value={nombre}
              maxLength={LARGO_MAXIMO_NOMBRE_ROL}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Coordinador de inferiores"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rol-descripcion">Descripción</Label>
            <Input
              id="rol-descripcion"
              value={descripcion}
              maxLength={LARGO_MAXIMO_DESCRIPCION_ROL}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Visión global de las inferiores"
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Nivel</legend>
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

          <div className="space-y-3">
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
                    <div className="space-y-2 border-t border-border px-3 py-2">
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

        <SheetFooter className="gap-2 border-t border-border px-4 py-3 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            disabled={guardando}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button type="button" disabled={guardando} onClick={guardar}>
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
