// Tipos de la base. Cuando haya un Supabase local, se regeneran con `npm run tipos`.
// Hasta entonces se mantienen a mano, alineados con las migraciones.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type RolClub = "admin";

export type Database = {
  public: {
    Tables: {
      club: {
        Row: {
          id: string;
          slug: string;
          nombre: string;
          dominio_base: string | null;
          escudo_ruta: string | null;
          color_principal: string;
          color_2: string | null;
          color_principal_oscuro: string | null;
          color_2_oscuro: string | null;
          modo_color: string;
          telefono: string | null;
          email: string | null;
          direccion: string | null;
          web: string | null;
          creado_en: string;
          borrado_en: string | null;
        };
        Insert: {
          id?: string;
          slug: string;
          nombre: string;
          dominio_base?: string | null;
          escudo_ruta?: string | null;
          color_principal: string;
          color_2?: string | null;
          color_principal_oscuro?: string | null;
          color_2_oscuro?: string | null;
          modo_color?: string;
          telefono?: string | null;
          email?: string | null;
          direccion?: string | null;
          web?: string | null;
          creado_en?: string;
          borrado_en?: string | null;
        };
        Update: {
          id?: string;
          slug?: string;
          nombre?: string;
          dominio_base?: string | null;
          escudo_ruta?: string | null;
          color_principal?: string;
          color_2?: string | null;
          color_principal_oscuro?: string | null;
          color_2_oscuro?: string | null;
          modo_color?: string;
          telefono?: string | null;
          email?: string | null;
          direccion?: string | null;
          web?: string | null;
          creado_en?: string;
          borrado_en?: string | null;
        };
        Relationships: [];
      };
      usuario: {
        Row: {
          id: string;
          nombre: string;
          email: string;
          creado_en: string;
        };
        Insert: {
          id: string;
          nombre: string;
          email: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          email?: string;
          creado_en?: string;
        };
        Relationships: [];
      };
      super_admin: {
        Row: {
          usuario_id: string;
          creado_en: string;
        };
        Insert: {
          usuario_id: string;
          creado_en?: string;
        };
        Update: {
          usuario_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "super_admin_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: true;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      super_admin_invitacion: {
        Row: {
          id: string;
          email: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          email: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          email?: string;
          creado_en?: string;
        };
        Relationships: [];
      };
      club_miembro: {
        Row: {
          id: string;
          club_id: string;
          usuario_id: string;
          rol: RolClub;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          usuario_id: string;
          rol?: RolClub;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          usuario_id?: string;
          rol?: RolClub;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_miembro_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_miembro_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      club_invitacion: {
        Row: {
          id: string;
          club_id: string;
          email: string;
          rol: RolClub;
          creado_en: string;
          aceptada_en: string | null;
        };
        Insert: {
          id?: string;
          club_id: string;
          email: string;
          rol?: RolClub;
          creado_en?: string;
          aceptada_en?: string | null;
        };
        Update: {
          id?: string;
          club_id?: string;
          email?: string;
          rol?: RolClub;
          creado_en?: string;
          aceptada_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_invitacion_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      club_deporte: {
        Row: {
          club_id: string;
          deporte_id: string;
          archivado_en: string | null;
          creado_en: string;
        };
        Insert: {
          club_id: string;
          deporte_id: string;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Update: {
          club_id?: string;
          deporte_id?: string;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_deporte_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_deporte_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
        ];
      };
      club_red_social: {
        Row: {
          id: string;
          club_id: string;
          red: string;
          etiqueta: string | null;
          valor: string;
          orden: number;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          red: string;
          etiqueta?: string | null;
          valor: string;
          orden?: number;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          red?: string;
          etiqueta?: string | null;
          valor?: string;
          orden?: number;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_red_social_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      persona: {
        Row: {
          id: string;
          club_id: string;
          nombre: string;
          apellido: string;
          documento: string;
          nacimiento: string;
          sexo: string;
          foto_ruta: string | null;
          foto_bucket: string;
          email: string | null;
          telefono: string | null;
          usuario_id: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          nombre: string;
          apellido: string;
          documento: string;
          nacimiento: string;
          sexo: string;
          foto_ruta?: string | null;
          foto_bucket?: string;
          email?: string | null;
          telefono?: string | null;
          usuario_id?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          nombre?: string;
          apellido?: string;
          documento?: string;
          nacimiento?: string;
          sexo?: string;
          foto_ruta?: string | null;
          foto_bucket?: string;
          email?: string | null;
          telefono?: string | null;
          usuario_id?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "persona_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "persona_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      division: {
        Row: {
          id: string;
          club_id: string;
          deporte_id: string;
          actividad_id: string;
          nombre: string;
          orden: number;
          condicion: Json;
          archivado_en: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          deporte_id: string;
          actividad_id?: string;
          nombre: string;
          orden: number;
          condicion?: Json;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          deporte_id?: string;
          actividad_id?: string;
          nombre?: string;
          orden?: number;
          condicion?: Json;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "division_club_deporte_fkey";
            columns: ["club_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "club_deporte";
            referencedColumns: ["club_id", "deporte_id"];
          },
          {
            foreignKeyName: "division_actividad_fkey";
            columns: ["actividad_id", "club_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "actividad";
            referencedColumns: ["id", "club_id", "deporte_id"];
          },
        ];
      };
      division_anio: {
        Row: {
          id: string;
          division_id: string;
          club_id: string;
          deporte_id: string;
          anio: number;
          inicio_actividades: string | null;
          fin_actividades: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          division_id: string;
          club_id: string;
          deporte_id: string;
          anio: number;
          inicio_actividades?: string | null;
          fin_actividades?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          division_id?: string;
          club_id?: string;
          deporte_id?: string;
          anio?: number;
          inicio_actividades?: string | null;
          fin_actividades?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "division_anio_division_fkey";
            columns: ["division_id", "club_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "division";
            referencedColumns: ["id", "club_id", "deporte_id"];
          },
        ];
      };
      plantel_jugador: {
        Row: {
          division_anio_id: string;
          club_id: string;
          persona_id: string;
          creado_en: string;
        };
        Insert: {
          division_anio_id: string;
          club_id: string;
          persona_id: string;
          creado_en?: string;
        };
        Update: {
          division_anio_id?: string;
          club_id?: string;
          persona_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plantel_jugador_division_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "plantel_jugador_persona_club_fkey";
            columns: ["socio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      historial_persona: {
        Row: {
          id: string;
          club_id: string;
          persona_id: string;
          division_anio_id: string;
          tipo: string;
          nombre_deporte: string;
          nombre_division: string;
          anio: number;
          puesto: string | null;
          motivo: string | null;
          ocurrido_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          persona_id: string;
          division_anio_id: string;
          tipo: string;
          nombre_deporte: string;
          nombre_division: string;
          anio: number;
          puesto?: string | null;
          motivo?: string | null;
          ocurrido_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          persona_id?: string;
          division_anio_id?: string;
          tipo?: string;
          nombre_deporte?: string;
          nombre_division?: string;
          anio?: number;
          puesto?: string | null;
          motivo?: string | null;
          ocurrido_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "historial_persona_division_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "historial_persona_persona_fkey";
            columns: ["socio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      exclusion_jugador: {
        Row: {
          id: string;
          division_anio_id: string;
          club_id: string;
          persona_id: string;
          motivo: string;
          excluido_en: string;
          reincorporado_en: string | null;
        };
        Insert: {
          id?: string;
          division_anio_id: string;
          club_id: string;
          persona_id: string;
          motivo: string;
          excluido_en?: string;
          reincorporado_en?: string | null;
        };
        Update: {
          id?: string;
          division_anio_id?: string;
          club_id?: string;
          persona_id?: string;
          motivo?: string;
          excluido_en?: string;
          reincorporado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exclusion_jugador_division_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "exclusion_jugador_persona_club_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      staff_division_anio: {
        Row: {
          id: string;
          club_id: string;
          division_anio_id: string;
          puesto: string;
          persona_id: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          division_anio_id: string;
          puesto: string;
          persona_id: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          division_anio_id?: string;
          puesto?: string;
          persona_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_division_anio_anio_club_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "staff_division_anio_persona_club_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      sede: {
        Row: {
          id: string;
          club_id: string;
          nombre: string;
          direccion: string | null;
          maps_url: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          nombre: string;
          direccion?: string | null;
          maps_url?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          nombre?: string;
          direccion?: string | null;
          maps_url?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sede_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      predio: {
        Row: {
          id: string;
          sede_id: string;
          origen_lat: number;
          origen_lng: number;
          area: Json;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          sede_id: string;
          origen_lat: number;
          origen_lng: number;
          area?: Json;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          sede_id?: string;
          origen_lat?: number;
          origen_lng?: number;
          area?: Json;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "predio_sede_id_fkey";
            columns: ["sede_id"];
            isOneToOne: true;
            referencedRelation: "sede";
            referencedColumns: ["id"];
          },
        ];
      };
      posicion_de_juego_persona_evento: {
        Row: {
          id: string;
          club_id: string;
          persona_id: string;
          deporte_id: string;
          posicion_id: string;
          tipo: string;
          ocurrido_en: string;
          actor_usuario_id: string | null;
          actor_nombre: string | null;
        };
        Insert: {
          id?: string;
          club_id: string;
          persona_id: string;
          deporte_id: string;
          posicion_id: string;
          tipo: string;
          ocurrido_en?: string;
          actor_usuario_id?: string | null;
          actor_nombre?: string | null;
        };
        Update: {
          id?: string;
          club_id?: string;
          persona_id?: string;
          deporte_id?: string;
          posicion_id?: string;
          tipo?: string;
          ocurrido_en?: string;
          actor_usuario_id?: string | null;
          actor_nombre?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "posicion_de_juego_persona_evento_persona_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "posicion_de_juego_persona_evento_posicion_id_fkey";
            columns: ["posicion_id"];
            isOneToOne: false;
            referencedRelation: "posicion_de_juego";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posicion_de_juego_persona_evento_actor_usuario_id_fkey";
            columns: ["actor_usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      posicion_de_juego_persona: {
        Row: {
          club_id: string;
          persona_id: string;
          deporte_id: string;
          posicion_id: string;
          creado_en: string;
        };
        Insert: {
          club_id: string;
          persona_id: string;
          deporte_id: string;
          posicion_id: string;
          creado_en?: string;
        };
        Update: {
          club_id?: string;
          persona_id?: string;
          deporte_id?: string;
          posicion_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posicion_de_juego_persona_persona_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "posicion_de_juego_persona_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posicion_de_juego_persona_posicion_id_fkey";
            columns: ["posicion_id"];
            isOneToOne: false;
            referencedRelation: "posicion_de_juego";
            referencedColumns: ["id"];
          },
        ];
      };
      posicion_de_juego: {
        Row: {
          id: string;
          deporte_id: string;
          nombre: string;
          orden: number;
          ofrecida: boolean;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          deporte_id: string;
          nombre: string;
          orden: number;
          ofrecida?: boolean;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          deporte_id?: string;
          nombre?: string;
          orden?: number;
          ofrecida?: boolean;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posicion_de_juego_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
        ];
      };
      deporte: {
        Row: {
          id: string;
          nombre: string;
          icono: string;
          descripcion: string | null;
          tipo_cancha: string | null;
          borrado_en: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          icono: string;
          descripcion?: string | null;
          tipo_cancha?: string | null;
          borrado_en?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          icono?: string;
          descripcion?: string | null;
          tipo_cancha?: string | null;
          borrado_en?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [];
      };
      formato_deporte: {
        Row: {
          id: string;
          deporte_id: string;
          nombre: string;
          tipo_cancha: string | null;
          orden: number;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          deporte_id: string;
          nombre: string;
          tipo_cancha?: string | null;
          orden: number;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          deporte_id?: string;
          nombre?: string;
          tipo_cancha?: string | null;
          orden?: number;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "formato_deporte_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
        ];
      };
      actividad: {
        Row: {
          id: string;
          club_id: string;
          deporte_id: string;
          nombre: string;
          condicion: Json;
          formato_id: string | null;
          archivado_en: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          deporte_id: string;
          nombre: string;
          condicion?: Json;
          formato_id?: string | null;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          deporte_id?: string;
          nombre?: string;
          condicion?: Json;
          formato_id?: string | null;
          archivado_en?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "actividad_club_deporte_fkey";
            columns: ["club_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "club_deporte";
            referencedColumns: ["club_id", "deporte_id"];
          },
          {
            foreignKeyName: "actividad_formato_fkey";
            columns: ["formato_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "formato_deporte";
            referencedColumns: ["id", "deporte_id"];
          },
        ];
      };
      rol: {
        Row: {
          id: string;
          nombre: string;
          descripcion: string | null;
          alcance: string;
          permisos: string[];
          fijo: boolean;
          clave: string | null;
          club_id: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          descripcion?: string | null;
          alcance: string;
          permisos?: string[];
          fijo?: boolean;
          clave?: string | null;
          club_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          descripcion?: string | null;
          alcance?: string;
          permisos?: string[];
          fijo?: boolean;
          clave?: string | null;
          club_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rol_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      asignacion_rol: {
        Row: {
          id: string;
          rol_id: string;
          club_id: string;
          persona_id: string;
          division_anio_id: string | null;
          deporte_id: string | null;
          actividad_id: string | null;
          alta: string;
          baja: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          rol_id: string;
          club_id: string;
          persona_id: string;
          division_anio_id?: string | null;
          deporte_id?: string | null;
          actividad_id?: string | null;
          alta: string;
          baja?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          rol_id?: string;
          club_id?: string;
          persona_id?: string;
          division_anio_id?: string | null;
          deporte_id?: string | null;
          actividad_id?: string | null;
          alta?: string;
          baja?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "asignacion_rol_rol_id_fkey";
            columns: ["rol_id"];
            isOneToOne: false;
            referencedRelation: "rol";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignacion_rol_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignacion_rol_persona_club_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "asignacion_rol_division_anio_club_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "asignacion_rol_club_deporte_fkey";
            columns: ["club_id", "deporte_id"];
            isOneToOne: false;
            referencedRelation: "club_deporte";
            referencedColumns: ["club_id", "deporte_id"];
          },
          {
            foreignKeyName: "asignacion_rol_actividad_club_fkey";
            columns: ["actividad_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "actividad";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      elemento_personalizado: {
        Row: {
          id: string;
          club_id: string;
          nombre: string;
          piezas: Json;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          nombre: string;
          piezas: Json;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          nombre?: string;
          piezas?: Json;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "elemento_personalizado_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      elemento_predio: {
        Row: {
          id: string;
          predio_id: string;
          instalacion_id: string | null;
          tipo_referencia: string | null;
          elemento_personalizado_id: string | null;
          nombre: string | null;
          este: number | null;
          norte: number | null;
          rotacion: number | null;
          escala: number | null;
          puntos: Json | null;
          medidas: Json;
          descripcion: string | null;
          orden_leyenda: number | null;
          en_leyenda: boolean;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          predio_id: string;
          instalacion_id?: string | null;
          tipo_referencia?: string | null;
          elemento_personalizado_id?: string | null;
          nombre?: string | null;
          este?: number | null;
          norte?: number | null;
          rotacion?: number | null;
          escala?: number | null;
          puntos?: Json | null;
          medidas?: Json;
          descripcion?: string | null;
          orden_leyenda?: number | null;
          en_leyenda?: never;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          predio_id?: string;
          instalacion_id?: string | null;
          tipo_referencia?: string | null;
          elemento_personalizado_id?: string | null;
          nombre?: string | null;
          este?: number | null;
          norte?: number | null;
          rotacion?: number | null;
          escala?: number | null;
          puntos?: Json | null;
          medidas?: Json;
          descripcion?: string | null;
          orden_leyenda?: number | null;
          en_leyenda?: never;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "elemento_predio_predio_id_fkey";
            columns: ["predio_id"];
            isOneToOne: false;
            referencedRelation: "predio";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "elemento_predio_instalacion_id_fkey";
            columns: ["instalacion_id"];
            isOneToOne: true;
            referencedRelation: "instalacion";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "elemento_predio_elemento_personalizado_id_fkey";
            columns: ["elemento_personalizado_id"];
            isOneToOne: false;
            referencedRelation: "elemento_personalizado";
            referencedColumns: ["id"];
          },
        ];
      };
      instalacion: {
        Row: {
          id: string;
          sede_id: string;
          tipo: string;
          nombre: string;
          notas: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          sede_id: string;
          tipo: string;
          nombre: string;
          notas?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          sede_id?: string;
          tipo?: string;
          nombre?: string;
          notas?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "instalacion_sede_id_fkey";
            columns: ["sede_id"];
            isOneToOne: false;
            referencedRelation: "sede";
            referencedColumns: ["id"];
          },
        ];
      };
      esquema_semanal: {
        Row: {
          id: string;
          club_id: string;
          division_anio_id: string;
          hora_inicio: string;
          hora_fin: string;
          instalacion_id: string | null;
          nota: string | null;
          lugar_externo: string | null;
          lugar_externo_maps_url: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          division_anio_id: string;
          hora_inicio: string;
          hora_fin: string;
          instalacion_id?: string | null;
          nota?: string | null;
          lugar_externo?: string | null;
          lugar_externo_maps_url?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          division_anio_id?: string;
          hora_inicio?: string;
          hora_fin?: string;
          instalacion_id?: string | null;
          nota?: string | null;
          lugar_externo?: string | null;
          lugar_externo_maps_url?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "esquema_semanal_anio_club_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "esquema_semanal_instalacion_fkey";
            columns: ["instalacion_id"];
            isOneToOne: false;
            referencedRelation: "instalacion";
            referencedColumns: ["id"];
          },
        ];
      };
      esquema_semanal_dia: {
        Row: {
          esquema_id: string;
          club_id: string;
          dia: number;
        };
        Insert: {
          esquema_id: string;
          club_id: string;
          dia: number;
        };
        Update: {
          esquema_id?: string;
          club_id?: string;
          dia?: number;
        };
        Relationships: [
          {
            foreignKeyName: "esquema_semanal_dia_esquema_fkey";
            columns: ["esquema_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "esquema_semanal";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      sesion_entrenamiento: {
        Row: {
          id: string;
          club_id: string;
          division_anio_id: string;
          esquema_id: string | null;
          fecha_esquema: string | null;
          fecha: string;
          hora_inicio: string;
          hora_fin: string;
          instalacion_id: string | null;
          nota: string | null;
          lugar_externo: string | null;
          lugar_externo_maps_url: string | null;
          origen: string;
          suspendida: boolean;
          motivo_suspension: string | null;
          modificada: boolean;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          division_anio_id: string;
          esquema_id?: string | null;
          fecha_esquema?: string | null;
          fecha: string;
          hora_inicio: string;
          hora_fin: string;
          instalacion_id?: string | null;
          nota?: string | null;
          lugar_externo?: string | null;
          lugar_externo_maps_url?: string | null;
          origen: string;
          suspendida?: boolean;
          motivo_suspension?: string | null;
          modificada?: boolean;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          division_anio_id?: string;
          esquema_id?: string | null;
          fecha_esquema?: string | null;
          fecha?: string;
          hora_inicio?: string;
          hora_fin?: string;
          instalacion_id?: string | null;
          nota?: string | null;
          lugar_externo?: string | null;
          lugar_externo_maps_url?: string | null;
          origen?: string;
          suspendida?: boolean;
          motivo_suspension?: string | null;
          modificada?: boolean;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sesion_entrenamiento_anio_club_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "sesion_entrenamiento_esquema_fkey";
            columns: ["esquema_id"];
            isOneToOne: false;
            referencedRelation: "esquema_semanal";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sesion_entrenamiento_instalacion_fkey";
            columns: ["instalacion_id"];
            isOneToOne: false;
            referencedRelation: "instalacion";
            referencedColumns: ["id"];
          },
        ];
      };
      asistencia_entrenamiento: {
        Row: {
          id: string;
          club_id: string;
          sesion_id: string;
          persona_id: string;
          presencia: string;
          participacion: string | null;
          justificada: boolean | null;
          nota: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          sesion_id: string;
          persona_id: string;
          presencia: string;
          participacion?: string | null;
          justificada?: boolean | null;
          nota?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          sesion_id?: string;
          persona_id?: string;
          presencia?: string;
          participacion?: string | null;
          justificada?: boolean | null;
          nota?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "asistencia_entrenamiento_sesion_club_fkey";
            columns: ["sesion_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "sesion_entrenamiento";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "asistencia_entrenamiento_persona_club_fkey";
            columns: ["socio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      lesion: {
        Row: {
          id: string;
          club_id: string;
          persona_id: string;
          fecha_inicio: string;
          estado: string;
          zona_cuerpo: string;
          descripcion: string;
          lateralidad: string | null;
          origen: string | null;
          severidad: string | null;
          fecha_estimada_alta: string | null;
          fecha_alta_real: string | null;
          notas: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          persona_id: string;
          fecha_inicio: string;
          estado: string;
          zona_cuerpo: string;
          descripcion: string;
          lateralidad?: string | null;
          origen?: string | null;
          severidad?: string | null;
          fecha_estimada_alta?: string | null;
          fecha_alta_real?: string | null;
          notas?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          persona_id?: string;
          fecha_inicio?: string;
          estado?: string;
          zona_cuerpo?: string;
          descripcion?: string;
          lateralidad?: string | null;
          origen?: string | null;
          severidad?: string | null;
          fecha_estimada_alta?: string | null;
          fecha_alta_real?: string | null;
          notas?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesion_persona_club_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      lesion_evolucion: {
        Row: {
          id: string;
          club_id: string;
          lesion_id: string;
          persona_id: string;
          fecha_hora: string;
          autor_id: string | null;
          estado_anterior: string | null;
          estado_nuevo: string | null;
          nota: string | null;
        };
        Insert: {
          id?: string;
          club_id: string;
          lesion_id: string;
          persona_id: string;
          fecha_hora?: string;
          autor_id?: string | null;
          estado_anterior?: string | null;
          estado_nuevo?: string | null;
          nota?: string | null;
        };
        Update: {
          id?: string;
          club_id?: string;
          lesion_id?: string;
          persona_id?: string;
          fecha_hora?: string;
          autor_id?: string | null;
          estado_anterior?: string | null;
          estado_nuevo?: string | null;
          nota?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lesion_evolucion_lesion_fkey";
            columns: ["lesion_id", "persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "lesion";
            referencedColumns: ["id", "persona_id", "club_id"];
          },
          {
            foreignKeyName: "lesion_evolucion_autor_id_fkey";
            columns: ["autor_id"];
            isOneToOne: false;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      contenido: {
        Row: {
          id: string;
          club_id: string;
          link: string;
          titulo: string;
          descripcion: string | null;
          plataforma: string;
          subido_por_usuario_id: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          link: string;
          titulo: string;
          descripcion?: string | null;
          plataforma: string;
          subido_por_usuario_id: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          link?: string;
          titulo?: string;
          descripcion?: string | null;
          plataforma?: string;
          subido_por_usuario_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contenido_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contenido_subido_por_usuario_id_fkey";
            columns: ["subido_por_usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuario";
            referencedColumns: ["id"];
          },
        ];
      };
      contenido_tag: {
        Row: {
          id: string;
          club_id: string;
          nombre: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          nombre: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          nombre?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contenido_tag_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      contenido_tag_asignado: {
        Row: {
          contenido_id: string;
          tag_id: string;
          club_id: string;
        };
        Insert: {
          contenido_id: string;
          tag_id: string;
          club_id: string;
        };
        Update: {
          contenido_id?: string;
          tag_id?: string;
          club_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contenido_tag_asignado_contenido_fkey";
            columns: ["contenido_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "contenido";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "contenido_tag_asignado_tag_fkey";
            columns: ["tag_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "contenido_tag";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      plan_del_dia: {
        Row: {
          id: string;
          club_id: string;
          fecha: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          fecha: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          fecha?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_del_dia_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_del_dia_objetivo: {
        Row: {
          id: string;
          plan_id: string;
          club_id: string;
          orden: number;
          texto: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          club_id: string;
          orden: number;
          texto: string;
        };
        Update: {
          id?: string;
          plan_id?: string;
          club_id?: string;
          orden?: number;
          texto?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_del_dia_objetivo_plan_fkey";
            columns: ["plan_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "plan_del_dia";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      plan_del_dia_fila: {
        Row: {
          id: string;
          plan_id: string;
          club_id: string;
          orden: number;
          bloque: string;
          minutos: number;
          intensidad: string;
          objetivo: string;
          actividad: string;
          puntos: string;
          contenido_id: string | null;
        };
        Insert: {
          id?: string;
          plan_id: string;
          club_id: string;
          orden: number;
          bloque: string;
          minutos: number;
          intensidad: string;
          objetivo: string;
          actividad: string;
          puntos: string;
          contenido_id?: string | null;
        };
        Update: {
          id?: string;
          plan_id?: string;
          club_id?: string;
          orden?: number;
          bloque?: string;
          minutos?: number;
          intensidad?: string;
          objetivo?: string;
          actividad?: string;
          puntos?: string;
          contenido_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "plan_del_dia_fila_plan_fkey";
            columns: ["plan_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "plan_del_dia";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "plan_del_dia_fila_contenido_fkey";
            columns: ["contenido_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "contenido";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      plan_del_dia_sesion: {
        Row: {
          plan_id: string;
          sesion_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Insert: {
          plan_id: string;
          sesion_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Update: {
          plan_id?: string;
          sesion_id?: string;
          club_id?: string;
          division_anio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_del_dia_sesion_plan_fkey";
            columns: ["plan_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "plan_del_dia";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "plan_del_dia_sesion_sesion_fkey";
            columns: ["sesion_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "sesion_entrenamiento";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "plan_del_dia_sesion_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      rutina_ratos_libres: {
        Row: {
          id: string;
          club_id: string;
          creado_en: string;
          tipo: string;
        };
        Insert: {
          id?: string;
          club_id: string;
          creado_en?: string;
          tipo?: string;
        };
        Update: {
          id?: string;
          club_id?: string;
          creado_en?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      rutina_ratos_libres_objetivo: {
        Row: {
          id: string;
          rutina_id: string;
          club_id: string;
          orden: number;
          texto: string;
        };
        Insert: {
          id?: string;
          rutina_id: string;
          club_id: string;
          orden: number;
          texto: string;
        };
        Update: {
          id?: string;
          rutina_id?: string;
          club_id?: string;
          orden?: number;
          texto?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_objetivo_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      rutina_ratos_libres_fila: {
        Row: {
          id: string;
          rutina_id: string;
          club_id: string;
          orden: number;
          bloque: string;
          minutos: number;
          intensidad: string;
          objetivo: string;
          actividad: string;
          puntos: string;
          contenido_id: string | null;
        };
        Insert: {
          id?: string;
          rutina_id: string;
          club_id: string;
          orden: number;
          bloque: string;
          minutos: number;
          intensidad: string;
          objetivo: string;
          actividad: string;
          puntos: string;
          contenido_id?: string | null;
        };
        Update: {
          id?: string;
          rutina_id?: string;
          club_id?: string;
          orden?: number;
          bloque?: string;
          minutos?: number;
          intensidad?: string;
          objetivo?: string;
          actividad?: string;
          puntos?: string;
          contenido_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_fila_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_fila_contenido_fkey";
            columns: ["contenido_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "contenido";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      rutina_ratos_libres_jugador: {
        Row: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Insert: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Update: {
          rutina_id?: string;
          persona_id?: string;
          club_id?: string;
          division_anio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_jugador_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_jugador_persona_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_jugador_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      rutina_ratos_libres_division: {
        Row: {
          rutina_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Insert: {
          rutina_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Update: {
          rutina_id?: string;
          club_id?: string;
          division_anio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_division_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_division_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      rutina_ratos_libres_posicion: {
        Row: {
          rutina_id: string;
          club_id: string;
          posicion_id: string;
        };
        Insert: {
          rutina_id: string;
          club_id: string;
          posicion_id: string;
        };
        Update: {
          rutina_id?: string;
          club_id?: string;
          posicion_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_posicion_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_posicion_posicion_id_fkey";
            columns: ["posicion_id"];
            isOneToOne: false;
            referencedRelation: "posicion_de_juego";
            referencedColumns: ["id"];
          },
        ];
      };
      rutina_ratos_libres_alcanzado: {
        Row: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Insert: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          division_anio_id: string;
        };
        Update: {
          rutina_id?: string;
          persona_id?: string;
          club_id?: string;
          division_anio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_alcanzado_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_alcanzado_persona_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_alcanzado_anio_fkey";
            columns: ["division_anio_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id", "club_id"];
          },
        ];
      };
      invitacion_torneo: {
        Row: {
          id: string;
          torneo_id: string;
          club_id: string;
          nombre_visible: string;
          estado: string;
          division_anio_id: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          torneo_id: string;
          club_id: string;
          nombre_visible: string;
          estado?: string;
          division_anio_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          torneo_id?: string;
          club_id?: string;
          nombre_visible?: string;
          estado?: string;
          division_anio_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitacion_torneo_torneo_id_fkey";
            columns: ["torneo_id"];
            isOneToOne: false;
            referencedRelation: "torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitacion_torneo_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitacion_torneo_division_anio_id_fkey";
            columns: ["division_anio_id"];
            isOneToOne: false;
            referencedRelation: "division_anio";
            referencedColumns: ["id"];
          },
        ];
      };
      jugador_partido_torneo: {
        Row: {
          partido_id: string;
          invitacion_id: string;
          persona_id: string;
          creado_en: string;
        };
        Insert: {
          partido_id: string;
          invitacion_id: string;
          persona_id: string;
          creado_en?: string;
        };
        Update: {
          partido_id?: string;
          invitacion_id?: string;
          persona_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jugador_partido_torneo_partido_id_fkey";
            columns: ["partido_id"];
            isOneToOne: false;
            referencedRelation: "partido_torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jugador_partido_torneo_invitacion_id_fkey";
            columns: ["invitacion_id"];
            isOneToOne: false;
            referencedRelation: "invitacion_torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "jugador_partido_torneo_persona_id_fkey";
            columns: ["persona_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id"];
          },
        ];
      };
      partido_torneo: {
        Row: {
          id: string;
          torneo_id: string;
          local_id: string;
          visitante_id: string;
          fecha: string;
          hora: string;
          lugar_tipo: string;
          sede_id: string | null;
          rival_sede_id: string | null;
          lugar_texto: string;
          puntos_local: number | null;
          puntos_visitante: number | null;
          tries_local: number | null;
          tries_visitante: number | null;
          no_presentado: string | null;
          confirmado_en: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          torneo_id: string;
          local_id: string;
          visitante_id: string;
          fecha: string;
          hora: string;
          lugar_tipo: string;
          sede_id?: string | null;
          rival_sede_id?: string | null;
          lugar_texto: string;
          puntos_local?: number | null;
          puntos_visitante?: number | null;
          tries_local?: number | null;
          tries_visitante?: number | null;
          no_presentado?: string | null;
          confirmado_en?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          torneo_id?: string;
          local_id?: string;
          visitante_id?: string;
          fecha?: string;
          hora?: string;
          lugar_tipo?: string;
          sede_id?: string | null;
          rival_sede_id?: string | null;
          lugar_texto?: string;
          puntos_local?: number | null;
          puntos_visitante?: number | null;
          tries_local?: number | null;
          tries_visitante?: number | null;
          no_presentado?: string | null;
          confirmado_en?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "partido_torneo_torneo_id_fkey";
            columns: ["torneo_id"];
            isOneToOne: false;
            referencedRelation: "torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "partido_torneo_sede_id_fkey";
            columns: ["sede_id"];
            isOneToOne: false;
            referencedRelation: "sede";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "partido_torneo_rival_sede_id_fkey";
            columns: ["rival_sede_id"];
            isOneToOne: false;
            referencedRelation: "rival_externo_sede";
            referencedColumns: ["id"];
          },
        ];
      };
      propuesta_resultado: {
        Row: {
          id: string;
          partido_id: string;
          club_id: string;
          puntos_local: number;
          puntos_visitante: number;
          tries_local: number | null;
          tries_visitante: number | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          partido_id: string;
          club_id: string;
          puntos_local: number;
          puntos_visitante: number;
          tries_local?: number | null;
          tries_visitante?: number | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          partido_id?: string;
          club_id?: string;
          puntos_local?: number;
          puntos_visitante?: number;
          tries_local?: number | null;
          tries_visitante?: number | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "propuesta_resultado_partido_id_fkey";
            columns: ["partido_id"];
            isOneToOne: false;
            referencedRelation: "partido_torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "propuesta_resultado_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      torneo_rival_externo: {
        Row: {
          id: string;
          torneo_id: string;
          rival_externo_id: string;
          creado_en: string;
        };
        Insert: {
          id?: string;
          torneo_id: string;
          rival_externo_id: string;
          creado_en?: string;
        };
        Update: {
          id?: string;
          torneo_id?: string;
          rival_externo_id?: string;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "torneo_rival_externo_torneo_id_fkey";
            columns: ["torneo_id"];
            isOneToOne: false;
            referencedRelation: "torneo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "torneo_rival_externo_rival_externo_id_fkey";
            columns: ["rival_externo_id"];
            isOneToOne: false;
            referencedRelation: "rival_externo";
            referencedColumns: ["id"];
          },
        ];
      };
      rival_externo: {
        Row: {
          id: string;
          nombre: string;
          logo_ruta: string | null;
          color_principal: string | null;
          color_2: string | null;
          telefono: string | null;
          email: string | null;
          direccion: string | null;
          web: string | null;
          ubicacion: string | null;
          estado: string;
          creado_por_club_id: string | null;
          creado_por_usuario_id: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          logo_ruta?: string | null;
          color_principal?: string | null;
          color_2?: string | null;
          telefono?: string | null;
          email?: string | null;
          direccion?: string | null;
          web?: string | null;
          ubicacion?: string | null;
          estado?: string;
          creado_por_club_id?: string | null;
          creado_por_usuario_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          logo_ruta?: string | null;
          color_principal?: string | null;
          color_2?: string | null;
          telefono?: string | null;
          email?: string | null;
          direccion?: string | null;
          web?: string | null;
          ubicacion?: string | null;
          estado?: string;
          creado_por_club_id?: string | null;
          creado_por_usuario_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rival_externo_creado_por_club_id_fkey";
            columns: ["creado_por_club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
        ];
      };
      rival_externo_red_social: {
        Row: {
          id: string;
          rival_id: string;
          red: string;
          etiqueta: string | null;
          valor: string;
          orden: number;
        };
        Insert: {
          id?: string;
          rival_id: string;
          red: string;
          etiqueta?: string | null;
          valor: string;
          orden?: number;
        };
        Update: {
          id?: string;
          rival_id?: string;
          red?: string;
          etiqueta?: string | null;
          valor?: string;
          orden?: number;
        };
        Relationships: [
          {
            foreignKeyName: "rival_externo_red_social_rival_id_fkey";
            columns: ["rival_id"];
            isOneToOne: false;
            referencedRelation: "rival_externo";
            referencedColumns: ["id"];
          },
        ];
      };
      rival_externo_deporte: {
        Row: {
          rival_id: string;
          deporte_id: string;
        };
        Insert: {
          rival_id: string;
          deporte_id: string;
        };
        Update: {
          rival_id?: string;
          deporte_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rival_externo_deporte_rival_id_fkey";
            columns: ["rival_id"];
            isOneToOne: false;
            referencedRelation: "rival_externo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rival_externo_deporte_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
        ];
      };
      rival_externo_sede: {
        Row: {
          id: string;
          rival_id: string;
          nombre: string;
          direccion: string | null;
          maps_url: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          rival_id: string;
          nombre: string;
          direccion?: string | null;
          maps_url?: string | null;
          creado_en?: string;
        };
        Update: {
          id?: string;
          rival_id?: string;
          nombre?: string;
          direccion?: string | null;
          maps_url?: string | null;
          creado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rival_externo_sede_rival_id_fkey";
            columns: ["rival_id"];
            isOneToOne: false;
            referencedRelation: "rival_externo";
            referencedColumns: ["id"];
          },
        ];
      };
      torneo: {
        Row: {
          id: string;
          club_id: string | null;
          nombre: string;
          logo_ruta: string | null;
          deporte_id: string;
          anio: number;
          condicion: Json;
          puntos_ganado: number;
          puntos_empate: number;
          puntos_perdido: number;
          bonus_ofensivo_tipo: string | null;
          bonus_ofensivo_n: number | null;
          bonus_ofensivo_puntos: number | null;
          bonus_defensivo_margen: number | null;
          bonus_defensivo_puntos: number | null;
          desempate: string[];
          creado_por_usuario_id: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          club_id?: string | null;
          nombre: string;
          logo_ruta?: string | null;
          deporte_id: string;
          anio: number;
          condicion?: Json;
          puntos_ganado: number;
          puntos_empate: number;
          puntos_perdido: number;
          bonus_ofensivo_tipo?: string | null;
          bonus_ofensivo_n?: number | null;
          bonus_ofensivo_puntos?: number | null;
          bonus_defensivo_margen?: number | null;
          bonus_defensivo_puntos?: number | null;
          desempate: string[];
          creado_por_usuario_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          id?: string;
          club_id?: string | null;
          nombre?: string;
          logo_ruta?: string | null;
          deporte_id?: string;
          anio?: number;
          condicion?: Json;
          puntos_ganado?: number;
          puntos_empate?: number;
          puntos_perdido?: number;
          bonus_ofensivo_tipo?: string | null;
          bonus_ofensivo_n?: number | null;
          bonus_ofensivo_puntos?: number | null;
          bonus_defensivo_margen?: number | null;
          bonus_defensivo_puntos?: number | null;
          desempate?: string[];
          creado_por_usuario_id?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Relationships: [
          {
            foreignKeyName: "torneo_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "club";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "torneo_deporte_id_fkey";
            columns: ["deporte_id"];
            isOneToOne: false;
            referencedRelation: "deporte";
            referencedColumns: ["id"];
          },
        ];
      };
      rutina_ratos_libres_jugador_posicion: {
        Row: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          posicion_id: string;
        };
        Insert: {
          rutina_id: string;
          persona_id: string;
          club_id: string;
          posicion_id: string;
        };
        Update: {
          rutina_id?: string;
          persona_id?: string;
          club_id?: string;
          posicion_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rutina_ratos_libres_jugador_posicion_rutina_fkey";
            columns: ["rutina_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "rutina_ratos_libres";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_jugador_posicion_persona_fkey";
            columns: ["persona_id", "club_id"];
            isOneToOne: false;
            referencedRelation: "persona";
            referencedColumns: ["id", "club_id"];
          },
          {
            foreignKeyName: "rutina_ratos_libres_jugador_posicion_posicion_id_fkey";
            columns: ["posicion_id"];
            isOneToOne: false;
            referencedRelation: "posicion_de_juego";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      lesion_para_gestion: {
        Args: { p_club_id: string; p_lesion_id: string };
        Returns: Database["public"]["Tables"]["lesion"]["Row"][];
      };
      guardar_evolucion_lesion: {
        Args: {
          p_club_id: string;
          p_lesion_id: string;
          p_fecha_hora: string;
          p_estado_anterior: string | null;
          p_estado_nuevo: string | null;
          p_fecha_alta_real: string | null;
          p_nota: string | null;
        };
        Returns: undefined;
      };
      estado_operativo_personas: {
        Args: {
          p_club_id: string;
          p_persona_ids: string[];
          p_fecha?: string;
        };
        Returns: { persona_id: string; estado: string }[];
      };
      personas_con_lesion: {
        Args: { p_club_id: string };
        Returns: {
          persona_id: string;
          apellido: string;
          nombre: string;
          division_anio_id: string | null;
          anio: number | null;
          deporte_id: string | null;
          deporte: string | null;
          division_id: string | null;
          division: string | null;
        }[];
      };
      exclusiones_activas_de_divisiones: {
        Args: {
          p_club_id: string;
          p_division_anio_ids: string[];
        };
        Returns: { division_anio_id: string; persona_id: string }[];
      };
      aplicar_invitaciones_al_entrar: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      guardar_contacto_club: {
        Args: {
          p_club_id: string;
          p_telefono: string | null;
          p_email: string | null;
          p_direccion: string | null;
          p_web: string | null;
          p_redes: Json;
        };
        Returns: undefined;
      };
      guardar_predio: {
        Args: {
          p_sede_id: string;
          p_origen_lat: number;
          p_origen_lng: number;
          p_area: Json;
          p_instalaciones: Json;
          p_referencias: Json;
          p_personalizados?: Json;
        };
        Returns: undefined;
      };
      puede_solicitar_ingreso_email: {
        Args: { p_email: string };
        Returns: boolean;
      };
      clubes_para_invitar_torneo: {
        Args: { p_torneo_id: string };
        Returns: { id: string; nombre: string }[];
      };
      divisiones_anio_de_club_en_torneo: {
        Args: { p_torneo_id: string; p_club_id: string };
        Returns: { id: string; nombre: string }[];
      };
      nombres_de_clubes_del_torneo: {
        Args: { p_torneo_id: string };
        Returns: { id: string; nombre: string }[];
      };
      fusionar_club_no_afiliado: {
        Args: {
          p_propuesto: string;
          p_existente: string;
          p_eleccion: Json;
        };
        Returns: undefined;
      };
      descartar_club_no_afiliado: {
        Args: { p_rival: string };
        Returns: undefined;
      };
      plantel_de_invitacion: {
        Args: { p_invitacion_id: string };
        Returns: {
          persona_id: string;
          nombre: string;
          apellido: string;
          nacimiento: string;
          sexo: string;
        }[];
      };
      participantes_del_torneo: {
        Args: { p_torneo_id: string };
        Returns: { id: string; nombre: string; club_id: string | null }[];
      };
      lugares_para_partido_torneo: {
        Args: { p_torneo_id: string };
        Returns: { tipo: string; id: string; nombre: string; detalle: string }[];
      };
      jugadores_del_deporte_para_partido: {
        Args: { p_partido_id: string; p_invitacion_id: string };
        Returns: {
          persona_id: string;
          nombre: string;
          apellido: string;
          nacimiento: string;
          sexo: string;
          division_anio_ids: string[];
          division_nombres: string[];
          en_conflicto: boolean;
        }[];
      };
      marca_publica_del_club: {
        Args: { p_slug?: string | null; p_dominio_base?: string | null };
        Returns: {
          slug: string;
          nombre: string;
          escudo_ruta: string | null;
          color_principal: string;
          color_2: string | null;
          color_principal_oscuro: string | null;
          color_2_oscuro: string | null;
          modo_color: string;
        }[];
      };
    };
    Enums: {
      rol_club: RolClub;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Club = Database["public"]["Tables"]["club"]["Row"];
export type Usuario = Database["public"]["Tables"]["usuario"]["Row"];
export type ClubMiembro = Database["public"]["Tables"]["club_miembro"]["Row"];
export type ClubInvitacion =
  Database["public"]["Tables"]["club_invitacion"]["Row"];

export type ClubRedSocial = Database["public"]["Tables"]["club_red_social"]["Row"];
export type Sede = Database["public"]["Tables"]["sede"]["Row"];
export type Instalacion = Database["public"]["Tables"]["instalacion"]["Row"];
export type Predio = Database["public"]["Tables"]["predio"]["Row"];
export type Division = Database["public"]["Tables"]["division"]["Row"];
