export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      ai_requests: {
        Row: {
          account_id: string;
          count: number;
          day: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          count: number;
          day: string;
        };
        Update: {
          account_id?: string;
          count?: number;
          day?: string;
        };
        Relationships: [];
      };
      build_summaries: {
        Row: {
          build_id: string;
          cards: NonNullable<Json>;
          locale: string;
          owner_id: string;
          post: string;
          updated_at: string;
          workshop: string;
          written_at: string;
        };
        ComputedFields: never;
        Insert: {
          build_id: string;
          cards: NonNullable<Json>;
          locale: string;
          owner_id?: string;
          post: string;
          updated_at?: string;
          workshop?: string;
          written_at?: string;
        };
        Update: {
          build_id?: string;
          cards?: NonNullable<Json>;
          locale?: string;
          owner_id?: string;
          post?: string;
          updated_at?: string;
          workshop?: string;
          written_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "build_summaries_build_id_fkey";
            columns: ["build_id"];
            isOneToOne: true;
            referencedRelation: "builds";
            referencedColumns: ["id"];
          },
        ];
      };
      builds: {
        Row: {
          bobo_neck: boolean;
          created_at: string;
          design_id: string | null;
          guitar_type: string | null;
          id: string;
          name: string;
          owner_id: string;
          sequence_state: NonNullable<Json>;
          share_design: boolean;
          share_locale: string;
          share_enabled: boolean;
          share_token: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bobo_neck: boolean;
          created_at?: string;
          design_id?: string | null;
          guitar_type?: string | null;
          id?: string;
          name: string;
          owner_id?: string;
          sequence_state?: NonNullable<Json>;
          share_design?: boolean;
          share_locale?: string;
          share_enabled?: boolean;
          share_token?: string | null;
          updated_at?: string;
        };
        Update: {
          bobo_neck?: boolean;
          created_at?: string;
          design_id?: string | null;
          guitar_type?: string | null;
          id?: string;
          name?: string;
          owner_id?: string;
          sequence_state?: NonNullable<Json>;
          share_design?: boolean;
          share_locale?: string;
          share_enabled?: boolean;
          share_token?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "builds_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "guitar_designs";
            referencedColumns: ["id"];
          },
        ];
      };
      default_wood_panels: {
        Row: {
          created_at: string;
          e_cross_gpa: number | null;
          e_long_gpa: number | null;
          estimated_mass_g: number | null;
          freq_cross_grain_hz: number;
          freq_diagonal_hz: number;
          freq_longitudinal_hz: number;
          g_lc_gpa: number | null;
          id: string;
          name: string;
          plate_length_mm: number;
          plate_width_mm: number;
          sample_length_mm: number;
          sample_mass_g: number;
          sample_thickness_mm: number;
          sample_width_mm: number;
          stiffness_parameter: number;
          target_thickness_mm: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          e_cross_gpa?: number | null;
          e_long_gpa?: number | null;
          estimated_mass_g?: number | null;
          freq_cross_grain_hz: number;
          freq_diagonal_hz: number;
          freq_longitudinal_hz: number;
          g_lc_gpa?: number | null;
          id?: string;
          name: string;
          plate_length_mm: number;
          plate_width_mm: number;
          sample_length_mm: number;
          sample_mass_g: number;
          sample_thickness_mm: number;
          sample_width_mm: number;
          stiffness_parameter?: number;
          target_thickness_mm?: number | null;
        };
        Update: {
          created_at?: string;
          e_cross_gpa?: number | null;
          e_long_gpa?: number | null;
          estimated_mass_g?: number | null;
          freq_cross_grain_hz?: number;
          freq_diagonal_hz?: number;
          freq_longitudinal_hz?: number;
          g_lc_gpa?: number | null;
          id?: string;
          name?: string;
          plate_length_mm?: number;
          plate_width_mm?: number;
          sample_length_mm?: number;
          sample_mass_g?: number;
          sample_thickness_mm?: number;
          sample_width_mm?: number;
          stiffness_parameter?: number;
          target_thickness_mm?: number | null;
        };
        Relationships: [];
      };
      story_announcements: {
        Row: {
          build_id: string;
          created_at: string;
        };
        Insert: {
          build_id: string;
          created_at?: string;
        };
        Update: {
          build_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "story_announcements_build_id_fkey";
            columns: ["build_id"];
            isOneToOne: true;
            referencedRelation: "builds";
            referencedColumns: ["id"];
          },
        ];
      };
      story_subscriptions: {
        Row: {
          auth: string;
          build_id: string;
          created_at: string;
          endpoint: string;
          id: string;
          locale: string;
          p256dh: string;
        };
        Insert: {
          auth: string;
          build_id: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          locale: string;
          p256dh: string;
        };
        Update: {
          auth?: string;
          build_id?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          locale?: string;
          p256dh?: string;
        };
        Relationships: [
          {
            foreignKeyName: "story_subscriptions_build_id_fkey";
            columns: ["build_id"];
            isOneToOne: false;
            referencedRelation: "builds";
            referencedColumns: ["id"];
          },
        ];
      };
      wood_panels: {
        Row: {
          created_at: string;
          e_cross_gpa: number | null;
          e_long_gpa: number | null;
          estimated_mass_g: number | null;
          freq_cross_grain_hz: number;
          freq_diagonal_hz: number;
          freq_longitudinal_hz: number;
          g_lc_gpa: number | null;
          id: string;
          name: string;
          owner_id: string;
          plate_length_mm: number;
          plate_width_mm: number;
          sample_length_mm: number;
          sample_mass_g: number;
          sample_thickness_mm: number;
          sample_width_mm: number;
          spectra: NonNullable<Json>;
          stiffness_parameter: number;
          target_thickness_mm: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          e_cross_gpa?: number | null;
          e_long_gpa?: number | null;
          estimated_mass_g?: number | null;
          freq_cross_grain_hz: number;
          freq_diagonal_hz: number;
          freq_longitudinal_hz: number;
          g_lc_gpa?: number | null;
          id?: string;
          name: string;
          owner_id?: string;
          plate_length_mm: number;
          plate_width_mm: number;
          sample_length_mm: number;
          sample_mass_g: number;
          sample_thickness_mm: number;
          sample_width_mm: number;
          spectra?: NonNullable<Json>;
          stiffness_parameter?: number;
          target_thickness_mm?: number | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          e_cross_gpa?: number | null;
          e_long_gpa?: number | null;
          estimated_mass_g?: number | null;
          freq_cross_grain_hz?: number;
          freq_diagonal_hz?: number;
          freq_longitudinal_hz?: number;
          g_lc_gpa?: number | null;
          id?: string;
          name?: string;
          owner_id?: string;
          plate_length_mm?: number;
          plate_width_mm?: number;
          sample_length_mm?: number;
          sample_mass_g?: number;
          sample_thickness_mm?: number;
          sample_width_mm?: number;
          spectra?: NonNullable<Json>;
          stiffness_parameter?: number;
          target_thickness_mm?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      guitar_designs: {
        Row: {
          back_part_id: string | null;
          binding_part_id: string | null;
          bridge_part_id: string | null;
          bridge_outline: Json | null;
          bridge_shape: string;
          fretboard_part_id: string | null;
          neck_part_id: string | null;
          no_back_strip: boolean;
          no_pickguard: boolean;
          heel_style: string;
          heel_length_mm: number;
          heel_gap_mm: number;
          volute: boolean;
          volute_length_mm: number;
          headstock_face_veneer: string | null;
          headstock_back_veneer: string | null;
          heel_cap: string | null;
          pickguard_offset_x_mm: number;
          pickguard_offset_y_mm: number;
          pickguard_part_id: string | null;
          pickguard_rotation_deg: number;
          rosette_part_id: string | null;
          sides_part_id: string | null;
          top_part_id: string | null;
          body_join_fret: number;
          body_length_mm: number;
          body_shape: string;
          comp_bass_mm: number;
          comp_treble_mm: number;
          created_at: string;
          curve: NonNullable<Json>;
          depth_neck_mm: number;
          depth_tail_mm: number;
          fret_count: number;
          fretboard_width_12_mm: number;
          guitar_type: string;
          headstock_length_mm: number;
          headstock_outline: Json | null;
          headstock_shape: string;
          headstock_width_mm: number;
          id: string;
          lower_bout_position_mm: number;
          lower_bout_width_mm: number;
          name: string;
          nut_width_mm: number;
          owner_id: string;
          saddle_spacing_mm: number;
          scale_length_mm: number;
          soundhole_diameter_mm: number;
          soundhole_position_mm: number;
          updated_at: string;
          upper_bout_position_mm: number;
          upper_bout_width_mm: number;
          waist_position_mm: number;
          waist_width_mm: number;
        };
        ComputedFields: never;
        Insert: {
          back_part_id?: string | null;
          binding_part_id?: string | null;
          bridge_part_id?: string | null;
          bridge_outline?: Json | null;
          bridge_shape?: string;
          fretboard_part_id?: string | null;
          neck_part_id?: string | null;
          no_back_strip?: boolean;
          no_pickguard?: boolean;
          heel_style?: string;
          heel_length_mm?: number;
          heel_gap_mm?: number;
          volute?: boolean;
          volute_length_mm?: number;
          headstock_face_veneer?: string | null;
          headstock_back_veneer?: string | null;
          heel_cap?: string | null;
          pickguard_offset_x_mm?: number;
          pickguard_offset_y_mm?: number;
          pickguard_part_id?: string | null;
          pickguard_rotation_deg?: number;
          rosette_part_id?: string | null;
          sides_part_id?: string | null;
          top_part_id?: string | null;
          body_join_fret: number;
          body_length_mm: number;
          body_shape: string;
          comp_bass_mm: number;
          comp_treble_mm: number;
          created_at?: string;
          curve: NonNullable<Json>;
          depth_neck_mm: number;
          depth_tail_mm: number;
          fret_count: number;
          fretboard_width_12_mm: number;
          guitar_type: string;
          headstock_length_mm: number;
          headstock_outline?: Json | null;
          headstock_shape?: string;
          headstock_width_mm: number;
          id?: string;
          lower_bout_position_mm: number;
          lower_bout_width_mm: number;
          name: string;
          nut_width_mm: number;
          owner_id?: string;
          saddle_spacing_mm: number;
          scale_length_mm: number;
          soundhole_diameter_mm: number;
          soundhole_position_mm: number;
          updated_at?: string;
          upper_bout_position_mm: number;
          upper_bout_width_mm: number;
          waist_position_mm: number;
          waist_width_mm: number;
        };
        Update: {
          back_part_id?: string | null;
          binding_part_id?: string | null;
          bridge_part_id?: string | null;
          bridge_outline?: Json | null;
          bridge_shape?: string;
          fretboard_part_id?: string | null;
          neck_part_id?: string | null;
          no_back_strip?: boolean;
          no_pickguard?: boolean;
          heel_style?: string;
          heel_length_mm?: number;
          heel_gap_mm?: number;
          volute?: boolean;
          volute_length_mm?: number;
          headstock_face_veneer?: string | null;
          headstock_back_veneer?: string | null;
          heel_cap?: string | null;
          pickguard_offset_x_mm?: number;
          pickguard_offset_y_mm?: number;
          pickguard_part_id?: string | null;
          pickguard_rotation_deg?: number;
          rosette_part_id?: string | null;
          sides_part_id?: string | null;
          top_part_id?: string | null;
          body_join_fret?: number;
          body_length_mm?: number;
          body_shape?: string;
          comp_bass_mm?: number;
          comp_treble_mm?: number;
          created_at?: string;
          curve?: NonNullable<Json>;
          depth_neck_mm?: number;
          depth_tail_mm?: number;
          fret_count?: number;
          fretboard_width_12_mm?: number;
          guitar_type?: string;
          headstock_length_mm?: number;
          headstock_outline?: Json | null;
          headstock_shape?: string;
          headstock_width_mm?: number;
          id?: string;
          lower_bout_position_mm?: number;
          lower_bout_width_mm?: number;
          name?: string;
          nut_width_mm?: number;
          owner_id?: string;
          saddle_spacing_mm?: number;
          scale_length_mm?: number;
          soundhole_diameter_mm?: number;
          soundhole_position_mm?: number;
          updated_at?: string;
          upper_bout_position_mm?: number;
          upper_bout_width_mm?: number;
          waist_position_mm?: number;
          waist_width_mm?: number;
        };
        Relationships: [];
      };
      parts: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          length_mm: number | null;
          motif: Json | null;
          name: string;
          notes: string | null;
          owner_id: string;
          photos: string[];
          pieces: number;
          species: string | null;
          thickness_mm: number | null;
          updated_at: string;
          width_mm: number | null;
          wood_panel_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          id?: string;
          length_mm?: number | null;
          motif?: Json | null;
          name: string;
          notes?: string | null;
          owner_id?: string;
          photos?: string[];
          pieces?: number;
          species?: string | null;
          thickness_mm?: number | null;
          updated_at?: string;
          width_mm?: number | null;
          wood_panel_id?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          length_mm?: number | null;
          motif?: Json | null;
          name?: string;
          notes?: string | null;
          owner_id?: string;
          photos?: string[];
          pieces?: number;
          species?: string | null;
          thickness_mm?: number | null;
          updated_at?: string;
          width_mm?: number | null;
          wood_panel_id?: string | null;
        };
        Relationships: [];
      };
      pin_attempts: {
        Row: {
          count: number;
          hour: string;
        };
        ComputedFields: never;
        Insert: {
          count: number;
          hour: string;
        };
        Update: {
          count?: number;
          hour?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id: string;
          role?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          role?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_list_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          email: string | null;
          id: string;
          role: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      admin_set_role: {
        Args: { new_role: string; target_user_id: string };
        Returns: {
          created_at: string;
          email: string | null;
          id: string;
          role: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      bridge_outline_is_valid: { Args: { p_outline: Json }; Returns: boolean };
      build_photo_paths: { Args: { p_build_id: string }; Returns: string[] };
      build_share_token: { Args: { p_build_id: string }; Returns: string };
      can_follow_story: { Args: { p_topic: string }; Returns: boolean };
      claim_ai_request: { Args: { p_build_id: string }; Returns: boolean };
      claim_pin_attempt: { Args: never; Returns: boolean };
      claim_story_announcement: {
        Args: { p_build_id: string };
        Returns: {
          auth: string;
          build_name: string;
          endpoint: string;
          id: string;
          locale: string;
          p256dh: string;
        }[];
      };
      design_curve_is_valid: { Args: { p_curve: Json }; Returns: boolean };
      headstock_outline_is_valid: { Args: { p_outline: Json }; Returns: boolean };
      get_build_story: { Args: { p_token: string }; Returns: Json };
      get_story_guitar: { Args: { p_token: string }; Returns: Json };
      get_story_locale: { Args: { p_token: string }; Returns: string };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_own_part_photo_path: { Args: { p_name: string }; Returns: boolean };
      is_own_step_photo_path: { Args: { p_name: string }; Returns: boolean };
      is_own_wood_panel: { Args: { p_panel_id: string }; Returns: boolean };
      load_default_wood_panels: { Args: Record<PropertyKey, never>; Returns: number | null };
      measurement_roles_are_valid: { Args: { p_roles: Json }; Returns: boolean };
      motif_number_is_valid: {
        Args: { p_max: number; p_min: number; p_value: Json };
        Returns: boolean;
      };
      motif_point_is_valid: {
        Args: { p_height: number; p_point: Json; p_width: number };
        Returns: boolean;
      };
      part_motif_is_valid: {
        Args: { p_category: string; p_motif: Json; p_photos: string[] };
        Returns: boolean;
      };
      part_photos_are_valid: { Args: { p_photos: string[] }; Returns: boolean };
      set_build_sharing: { Args: { p_build_id: string; p_enabled: boolean }; Returns: string };
      spectrum_record_is_valid: { Args: { p_record: Json }; Returns: boolean };
      step_applies: {
        Args: { p_bobo: boolean; p_guitar_type: string; p_key: string };
        Returns: boolean;
      };
      subscribe_to_story: {
        Args: {
          p_auth: string;
          p_endpoint: string;
          p_locale: string;
          p_p256dh: string;
          p_token: string;
        };
        Returns: boolean;
      };
      unsubscribe_from_story: {
        Args: { p_endpoint: string; p_token: string };
        Returns: undefined;
      };
      update_build_step: {
        Args: { p_build_id: string; p_change: Json; p_step_key: string };
        Returns: Json;
      };
      wood_density_kg_m3: {
        Args: { h: number; l: number; m: number; w: number };
        Returns: number;
      };
      wood_e_cross_gpa: {
        Args: { fc: number; h: number; l: number; m: number; w: number };
        Returns: number;
      };
      wood_e_long_gpa: {
        Args: { fl: number; h: number; l: number; m: number; w: number };
        Returns: number;
      };
      wood_estimated_mass_g: {
        Args: {
          a: number;
          b: number;
          f: number;
          fc: number;
          fd: number;
          fl: number;
          h: number;
          l: number;
          m: number;
          w: number;
        };
        Returns: number;
      };
      wood_g_lc_gpa: {
        Args: { fd: number; h: number; l: number; m: number; w: number };
        Returns: number;
      };
      wood_panel_spectra_is_valid: { Args: { p_spectra: Json }; Returns: boolean };
      wood_target_thickness_mm: {
        Args: {
          a: number;
          b: number;
          f: number;
          fc: number;
          fd: number;
          fl: number;
          h: number;
          l: number;
          m: number;
          w: number;
        };
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
