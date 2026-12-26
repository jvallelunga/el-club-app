"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, UserMinus } from "lucide-react";
import type { ResultadoConId, ResultadoSimple } from "@/dominio/resultado";
import { FOTO_ACCEPT, inicialesDePersona } from "@/dominio/personas";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA } from "@/dominio/archivado";
import {
  MENSAJE_STAFF_SOLO_LECTURA,
  TEXTO_STAFF_VACIO,
  accionesStaffDelAnio,
} from "@/dominio/staff-anio";
import type { Rol } from "@/dominio/roles";
import {
  PUESTOS_STAFF,
  textoCantidadStaff,
  validarArchivoFotoStaff,
  validarFichaStaff,
  type FichaStaffInput,
  type IntegranteStaff,
  type PersonaReferencia,
} from "@/dominio/staff";
import { useCambios, useConfirmarSalida } from "@/ui/compartidos/cambios-sin-guardar";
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

const FICHA_VACIA: FichaStaffInput = {
  nombre: "",
  apellido: "",
  documento: "",
  nacimiento: "",
  sexo: "",
  email: "",
  telefono: "",
};

function FotoMini({
  nombre,
  apellido,
  fotoUrl,
  noSePudoMostrar,
}: {
  nombre: string;
  apellido: string;
  fotoUrl: string | null;
  noSePudoMostrar: boolean;
}) {
  if (fotoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={fotoUrl} alt="" className="size-8 rounded-full object-cover" />
    );
  }
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
        {inicialesDePersona(nombre, apellido)}
      </span>
      {noSePudoMostrar ? (
        <span className="max-w-20 text-xs leading-tight text-muted-foreground">
          Sin foto
        </span>
      ) : null}
    </span>
  );
}

/**
 * Staff de una división-año: listar, asignar, traer del año anterior, editar
 * ficha propia y quitar el puesto (#124). Un año pasado es solo lectura y
 * nadie se marca «en conflicto».
 */
export function StaffDeLaDivision({
  nombreDivision,
  anio,
  anioEnCurso,
  archivado = false,
  integrantes,
  personas,
  documentosPersonas,
  asignar,
  quitar,
  editarFicha,
  traerStaff,
  rolesDivisionAnio = [],
}: {
  nombreDivision: string;
  /** Si viene, el staff es de esa división-año. */
  anio?: number;
  anioEnCurso?: number;
  /** Deporte o división archivados: ni el año en curso se edita. */
  archivado?: boolean;
  integrantes: IntegranteStaff[];
  personas: PersonaReferencia[];
  /** Documentos de Personas del club (para validar en cliente). */
  documentosPersonas: readonly string[];
  asignar: (formData: FormData) => Promise<ResultadoConId>;
  quitar: (asignacionId: string) => Promise<ResultadoSimple>;
  editarFicha: (
    personaId: string,
    formData: FormData,
  ) => Promise<ResultadoSimple>;
  traerStaff?: () => Promise<ResultadoSimple>;
  rolesDivisionAnio?: Rol[];
}) {
  const router = useRouter();
  const confirmarSalida = useConfirmarSalida();
  const [asignando, setAsignando] = useState(false);
  const [editando, setEditando] = useState<IntegranteStaff | null>(null);
  const [aQuitar, setAQuitar] = useState<IntegranteStaff | null>(null);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const [errorTraer, setErrorTraer] = useState<string | null>(null);
  const [quitando, startQuitar] = useTransition();
  const [trayendo, startTraer] = useTransition();
  const acciones = archivado
    ? { soloLectura: true, puedeAsignar: false, puedeQuitar: false, puedeTraer: false }
    : anio === undefined
      ? { soloLectura: false, puedeAsignar: true, puedeQuitar: true, puedeTraer: false }
      : accionesStaffDelAnio(anio, anioEnCurso ?? anio);

  function traer() {
    if (!traerStaff || trayendo) return;
    setErrorTraer(null);
    startTraer(async () => {
      const resultado = await traerStaff();
      if (!resultado.ok) {
        setErrorTraer(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  function confirmarQuitar() {
    if (!aQuitar) return;
    const id = aQuitar.id;
    startQuitar(async () => {
      const resultado = await quitar(id);
      if (!resultado.ok) {
        setErrorQuitar(resultado.error);
        return;
      }
      setAQuitar(null);
      router.refresh();
    });
  }

  return (
    <div
      className={
        anio === undefined
          ? "flex flex-col gap-4 border-t border-border pt-4"
          : "flex flex-col gap-4 pt-4"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          Staff{anio !== undefined ? ` ${anio}` : ""} · {textoCantidadStaff(integrantes.length)}
        </p>
        <div className="flex flex-wrap gap-2">
          {acciones.puedeTraer && traerStaff ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={trayendo}
              onClick={traer}
            >
              {trayendo ? "Trayendo…" : "Traer staff del año anterior"}
            </Button>
          ) : null}
          {acciones.puedeAsignar ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              onClick={() => setAsignando(true)}
            >
              <Plus className="size-3.5" />
              Asignar
            </Button>
          ) : null}
        </div>
      </div>

      {acciones.soloLectura ? (
        <p className="text-xs text-muted-foreground" role="status">
          {archivado ? MENSAJE_ARCHIVADO_SOLO_LECTURA : MENSAJE_STAFF_SOLO_LECTURA}
        </p>
      ) : null}
      {errorTraer ? (
        <p className="text-xs text-destructive" role="alert">
          {errorTraer}
        </p>
      ) : null}

      {integrantes.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {anio !== undefined ? TEXTO_STAFF_VACIO : `Todavía no hay staff en ${nombreDivision}.`}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {integrantes.map((integrante) => (
            <li
              key={integrante.id}
              className="flex items-center gap-2 rounded-lg bg-muted/40 px-2 py-1.5"
            >
              <FotoMini
                nombre={integrante.nombre}
                apellido={integrante.apellido}
                fotoUrl={integrante.fotoUrl}
                noSePudoMostrar={integrante.fotoNoSePudoMostrar}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {integrante.apellido}, {integrante.nombre}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {integrante.nombreRol}
                  {integrante.desde ? ` · desde ${integrante.desde.slice(8, 10)}/${integrante.desde.slice(5, 7)}` : ""}
                </p>
              </div>
              {acciones.puedeQuitar && integrante.personaId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label={`Editar ficha de ${integrante.nombre}`}
                  onClick={() => setEditando(integrante)}
                >
                  <Pencil className="size-3.5" />
                </Button>
              ) : null}
              {acciones.puedeQuitar ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label={`Quitar a ${integrante.nombre}`}
                  onClick={() => {
                    setErrorQuitar(null);
                    setAQuitar(integrante);
                  }}
                >
                  <UserMinus className="size-3.5" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={asignando} onOpenChange={(abierto) => !abierto && setAsignando(false)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {asignando ? (
            <FormularioAsignarStaff
              nombreDivision={nombreDivision}
              personas={personas}
              documentosPersonas={personas.map((s) => s.documento)}
              rolesDivisionAnio={rolesDivisionAnio}
              asignar={asignar}
              onListo={() => {
                setAsignando(false);
                router.refresh();
              }}
              onCancelar={() => setAsignando(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet
        open={editando !== null}
        onOpenChange={(abierto) => !abierto && confirmarSalida(() => setEditando(null))}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          {editando?.personaId ? (
            <FormularioEditarFicha
              key={editando.personaId}
              integrante={editando}
              documentosPersonas={personas.map((s) => s.documento)}
              guardar={(formData) => editarFicha(editando.personaId, formData)}
              onListo={() => {
                setEditando(null);
                router.refresh();
              }}
              onCancelar={() => confirmarSalida(() => setEditando(null))}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <DialogoConfirmar
        abierto={aQuitar !== null}
        onCerrar={() => setAQuitar(null)}
        titulo={`¿Quitar a ${aQuitar ? `${aQuitar.nombre} ${aQuitar.apellido}` : ""}?`}
        accion="Quitar"
        accionPendiente="Quitando…"
        pendiente={quitando}
        error={errorQuitar}
        onConfirmar={confirmarQuitar}
      >
        <p>
          Se saca el rol de {aQuitar ? aQuitar.nombreRol : ""} en{" "}
          {nombreDivision}. La persona no se borra del club.
        </p>
      </DialogoConfirmar>
    </div>
  );
}

function FormularioAsignarStaff({
  nombreDivision,
  personas,
  documentosPersonas,
  rolesDivisionAnio,
  asignar,
  onListo,
  onCancelar,
}: {
  nombreDivision: string;
  personas: PersonaReferencia[];
  documentosPersonas: readonly string[];
  rolesDivisionAnio: Rol[];
  asignar: (formData: FormData) => Promise<ResultadoConId>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [modo, setModo] = useState<"persona" | "ficha">("persona");
  const [puesto, setPuesto] = useState(PUESTOS_STAFF[0].clave);
  const [rolId, setRolId] = useState(rolesDivisionAnio[0]?.id ?? "");
  const [personaId, setPersonaId] = useState(personas[0]?.id ?? "");
  const [ficha, setFicha] = useState<FichaStaffInput>(FICHA_VACIA);
  const [foto, setFoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(false);
  const [pendiente, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const erroresFicha = intento
    ? validarFichaStaff(ficha, { documentosPersonas })
    : {};

  function elegirFoto(archivo: File | undefined) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    if (!archivo) {
      setFoto(null);
      setPreview(null);
      setErrorFoto(null);
      return;
    }
    const mensaje = validarArchivoFotoStaff(archivo.type, archivo.size);
    if (mensaje) {
      setFoto(null);
      setPreview(null);
      setErrorFoto(mensaje);
      return;
    }
    const url = URL.createObjectURL(archivo);
    previewRef.current = url;
    setFoto(archivo);
    setPreview(url);
    setErrorFoto(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setIntento(true);
    setError(null);

    if (modo === "ficha") {
      const errores = validarFichaStaff(ficha, { documentosPersonas });
      if (errores.documento?.includes("persona")) {
        const persona = personas.find((s) => s.documento.trim() === ficha.documento.trim());
        if (persona) {
          setModo("persona");
          setPersonaId(persona.id);
          setError(
            `Hay una persona con el documento ${ficha.documento.trim()}. Elegila en la lista.`,
          );
          return;
        }
      }
      if (Object.values(errores).some(Boolean)) return;
    } else if (!personaId) {
      setError("Elegí una persona del club.");
      return;
    }

    const formData = new FormData();
    formData.set("modo", modo);
    formData.set("puesto", puesto);
    if (rolId) formData.set("rolId", rolId);
    if (modo === "persona") {
      formData.set("personaId", personaId);
    } else {
      formData.set("nombre", ficha.nombre);
      formData.set("apellido", ficha.apellido);
      formData.set("documento", ficha.documento);
      formData.set("nacimiento", ficha.nacimiento);
      formData.set("sexo", ficha.sexo);
      formData.set("email", ficha.email);
      formData.set("telefono", ficha.telefono);
      if (foto) formData.set("foto", foto);
    }

    startTransition(async () => {
      const resultado = await asignar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Asignar staff</SheetTitle>
        <SheetDescription>
          A {nombreDivision}. Puede ser una persona del club o alguien con ficha propia.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-puesto">Rol</Label>
          {rolesDivisionAnio.length > 0 ? (
            <select
              id="staff-puesto"
              value={rolId}
              onChange={(e) => setRolId(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {rolesDivisionAnio.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          ) : (
            <select
              id="staff-puesto"
              value={puesto}
              onChange={(e) => setPuesto(e.target.value as typeof puesto)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            >
              {PUESTOS_STAFF.map((p) => (
                <option key={p.clave} value={p.clave}>
                  {p.nombre}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant={modo === "persona" ? "default" : "outline"}
            size="sm"
            onClick={() => setModo("persona")}
          >
            Persona del club
          </Button>
          <Button
            type="button"
            variant={modo === "ficha" ? "default" : "outline"}
            size="sm"
            onClick={() => setModo("ficha")}
          >
            Ficha nueva
          </Button>
        </div>

        {modo === "persona" ? (
          personas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay personas cargadas. Cargá Personas o usá una ficha propia.
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="staff-persona">Persona</Label>
              <select
                id="staff-persona"
                value={personaId}
                onChange={(e) => setPersonaId(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                {personas.map((persona) => (
                  <option key={persona.id} value={persona.id}>
                    {persona.apellido}, {persona.nombre} · {persona.documento}
                  </option>
                ))}
              </select>
            </div>
          )
        ) : (
          <CamposFicha
            ficha={ficha}
            onChange={setFicha}
            errores={erroresFicha}
            preview={preview}
            errorFoto={errorFoto}
            onFoto={elegirFoto}
          />
        )}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          type="submit"
          disabled={
            pendiente ||
            (modo === "persona" && (!personaId || personas.length === 0))
          }
        >
          {pendiente ? "Asignando…" : "Asignar"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function FormularioEditarFicha({
  integrante,
  documentosPersonas,
  guardar,
  onListo,
  onCancelar,
}: {
  integrante: IntegranteStaff;
  documentosPersonas: readonly string[];
  guardar: (formData: FormData) => Promise<ResultadoSimple>;
  onListo: () => void;
  onCancelar: () => void;
}) {
  const [ficha, setFicha] = useState<FichaStaffInput>({
    nombre: integrante.nombre,
    apellido: integrante.apellido,
    documento: integrante.documento,
    nacimiento: integrante.nacimiento.slice(0, 10),
    sexo: integrante.sexo,
    email: integrante.email ?? "",
    telefono: integrante.telefono ?? "",
  });
  const [foto, setFoto] = useState<File | null>(null);
  const [quitarFoto, setQuitarFoto] = useState(false);
  const [preview, setPreview] = useState<string | null>(integrante.fotoUrl);
  const previewRef = useRef<string | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(false);
  const [pendiente, startTransition] = useTransition();

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const { hayCambios } = useCambios({ ficha, foto, quitarFoto }, { activo: !pendiente });

  const errores = intento
    ? validarFichaStaff(ficha, {
        documentosPersonas,
        documentoActual: integrante.documento,
      })
    : {};

  function elegirFoto(archivo: File | undefined) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    if (!archivo) {
      setFoto(null);
      setPreview(quitarFoto ? null : integrante.fotoUrl);
      setErrorFoto(null);
      return;
    }
    const mensaje = validarArchivoFotoStaff(archivo.type, archivo.size);
    if (mensaje) {
      setErrorFoto(mensaje);
      return;
    }
    const url = URL.createObjectURL(archivo);
    previewRef.current = url;
    setFoto(archivo);
    setPreview(url);
    setQuitarFoto(false);
    setErrorFoto(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    setIntento(true);
    setError(null);
    const errs = validarFichaStaff(ficha, {
      documentosPersonas,
      documentoActual: integrante.documento,
    });
    if (Object.values(errs).some(Boolean)) return;

    const formData = new FormData();
    formData.set("nombre", ficha.nombre);
    formData.set("apellido", ficha.apellido);
    formData.set("documento", ficha.documento);
    formData.set("nacimiento", ficha.nacimiento);
    formData.set("sexo", ficha.sexo);
    formData.set("email", ficha.email);
    formData.set("telefono", ficha.telefono);
    if (foto) formData.set("foto", foto);
    if (quitarFoto) formData.set("quitarFoto", "1");

    startTransition(async () => {
      const resultado = await guardar(formData);
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      onListo();
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Editar ficha</SheetTitle>
        <SheetDescription>
          {integrante.apellido}, {integrante.nombre}. Solo las fichas propias se
          pueden editar.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4">
        <CamposFicha
          ficha={ficha}
          onChange={setFicha}
          errores={errores}
          preview={preview}
          errorFoto={errorFoto}
          onFoto={elegirFoto}
          fotoActual={!quitarFoto && !foto ? integrante.fotoUrl : null}
          onQuitarFoto={() => {
            setQuitarFoto(true);
            setFoto(null);
            setPreview(null);
          }}
        />
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end border-t border-border">
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente || !hayCambios}>
          {pendiente ? "Guardando…" : "Guardar cambios"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function CamposFicha({
  ficha,
  onChange,
  errores,
  preview,
  errorFoto,
  onFoto,
  fotoActual,
  onQuitarFoto,
}: {
  ficha: FichaStaffInput;
  onChange: (ficha: FichaStaffInput) => void;
  errores: ReturnType<typeof validarFichaStaff>;
  preview: string | null;
  errorFoto: string | null;
  onFoto: (archivo: File | undefined) => void;
  fotoActual?: string | null;
  onQuitarFoto?: () => void;
}) {
  function campo<K extends keyof FichaStaffInput>(clave: K, valor: FichaStaffInput[K]) {
    onChange({ ...ficha, [clave]: valor });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-nombre">Nombre</Label>
          <Input
            id="staff-nombre"
            value={ficha.nombre}
            onChange={(e) => campo("nombre", e.target.value)}
            aria-invalid={Boolean(errores.nombre)}
          />
          {errores.nombre ? (
            <p className="text-xs text-destructive">{errores.nombre}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-apellido">Apellido</Label>
          <Input
            id="staff-apellido"
            value={ficha.apellido}
            onChange={(e) => campo("apellido", e.target.value)}
            aria-invalid={Boolean(errores.apellido)}
          />
          {errores.apellido ? (
            <p className="text-xs text-destructive">{errores.apellido}</p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-documento">Documento</Label>
          <Input
            id="staff-documento"
            value={ficha.documento}
            onChange={(e) => campo("documento", e.target.value)}
            aria-invalid={Boolean(errores.documento)}
          />
          {errores.documento ? (
            <p className="text-xs text-destructive">{errores.documento}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-nacimiento">Nacimiento</Label>
          <Input
            id="staff-nacimiento"
            type="date"
            value={ficha.nacimiento}
            onChange={(e) => campo("nacimiento", e.target.value)}
            aria-invalid={Boolean(errores.nacimiento)}
          />
          {errores.nacimiento ? (
            <p className="text-xs text-destructive">{errores.nacimiento}</p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="staff-sexo">Sexo</Label>
        <select
          id="staff-sexo"
          value={ficha.sexo}
          onChange={(e) =>
            campo(
              "sexo",
              e.target.value === "M" || e.target.value === "F" ? e.target.value : "",
            )
          }
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          aria-invalid={Boolean(errores.sexo)}
        >
          <option value="">Elegí…</option>
          <option value="M">Masculino</option>
          <option value="F">Femenino</option>
        </select>
        {errores.sexo ? (
          <p className="text-xs text-destructive">{errores.sexo}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-email">Email (opcional)</Label>
          <Input
            id="staff-email"
            type="email"
            value={ficha.email}
            onChange={(e) => campo("email", e.target.value)}
            aria-invalid={Boolean(errores.email)}
          />
          {errores.email ? (
            <p className="text-xs text-destructive">{errores.email}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="staff-telefono">Teléfono (opcional)</Label>
          <Input
            id="staff-telefono"
            value={ficha.telefono}
            onChange={(e) => campo("telefono", e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="staff-foto">Foto (opcional)</Label>
        <div className="flex items-center gap-3">
          {preview || fotoActual ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview ?? fotoActual ?? ""}
              alt=""
              className="size-12 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-12 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
              {inicialesDePersona(ficha.nombre, ficha.apellido)}
            </span>
          )}
          <Input
            id="staff-foto"
            type="file"
            accept={FOTO_ACCEPT}
            onChange={(e) => onFoto(e.target.files?.[0])}
            className="text-sm"
          />
        </div>
        {onQuitarFoto && (preview || fotoActual) ? (
          <button
            type="button"
            className="self-start text-xs text-muted-foreground underline"
            onClick={onQuitarFoto}
          >
            Quitar foto
          </button>
        ) : null}
        {errorFoto ? <p className="text-xs text-destructive">{errorFoto}</p> : null}
      </div>
    </div>
  );
}
