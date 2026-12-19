import type { SupabaseClient } from "@supabase/supabase-js";
import type { AltaContenidoValidada } from "@/dominio/contenidos";
import type { AlmacenContenidos, ContenidoPersistido } from "./contenidos";
import { plataformaGuardada } from "./contenidos";
import type { Database } from "./tipos";

type Cliente = SupabaseClient<Database>;

export function almacenContenidos(supabase: Cliente): AlmacenContenidos {
  return {
    async listar(clubId) {
      const { data, error } = await supabase
        .from("contenido")
        .select(
          "id, club_id, link, titulo, descripcion, plataforma, subido_por_usuario_id, creado_en",
        )
        .eq("club_id", clubId)
        .order("creado_en", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(
        (fila): ContenidoPersistido => ({
          id: fila.id,
          clubId: fila.club_id,
          link: fila.link,
          titulo: fila.titulo,
          descripcion: fila.descripcion,
          plataforma: plataformaGuardada(fila.plataforma),
          subidoPorUsuarioId: fila.subido_por_usuario_id,
          creadoEn: fila.creado_en,
        }),
      );
    },

    async tagsDeContenidos(clubId, contenidoIds) {
      if (contenidoIds.length === 0) return [];
      const { data: asignados, error: errorAsig } = await supabase
        .from("contenido_tag_asignado")
        .select("contenido_id, tag_id")
        .eq("club_id", clubId)
        .in("contenido_id", [...contenidoIds]);
      if (errorAsig) throw errorAsig;
      const tagIds = [...new Set((asignados ?? []).map((f) => f.tag_id))];
      if (tagIds.length === 0) return [];
      const { data: tags, error: errorTags } = await supabase
        .from("contenido_tag")
        .select("id, nombre")
        .eq("club_id", clubId)
        .in("id", tagIds);
      if (errorTags) throw errorTags;
      const nombrePorId = new Map((tags ?? []).map((t) => [t.id, t.nombre]));
      return (asignados ?? []).flatMap((fila) => {
        const nombre = nombrePorId.get(fila.tag_id);
        return nombre ? [{ contenidoId: fila.contenido_id, nombre }] : [];
      });
    },

    async nombresDeUsuarios(clubId, usuarioIds) {
      if (usuarioIds.length === 0) return {};
      const { data: personas, error: errorPersonas } = await supabase
        .from("persona")
        .select("usuario_id, nombre, apellido")
        .eq("club_id", clubId)
        .in("usuario_id", [...usuarioIds]);
      if (errorPersonas) throw errorPersonas;
      const nombres: Record<string, string> = {};
      for (const persona of personas ?? []) {
        if (!persona.usuario_id) continue;
        nombres[persona.usuario_id] = `${persona.nombre} ${persona.apellido}`.trim();
      }
      const faltan = usuarioIds.filter((id) => !nombres[id]);
      if (faltan.length === 0) return nombres;
      const { data: usuarios, error: errorUsuarios } = await supabase
        .from("usuario")
        .select("id, nombre")
        .in("id", [...faltan]);
      if (errorUsuarios) throw errorUsuarios;
      for (const usuario of usuarios ?? []) {
        nombres[usuario.id] = usuario.nombre;
      }
      return nombres;
    },

    async crear(clubId, datos: AltaContenidoValidada, subidoPorUsuarioId) {
      const id = crypto.randomUUID();
      const { error } = await supabase.from("contenido").insert({
        id,
        club_id: clubId,
        link: datos.link,
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        plataforma: datos.plataforma,
        subido_por_usuario_id: subidoPorUsuarioId,
      });
      if (error) throw error;

      for (const nombre of datos.tags) {
        const { data: existente, error: errorBusca } = await supabase
          .from("contenido_tag")
          .select("id")
          .eq("club_id", clubId)
          .eq("nombre", nombre)
          .maybeSingle();
        if (errorBusca) throw errorBusca;
        let tagId = existente?.id;
        if (!tagId) {
          const nuevoId = crypto.randomUUID();
          const { error: errorTag } = await supabase.from("contenido_tag").insert({
            id: nuevoId,
            club_id: clubId,
            nombre,
          });
          if (errorTag) {
            const { data: otra, error: errorOtra } = await supabase
              .from("contenido_tag")
              .select("id")
              .eq("club_id", clubId)
              .eq("nombre", nombre)
              .maybeSingle();
            if (errorOtra) throw errorOtra;
            if (!otra) throw errorTag;
            tagId = otra.id;
          } else {
            tagId = nuevoId;
          }
        }
        const { error: errorAsig } = await supabase.from("contenido_tag_asignado").insert({
          contenido_id: id,
          tag_id: tagId,
          club_id: clubId,
        });
        if (errorAsig) throw errorAsig;
      }
      return id;
    },
  };
}
