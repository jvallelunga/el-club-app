"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  TEXTO_HABILITAR_ACCESO_BLOQUEADO,
  errorSiNoPuedeAsignarEnNivel,
  fechaHoyIso,
  hayRolActivo,
  textoVigenciaAsignacion,
  type ActividadParaRol,
  type AmbitoAsignacion,
  type AsignacionParaFicha,
  type DeporteClubParaRol,
  type DivisionAnioParaRol,
  type JerarquiaAsignacion,
} from "@/dominio/asignacion-roles";
import { fechaCorta } from "@/dominio/personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { AlcanceRol, Rol } from "@/dominio/roles";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";

const BLOQUES: { alcance: AlcanceRol; titulo: string; vacio: string }[] = [
  { alcance: "club", titulo: "Roles del club", vacio: "Todavía no hay roles de club." },
  {
    alcance: "deporte_club",
    titulo: "Roles en un deporte del club",
    vacio: "Todavía no hay roles en un deporte del club.",
  },
  {
    alcance: "actividad",
    titulo: "Roles en una actividad",
    vacio: "Todavía no hay roles en una actividad.",
  },
  {
    alcance: "division_anio",
    titulo: "Roles en división-año",
    vacio: "Todavía no hay roles en una división-año.",
  },
];

export function SeccionRoles({
  emailPersona,
  usuarioId,
  asignaciones,
  roles,
  divisionesAnio,
  deportesClub = [],
  actividades = [],
  anioEnCurso,
  administraElClub = true,
  ambitosConGestion = [],
  jerarquia = { actividades: [], divisionesAnio: [] },
  asignar,
  revocar,
  habilitar,
  revocarAcceso,
}: {
  emailPersona: string | null;
  usuarioId: string | null;
  asignaciones: AsignacionParaFicha[];
  roles: Rol[];
  divisionesAnio: DivisionAnioParaRol[];
  deportesClub?: DeporteClubParaRol[];
  actividades?: ActividadParaRol[];
  anioEnCurso: number;
  administraElClub?: boolean;
  ambitosConGestion?: AmbitoAsignacion[];
  jerarquia?: JerarquiaAsignacion;
  asignar: (formData: FormData) => Promise<ResultadoConId>;
  revocar: (asignacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  habilitar: (formData: FormData) => Promise<ResultadoSimple>;
  revocarAcceso: () => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [asignando, setAsignando] = useState<AlcanceRol | null>(null);
  const [aRevocar, setARevocar] = useState<AsignacionParaFicha | null>(null);
  const [acceso, setAcceso] = useState(false);
  const [errorRevocar, setErrorRevocar] = useState<string | null>(null);
  const [revocando, startRevocar] = useTransition();
  const [revocandoAcceso, startRevocarAcceso] = useTransition();

  const activo = hayRolActivo(asignaciones);

  function puedeAsignar(objetivo: AmbitoAsignacion): boolean {
    return (
      errorSiNoPuedeAsignarEnNivel({
        administraElClub,
        ambitosConGestion,
        objetivo,
        jerarquia,
      }) === null
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {BLOQUES.map((bloque) => {
        const items = asignaciones.filter((a) => a.alcance === bloque.alcance);
        const hayDestino = destinoDisponible({
          alcance: bloque.alcance,
          deportesClub,
          actividades,
          divisionesAnio,
          anioEnCurso,
          puedeAsignar,
        });
        const hayRol = roles.some((r) => r.alcance === bloque.alcance);
        return (
          <BloqueLista
            key={bloque.alcance}
            titulo={bloque.titulo}
            vacio={bloque.vacio}
            items={items}
            anioEnCurso={anioEnCurso}
            puedeAsignar={hayRol && hayDestino}
            onAsignar={() => setAsignando(bloque.alcance)}
            onRevocar={setARevocar}
            puedeRevocar={(item) =>
              puedeAsignar({
                alcance: item.alcance,
                deporteId: item.deporteId,
                actividadId: item.actividadId,
                divisionAnioId: item.divisionAnioId,
              })
            }
          />
        );
      })}

      <section className="flex flex-col gap-4">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Acceso a la app
        </h3>
        {usuarioId ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              {emailPersona ?? "Cuenta vinculada"} · Acceso habilitado
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAcceso(true)}
            >
              Revocar acceso
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">
              {emailPersona ? `${emailPersona} · Sin acceso` : "Sin acceso habilitado"}
            </p>
            <Button
              type="button"
              size="sm"
              disabled={!activo}
              title={!activo ? TEXTO_HABILITAR_ACCESO_BLOQUEADO : undefined}
              onClick={() => setAcceso(true)}
            >
              Habilitar acceso
            </Button>
            {!activo ? (
              <p className="text-xs text-muted-foreground">{TEXTO_HABILITAR_ACCESO_BLOQUEADO}</p>
            ) : null}
          </div>
        )}
      </section>

      {asignando ? (
        <FormularioAsignar
          alcance={asignando}
          roles={roles}
          divisionesAnio={divisionesAnio}
          deportesClub={deportesClub}
          actividades={actividades}
          puedeAsignar={puedeAsignar}
          onCancelar={() => setAsignando(null)}
          onGuardar={async (fd) => {
            const r = await asignar(fd);
            if (r.ok) {
              setAsignando(null);
              router.refresh();
            }
            return r;
          }}
        />
      ) : null}

      <DialogoConfirmar
        abierto={aRevocar !== null}
        onCerrar={() => setARevocar(null)}
        titulo={`¿Revocar ${aRevocar?.nombreRol ?? "este rol"}?`}
        accion="Revocar"
        accionPendiente="Revocando…"
        pendiente={revocando}
        error={errorRevocar}
        onConfirmar={() => {
          if (!aRevocar) return;
          const id = aRevocar.id;
          startRevocar(async () => {
            const fd = new FormData();
            fd.set("baja", fechaHoyIso());
            const r = await revocar(id, fd);
            if (!r.ok) {
              setErrorRevocar(r.error);
              return;
            }
            setARevocar(null);
            setErrorRevocar(null);
            router.refresh();
          });
        }}
      >
        <p>Queda en el historial de la persona con fecha de fin.</p>
      </DialogoConfirmar>

      {usuarioId ? (
        <DialogoConfirmar
          abierto={acceso}
          onCerrar={() => setAcceso(false)}
          titulo="¿Revocar el acceso?"
          accion="Revocar acceso"
          accionPendiente="Revocando…"
          pendiente={revocandoAcceso}
          onConfirmar={() => {
            startRevocarAcceso(async () => {
              const r = await revocarAcceso();
              if (r.ok) {
                setAcceso(false);
                router.refresh();
              }
            });
          }}
        >
          <p>La persona conserva su historial. Se puede volver a habilitar más adelante.</p>
        </DialogoConfirmar>
      ) : acceso ? (
        <FormularioAcceso
          emailInicial={emailPersona ?? ""}
          rolesActivos={asignaciones.filter((a) => textoVigenciaAsignacion(a) === "activo")}
          onCancelar={() => setAcceso(false)}
          onGuardar={async (fd) => {
            const r = await habilitar(fd);
            if (r.ok) {
              setAcceso(false);
              router.refresh();
            }
            return r;
          }}
        />
      ) : null}
    </div>
  );
}

function destinoDisponible(params: {
  alcance: AlcanceRol;
  deportesClub: DeporteClubParaRol[];
  actividades: ActividadParaRol[];
  divisionesAnio: DivisionAnioParaRol[];
  anioEnCurso: number;
  puedeAsignar: (objetivo: AmbitoAsignacion) => boolean;
}): boolean {
  if (params.alcance === "club") {
    return params.puedeAsignar({
      alcance: "club",
      deporteId: null,
      actividadId: null,
      divisionAnioId: null,
    });
  }
  if (params.alcance === "deporte_club") {
    return params.deportesClub.some((d) =>
      params.puedeAsignar({
        alcance: "deporte_club",
        deporteId: d.id,
        actividadId: null,
        divisionAnioId: null,
      }),
    );
  }
  if (params.alcance === "actividad") {
    return params.actividades.some((a) =>
      params.puedeAsignar({
        alcance: "actividad",
        deporteId: null,
        actividadId: a.id,
        divisionAnioId: null,
      }),
    );
  }
  return params.divisionesAnio
    .filter((d) => d.anio >= params.anioEnCurso)
    .some((d) =>
      params.puedeAsignar({
        alcance: "division_anio",
        deporteId: null,
        actividadId: null,
        divisionAnioId: d.id,
      }),
    );
}

function BloqueLista({
  titulo,
  vacio,
  items,
  anioEnCurso,
  puedeAsignar,
  onAsignar,
  onRevocar,
  puedeRevocar,
}: {
  titulo: string;
  vacio: string;
  items: AsignacionParaFicha[];
  anioEnCurso: number;
  puedeAsignar: boolean;
  onAsignar: () => void;
  onRevocar: (item: AsignacionParaFicha) => void;
  puedeRevocar: (item: AsignacionParaFicha) => boolean;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {titulo}
        </h3>
        {puedeAsignar ? (
          <Button type="button" variant="outline" size="sm" onClick={onAsignar}>
            + Asignar rol
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const estado = textoVigenciaAsignacion(item);
            const anioPasado =
              item.etiquetaDivisionAnio?.match(/(\d{4})$/)?.[1] &&
              Number(item.etiquetaDivisionAnio.match(/(\d{4})$/)?.[1]) < anioEnCurso;
            const sePuedeRevocar =
              estado === "activo" && !anioPasado && puedeRevocar(item);
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-border px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium">
                    {item.nombreRol}
                    {item.etiquetaDivisionAnio ? ` · ${item.etiquetaDivisionAnio}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {fechaCorta(item.alta)} →{" "}
                    {item.baja ? fechaCorta(item.baja) : "hoy"}
                    {estado === "revocado" ? " (revocado)" : ""}
                  </p>
                </div>
                {sePuedeRevocar ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onRevocar(item)}
                  >
                    Revocar
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function FormularioAsignar({
  alcance,
  roles,
  divisionesAnio,
  deportesClub,
  actividades,
  puedeAsignar,
  onCancelar,
  onGuardar,
}: {
  alcance: AlcanceRol;
  roles: Rol[];
  divisionesAnio: DivisionAnioParaRol[];
  deportesClub: DeporteClubParaRol[];
  actividades: ActividadParaRol[];
  puedeAsignar: (objetivo: AmbitoAsignacion) => boolean;
  onCancelar: () => void;
  onGuardar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const opciones = roles.filter((r) => r.alcance === alcance);
  const [rolId, setRolId] = useState(opciones[0]?.id ?? "");
  const anioEnCurso = new Date().getFullYear();
  const deportesEditables = useMemo(
    () =>
      deportesClub.filter((d) =>
        puedeAsignar({
          alcance: "deporte_club",
          deporteId: d.id,
          actividadId: null,
          divisionAnioId: null,
        }),
      ),
    [deportesClub, puedeAsignar],
  );
  const actividadesEditables = useMemo(
    () =>
      actividades.filter((a) =>
        puedeAsignar({
          alcance: "actividad",
          deporteId: null,
          actividadId: a.id,
          divisionAnioId: null,
        }),
      ),
    [actividades, puedeAsignar],
  );
  const divisionesEditables = useMemo(
    () =>
      divisionesAnio.filter(
        (d) =>
          d.anio >= anioEnCurso &&
          puedeAsignar({
            alcance: "division_anio",
            deporteId: null,
            actividadId: null,
            divisionAnioId: d.id,
          }),
      ),
    [divisionesAnio, anioEnCurso, puedeAsignar],
  );
  const [deporteId, setDeporteId] = useState(deportesEditables[0]?.id ?? "");
  const [actividadId, setActividadId] = useState(actividadesEditables[0]?.id ?? "");
  const [divisionAnioId, setDivisionAnioId] = useState(divisionesEditables[0]?.id ?? "");
  const [alta, setAlta] = useState(fechaHoyIso());
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("rolId", rolId);
    fd.set("alta", alta);
    if (alcance === "deporte_club") fd.set("deporteId", deporteId);
    if (alcance === "actividad") fd.set("actividadId", actividadId);
    if (alcance === "division_anio") fd.set("divisionAnioId", divisionAnioId);
    start(async () => {
      const r = await onGuardar(fd);
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <p className="text-sm font-medium">Asignar rol</p>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rolId">Rol</Label>
          <select
            id="rolId"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            value={rolId}
            onChange={(e) => setRolId(e.target.value)}
          >
            {opciones.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>
            ))}
          </select>
        </div>
        {alcance === "deporte_club" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="deporteId">Deporte del club</Label>
            <select
              id="deporteId"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={deporteId}
              onChange={(e) => setDeporteId(e.target.value)}
            >
              {deportesEditables.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.etiqueta}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {alcance === "actividad" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="actividadId">Actividad</Label>
            <select
              id="actividadId"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={actividadId}
              onChange={(e) => setActividadId(e.target.value)}
            >
              {actividadesEditables.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.etiqueta}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {alcance === "division_anio" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="divisionAnioId">División-año</Label>
            <select
              id="divisionAnioId"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={divisionAnioId}
              onChange={(e) => setDivisionAnioId(e.target.value)}
            >
              {divisionesEditables.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.etiqueta}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="alta">Desde</Label>
          <Input
            id="alta"
            type="date"
            value={alta}
            onChange={(e) => setAlta(e.target.value)}
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pendiente || !rolId}>
            {pendiente ? "Asignando…" : "Asignar"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function FormularioAcceso({
  emailInicial,
  rolesActivos,
  onCancelar,
  onGuardar,
}: {
  emailInicial: string;
  rolesActivos: AsignacionParaFicha[];
  onCancelar: () => void;
  onGuardar: (formData: FormData) => Promise<ResultadoSimple>;
}) {
  const [email, setEmail] = useState(emailInicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("email", email);
    start(async () => {
      const r = await onGuardar(fd);
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <p className="text-sm font-medium">Habilitar acceso</p>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email-acceso">Email</Label>
          <Input
            id="email-acceso"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Podrá entrar con:{" "}
          {rolesActivos.map((r) => r.nombreRol).join(", ") || "sus roles activos"}
        </p>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pendiente}>
            {pendiente ? "Habilitando…" : "Habilitar"}
          </Button>
        </div>
      </div>
    </form>
  );
}
