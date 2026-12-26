"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  etiquetaEstadoInvitacion,
  puedeAceptarInvitacion,
  puedeCambiarNombreVisible,
  puedeRetirarInvitacion,
  puedeSacarEquipo,
  type ClubParaInvitar,
  type DivisionAnioParaTorneo,
  type InvitacionEnTabla,
  type JugadorMarcadoTorneo,
  type RivalEnTorneo,
  type RivalParaSumar,
} from "@/dominio/invitacion-torneo";
import type { ResultadoSimple } from "@/dominio/resultado";
import { clubNoAfiliadoEditablePor } from "@/dominio/rival-externo";
import { Badge } from "@/ui/nativos/badge";
import { useCambiosDeFormulario } from "@/ui/compartidos/cambios-sin-guardar";
import { Button } from "@/ui/nativos/button";
import { Input } from "@/ui/nativos/input";
import { Label } from "@/ui/nativos/label";
import { Select } from "@/ui/nativos/select";
import { FormularioRivalExterno } from "./formulario-rival-externo";

export function TablaParticipantesTorneo({
  esCreador,
  clubId,
  puedeGestionar,
  soloLectura,
  invitaciones,
  rivales,
  clubes,
  divisionesPorClub,
  rivalesDisponibles,
  planteles,
  idsConPartido,
  invitar,
  retirar,
  aceptar,
  rechazar,
  renombrar,
  sacarEquipo,
  sumarRival,
  sacarRival,
  crearClubNoAfiliado,
  rutaClubNoAfiliado,
}: {
  esCreador: boolean;
  clubId: string | null;
  puedeGestionar: boolean;
  soloLectura: boolean;
  invitaciones: readonly InvitacionEnTabla[];
  rivales: readonly RivalEnTorneo[];
  clubes: readonly ClubParaInvitar[];
  divisionesPorClub: Record<string, DivisionAnioParaTorneo[]>;
  rivalesDisponibles: readonly RivalParaSumar[];
  planteles: Record<string, JugadorMarcadoTorneo[]>;
  idsConPartido: readonly string[];
  invitar: (formData: FormData) => Promise<ResultadoSimple>;
  retirar: (invitacionId: string) => Promise<ResultadoSimple>;
  aceptar: (invitacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  rechazar: (invitacionId: string) => Promise<ResultadoSimple>;
  renombrar: (invitacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  sacarEquipo: (invitacionId: string) => Promise<ResultadoSimple>;
  sumarRival: (formData: FormData) => Promise<ResultadoSimple>;
  sacarRival: (participanteId: string) => Promise<ResultadoSimple>;
  crearClubNoAfiliado?: (formData: FormData) => Promise<ResultadoSimple>;
  /** Prefijo de la ficha. El link es `${rutaClubNoAfiliado}/${rivalId}`. */
  rutaClubNoAfiliado?: string;
}) {
  const [creandoClub, setCreandoClub] = useState(false);
  const router = useRouter();
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [clubElegido, setClubElegido] = useState(clubes[0]?.id ?? "");
  const visibles = esCreador
    ? invitaciones
    : invitaciones.filter((item) => item.clubId === clubId);
  const divisionesDelElegido = divisionesPorClub[clubElegido] ?? [];
  const aceptadasPropias = useMemo(
    () =>
      visibles.filter(
        (item) => item.clubId === clubId && item.estado === "aceptada",
      ),
    [visibles, clubId],
  );

  function correr(accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) {
    setError(null);
    startTransition(async () => {
      const resultado = await accion();
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      alGuardar?.();
      router.refresh();
    });
  }

  const edita = puedeGestionar && !soloLectura;

  return (
    <div className="flex w-full flex-col gap-4">
      {esCreador && edita ? (
        <div className="flex flex-col gap-4 rounded-md border border-border p-4">
          <form
            className="flex flex-col gap-4"
            onSubmit={(evento) => {
              evento.preventDefault();
              const form = new FormData(evento.currentTarget);
              correr(() => invitar(form));
            }}
          >
            <h2 className="text-sm font-medium">Invitar a un club</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="club-invitar">Club</Label>
                <Select
                  id="club-invitar"
                  name="clubId"
                  value={clubElegido}
                  onChange={(evento) => setClubElegido(evento.target.value)}
                >
                  {clubes.map((club) => (
                    <option key={club.id} value={club.id}>
                      {club.nombre}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nombre-invitar">Nombre visible</Label>
                <Input
                  id="nombre-invitar"
                  name="nombreVisible"
                  placeholder="Los Cardos A"
                />
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Divisiones-año de ese club en este deporte y este año:{" "}
              {divisionesDelElegido.length === 0
                ? "ninguna."
                : `${divisionesDelElegido.map((item) => item.nombre).join(", ")}.`}{" "}
              El plantel no se muestra.
            </p>
            <Button type="submit" className="w-fit" disabled={pendiente || clubes.length === 0}>
              Enviar invitación
            </Button>
          </form>
          <form
            className="flex flex-col gap-1.5 border-t border-border pt-4"
            onSubmit={(evento) => {
              evento.preventDefault();
              correr(() => sumarRival(new FormData(evento.currentTarget)));
            }}
          >
            <Label htmlFor="rival-sumar">Sumar un club no afiliado</Label>
            <div className="flex flex-wrap gap-2">
              <Select id="rival-sumar" name="rivalId" className="max-w-xs" defaultValue="">
                <option value="" disabled>
                  Elegí un club
                </option>
                {rivalesDisponibles.map((rival) => (
                  <option key={rival.id} value={rival.id}>
                    {rival.nombre}
                  </option>
                ))}
              </Select>
              <Button
                type="submit"
                variant="outline"
                disabled={pendiente || rivalesDisponibles.length === 0}
              >
                Sumar
              </Button>
            </div>
          </form>
          {crearClubNoAfiliado ? (
            <div className="flex flex-col gap-4 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => setCreandoClub((valor) => !valor)}
              >
                {creandoClub ? "Cancelar" : "Crear un club no afiliado"}
              </Button>
              {creandoClub ? (
                <FormularioRivalExterno
                  puedeEditar
                  volverHref=""
                  textoGuardar="Crear y sumar al torneo"
                  guardar={async (formData) => {
                    const resultado = await crearClubNoAfiliado(formData);
                    if (resultado.ok) setCreandoClub(false);
                    return resultado;
                  }}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {visibles.length === 0 && (!esCreador || rivales.length === 0) ? (
        <p className="text-sm text-muted-foreground">Todavía no hay equipos.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Nombre visible</th>
                <th className="px-3 py-2 font-medium">Club</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2 font-medium">División-año</th>
                <th className="px-3 py-2 font-medium">Acción</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((item) => (
                <tr key={item.id} className="border-t border-border align-top">
                  <td className="px-3 py-2">{item.nombreVisible}</td>
                  <td className="px-3 py-2">{item.clubNombre}</td>
                  <td className="px-3 py-2">
                    <Badge variant="outline">{etiquetaEstadoInvitacion(item.estado)}</Badge>
                  </td>
                  <td className="px-3 py-2">{item.divisionNombre ?? "—"}</td>
                  <td className="px-3 py-2">
                    <AccionesInvitacion
                      item={item}
                      esCreador={esCreador}
                      esSuClub={item.clubId === clubId}
                      edita={edita}
                      pendiente={pendiente}
                      divisiones={divisionesPorClub[item.clubId] ?? []}
                      retirar={retirar}
                      aceptar={aceptar}
                      rechazar={rechazar}
                      renombrar={renombrar}
                      sacarEquipo={sacarEquipo}
                      tienePartidos={idsConPartido.includes(item.id)}
                      correr={correr}
                    />
                  </td>
                </tr>
              ))}
              {esCreador
                ? rivales.map((rival) => (
                    <tr key={rival.id} className="border-t border-border">
                      <td className="px-3 py-2">{rival.nombre}</td>
                      <td className="px-3 py-2">Club no afiliado</td>
                      <td className="px-3 py-2">
                        <Badge variant="outline">En el torneo</Badge>
                      </td>
                      <td className="px-3 py-2">—</td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-2">
                          {rutaClubNoAfiliado &&
                          clubNoAfiliadoEditablePor(rival, {
                            esSuperAdmin: false,
                            clubId,
                          }) ? (
                            <Button asChild variant="outline">
                              <Link href={`${rutaClubNoAfiliado}/${rival.rivalId}`}>Editar</Link>
                            </Button>
                          ) : null}
                          {edita && !idsConPartido.includes(rival.id) ? (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={pendiente}
                              onClick={() => correr(() => sacarRival(rival.id))}
                            >
                              Sacar
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>
      )}

      {aceptadasPropias.map((item) => (
        <PlantelMarcado
          key={item.id}
          nombre={item.nombreVisible}
          division={item.divisionNombre}
          jugadores={planteles[item.id] ?? []}
        />
      ))}
    </div>
  );
}

function AccionesInvitacion({
  item,
  esCreador,
  esSuClub,
  edita,
  pendiente,
  divisiones,
  retirar,
  aceptar,
  rechazar,
  renombrar,
  sacarEquipo,
  tienePartidos,
  correr,
}: {
  item: InvitacionEnTabla;
  esCreador: boolean;
  esSuClub: boolean;
  edita: boolean;
  pendiente: boolean;
  divisiones: readonly DivisionAnioParaTorneo[];
  retirar: (invitacionId: string) => Promise<ResultadoSimple>;
  aceptar: (invitacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  rechazar: (invitacionId: string) => Promise<ResultadoSimple>;
  renombrar: (invitacionId: string, formData: FormData) => Promise<ResultadoSimple>;
  sacarEquipo: (invitacionId: string) => Promise<ResultadoSimple>;
  tienePartidos: boolean;
  correr: (accion: () => Promise<ResultadoSimple>, alGuardar?: () => void) => void;
}) {
  const rol = esCreador ? "creador" : "club";
  const puedeRenombrar =
    edita &&
    puedeCambiarNombreVisible(rol, item.estado) &&
    (esCreador || esSuClub);

  return (
    <div className="flex flex-col gap-2">
      {puedeRenombrar ? (
        <FormularioNombreVisible
          nombreVisible={item.nombreVisible}
          pendiente={pendiente}
          guardar={(form, alGuardar) => correr(() => renombrar(item.id, form), alGuardar)}
        />
      ) : null}
      {edita && esCreador && puedeRetirarInvitacion(item.estado) ? (
        <Button
          type="button"
          variant="outline"
          disabled={pendiente}
          onClick={() => correr(() => retirar(item.id))}
        >
          Retirar
        </Button>
      ) : null}
      {edita && esSuClub && puedeAceptarInvitacion(item.estado) ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(evento) => {
            evento.preventDefault();
            correr(() => aceptar(item.id, new FormData(evento.currentTarget)));
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`division-${item.id}`}>División-año</Label>
            <Select
              id={`division-${item.id}`}
              name="divisionAnioId"
              defaultValue={divisiones[0]?.id ?? ""}
              required
            >
              {divisiones.map((division) => (
                <option key={division.id} value={division.id}>
                  {division.nombre}
                </option>
              ))}
            </Select>
            <p className="text-sm text-muted-foreground">
              Se puede anotar aunque todavía nadie del plantel cumpla la condición.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pendiente || divisiones.length === 0}>
              Aceptar
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pendiente}
              onClick={() => correr(() => rechazar(item.id))}
            >
              Rechazar
            </Button>
          </div>
        </form>
      ) : null}
      {edita &&
      (esCreador || esSuClub) &&
      puedeSacarEquipo(item.estado, tienePartidos) ? (
        <Button
          type="button"
          variant="outline"
          disabled={pendiente}
          onClick={() => correr(() => sacarEquipo(item.id))}
        >
          {esSuClub && !esCreador ? "Bajarse" : "Sacar del torneo"}
        </Button>
      ) : null}
      {item.estado === "rechazada" ? (
        <p className="text-sm text-muted-foreground">
          El rechazo queda. Para volver a entrar hace falta una invitación nueva.
        </p>
      ) : null}
    </div>
  );
}

function FormularioNombreVisible({
  nombreVisible,
  pendiente,
  guardar,
}: {
  nombreVisible: string;
  pendiente: boolean;
  guardar: (form: FormData, alGuardar: () => void) => void;
}) {
  const { formulario, hayCambios, marcarGuardado } = useCambiosDeFormulario();
  return (
    <form
      ref={formulario}
      className="flex flex-wrap gap-2"
      onSubmit={(evento) => {
        evento.preventDefault();
        guardar(new FormData(evento.currentTarget), marcarGuardado);
      }}
    >
      <Input
        name="nombreVisible"
        defaultValue={nombreVisible}
        aria-label={`Nombre visible de ${nombreVisible}`}
        className="max-w-48"
      />
      <Button type="submit" variant="outline" disabled={pendiente || !hayCambios}>
        Guardar nombre
      </Button>
    </form>
  );
}

function PlantelMarcado({
  nombre,
  division,
  jugadores,
}: {
  nombre: string;
  division: string | null;
  jugadores: readonly JugadorMarcadoTorneo[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-sm font-medium">
        Plantel de {nombre}
        {division ? ` · ${division}` : ""}
      </h2>
      {jugadores.length === 0 ? (
        <p className="text-sm text-muted-foreground">Esta división-año no tiene plantel.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {jugadores.map((jugador) => (
            <li key={jugador.personaId}>
              {jugador.nombre} {jugador.apellido}
              {!jugador.cumple ? " · no cumple la condición" : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
