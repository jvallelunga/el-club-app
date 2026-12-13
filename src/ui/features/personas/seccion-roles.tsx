"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  TEXTO_HABILITAR_ACCESO_BLOQUEADO,
  fechaHoyIso,
  hayRolActivo,
  textoVigenciaAsignacion,
  type AsignacionParaFicha,
  type DivisionAnioParaRol,
} from "@/dominio/asignacion-roles";
import { fechaCorta } from "@/dominio/personas";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import type { Rol } from "@/dominio/roles";
import { DialogoConfirmar } from "@/ui/compartidos/dialogo-confirmar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
export function SeccionRoles({
  emailPersona,
  usuarioId,
  asignaciones,
  roles,
  divisionesAnio,
  anioEnCurso,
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
  anioEnCurso: number;
  asignar: (formData: FormData) => Promise<ResultadoConId>;
  revocar: (asignacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  habilitar: (formData: FormData) => Promise<ResultadoSimple>;
  revocarAcceso: () => Promise<ResultadoSimple>;
}) {
  const router = useRouter();
  const [asignando, setAsignando] = useState<"club" | "division_anio" | null>(null);
  const [aRevocar, setARevocar] = useState<AsignacionParaFicha | null>(null);
  const [acceso, setAcceso] = useState(false);
  const [errorRevocar, setErrorRevocar] = useState<string | null>(null);
  const [revocando, startRevocar] = useTransition();
  const [revocandoAcceso, startRevocarAcceso] = useTransition();

  const club = asignaciones.filter((a) => a.alcance === "club");
  const division = asignaciones.filter((a) => a.alcance === "division_anio");
  const activo = hayRolActivo(asignaciones);

  return (
    <div className="flex flex-col gap-5">
      <BloqueLista
        titulo="Roles del club"
        vacio="Todavía no hay roles de club."
        items={club}
        anioEnCurso={anioEnCurso}
        onAsignar={() => setAsignando("club")}
        onRevocar={setARevocar}
      />
      <BloqueLista
        titulo="Roles en división-año"
        vacio="Todavía no hay roles en una división-año."
        items={division}
        anioEnCurso={anioEnCurso}
        onAsignar={() => setAsignando("division_anio")}
        onRevocar={setARevocar}
      />

      <section>
        <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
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

function BloqueLista({
  titulo,
  vacio,
  items,
  anioEnCurso,
  onAsignar,
  onRevocar,
}: {
  titulo: string;
  vacio: string;
  items: AsignacionParaFicha[];
  anioEnCurso: number;
  onAsignar: () => void;
  onRevocar: (item: AsignacionParaFicha) => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {titulo}
        </h3>
        <Button type="button" variant="outline" size="sm" onClick={onAsignar}>
          + Asignar rol
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const estado = textoVigenciaAsignacion(item);
            const anioPasado =
              item.etiquetaDivisionAnio?.match(/(\d{4})$/)?.[1] &&
              Number(item.etiquetaDivisionAnio.match(/(\d{4})$/)?.[1]) < anioEnCurso;
            const sePuedeRevocar = estado === "activo" && !anioPasado;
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
  onCancelar,
  onGuardar,
}: {
  alcance: "club" | "division_anio";
  roles: Rol[];
  divisionesAnio: DivisionAnioParaRol[];
  onCancelar: () => void;
  onGuardar: (formData: FormData) => Promise<ResultadoConId>;
}) {
  const opciones = roles.filter((r) => r.alcance === alcance);
  const [rolId, setRolId] = useState(opciones[0]?.id ?? "");
  const [divisionAnioId, setDivisionAnioId] = useState(divisionesAnio[0]?.id ?? "");
  const [alta, setAlta] = useState(fechaHoyIso());
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const anioEnCurso = new Date().getFullYear();
  const divisionesEditables = useMemo(
    () => divisionesAnio.filter((d) => d.anio >= anioEnCurso),
    [divisionesAnio, anioEnCurso],
  );

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("rolId", rolId);
    fd.set("alta", alta);
    if (alcance === "division_anio") fd.set("divisionAnioId", divisionAnioId);
    start(async () => {
      const r = await onGuardar(fd);
      if (!r.ok) setError(r.error);
    });
  }

  return (
    <form onSubmit={enviar} className="rounded-xl border border-border p-4">
      <p className="mb-3 text-sm font-medium">Asignar rol</p>
      <div className="flex flex-col gap-3">
        <div>
          <Label htmlFor="rolId">Rol</Label>
          <select
            id="rolId"
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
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
        {alcance === "division_anio" ? (
          <div>
            <Label htmlFor="divisionAnioId">División-año</Label>
            <select
              id="divisionAnioId"
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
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
        <div>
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
    <form onSubmit={enviar} className="rounded-xl border border-border p-4">
      <p className="mb-3 text-sm font-medium">Habilitar acceso</p>
      <div className="flex flex-col gap-3">
        <div>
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
