import type { SupabaseClient } from "@supabase/supabase-js";
import type { PeriodoAsignacion } from "@/dominio/asignacion-roles";
import type { AlcanceRol } from "@/dominio/roles";
import { esClavePuestoStaff } from "@/dominio/staff";
import {
  almacenHistorial,
  etiquetasDeDivisionAnio,
} from "./almacen-historial-socio";
import type { AlmacenAsignacionRoles } from "./asignacion-roles";
import { registrarAltaPuesto, registrarBajaPuesto } from "./historial-socio";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

export function almacenAsignacionRoles(supabase: Cliente): AlmacenAsignacionRoles {
  return {
    async listarDePersona(clubId, personaId) {
      const { data, error } = await supabase
        .from("asignacion_rol")
        .select("id, rol_id, division_anio_id, deporte_id, actividad_id, alta, baja")
        .eq("club_id", clubId)
        .eq("persona_id", personaId);
      if (error) throw error;
      return (data ?? []).map(
        (fila): PeriodoAsignacion => ({
          id: fila.id,
          rolId: fila.rol_id,
          divisionAnioId: fila.division_anio_id,
          deporteId: fila.deporte_id,
          actividadId: fila.actividad_id,
          alta: fila.alta,
          baja: fila.baja,
        }),
      );
    },
    async buscarRol(rolId) {
      const { data, error } = await supabase
        .from("rol")
        .select("id, nombre, alcance, clave, fijo")
        .eq("id", rolId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        id: data.id,
        nombre: data.nombre,
        alcance: data.alcance as AlcanceRol,
        clave: data.clave,
        fijo: data.fijo,
      };
    },
    async insertar(datos) {
      const { data, error } = await supabase
        .from("asignacion_rol")
        .insert({
          club_id: datos.clubId,
          persona_id: datos.personaId,
          rol_id: datos.rolId,
          division_anio_id: datos.divisionAnioId,
          deporte_id: datos.deporteId,
          actividad_id: datos.actividadId,
          alta: datos.alta,
        })
        .select("id")
        .single();
      if (error || !data) {
        throw error ?? new Error("No se pudo asignar el rol.");
      }
      return { id: data.id };
    },
    async revocar(asignacionId, baja) {
      const { data, error } = await supabase
        .from("asignacion_rol")
        .update({ baja })
        .eq("id", asignacionId)
        .is("baja", null)
        .select("id");
      if (error) throw error;
      return Boolean(data?.length);
    },
    async persona(clubId, personaId) {
      const { data, error } = await supabase
        .from("persona")
        .select("id, club_id, email, usuario_id")
        .eq("club_id", clubId)
        .eq("id", personaId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        id: data.id,
        clubId: data.club_id,
        email: data.email,
        usuarioId: data.usuario_id,
      };
    },
    async emailsVinculados(clubId, excluirPersonaId) {
      const { data, error } = await supabase
        .from("persona")
        .select("id, email, usuario_id")
        .eq("club_id", clubId)
        .not("usuario_id", "is", null);
      if (error) throw error;
      const ids = (data ?? [])
        .filter((p) => p.id !== excluirPersonaId && p.usuario_id)
        .map((p) => p.usuario_id as string);
      if (ids.length === 0) {
        return (data ?? [])
          .filter((p) => p.id !== excluirPersonaId && p.email)
          .map((p) => p.email as string);
      }
      const { data: usuarios, error: errorUsuarios } = await supabase
        .from("usuario")
        .select("id, email")
        .in("id", ids);
      if (errorUsuarios) throw errorUsuarios;
      return (usuarios ?? []).map((u) => u.email);
    },
    async setUsuario(personaId, usuarioId) {
      const { error } = await supabase
        .from("persona")
        .update({ usuario_id: usuarioId })
        .eq("id", personaId);
      if (error) throw error;
    },
    async buscarUsuarioPorEmail(email) {
      const { data, error } = await supabase
        .from("usuario")
        .select("id, email")
        .eq("email", email)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { id: data.id, email: data.email };
    },
    async anioDeDivisionAnio(divisionAnioId) {
      const { data, error } = await supabase
        .from("division_anio")
        .select("anio")
        .eq("id", divisionAnioId)
        .maybeSingle();
      if (error) throw error;
      return data?.anio ?? null;
    },
    async insertarStaff(datos) {
      if (!esClavePuestoStaff(datos.puesto)) return;
      const { data, error } = await supabase
        .from("staff_division_anio")
        .insert({
          club_id: datos.clubId,
          division_anio_id: datos.divisionAnioId,
          puesto: datos.puesto,
          persona_id: datos.personaId,
        })
        .select("id, club_id, division_anio_id, puesto, persona_id")
        .maybeSingle();
      if (error) {
        if (error.code === "23505") return;
        throw error;
      }
      if (!data || !esClavePuestoStaff(data.puesto)) return;
      const etiquetas = await etiquetasDeDivisionAnio(supabase, data.division_anio_id);
      if (!etiquetas) return;
      await registrarAltaPuesto(
        almacenHistorial(supabase),
        {
          clubId: data.club_id,
          personaId: data.persona_id,
          divisionAnioId: data.division_anio_id,
          deporte: etiquetas.deporte,
          division: etiquetas.division,
          anio: etiquetas.anio,
          puesto: data.puesto,
        },
        () => new Date().toISOString(),
      );
    },
    async borrarStaff(datos) {
      if (!esClavePuestoStaff(datos.puesto)) return;
      const { data, error } = await supabase
        .from("staff_division_anio")
        .delete()
        .eq("club_id", datos.clubId)
        .eq("division_anio_id", datos.divisionAnioId)
        .eq("puesto", datos.puesto)
        .eq("persona_id", datos.personaId)
        .select("id, club_id, division_anio_id, puesto, persona_id");
      if (error) throw error;
      const fila = data?.[0];
      if (!fila || !esClavePuestoStaff(fila.puesto)) return;
      const etiquetas = await etiquetasDeDivisionAnio(supabase, fila.division_anio_id);
      if (!etiquetas) return;
      await registrarBajaPuesto(
        almacenHistorial(supabase),
        {
          clubId: fila.club_id,
          personaId: fila.persona_id,
          divisionAnioId: fila.division_anio_id,
          deporte: etiquetas.deporte,
          division: etiquetas.division,
          anio: etiquetas.anio,
          puesto: fila.puesto,
        },
        () => new Date().toISOString(),
      );
    },
  };
}
