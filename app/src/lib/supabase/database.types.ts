export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      contract_prices: {
        Row: {
          id: string
          product_id: string
          supplier_id: string
          unit_price: number
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          product_id: string
          supplier_id: string
          unit_price: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          product_id?: string
          supplier_id?: string
          unit_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_prices_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_prices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      corrections: {
        Row: {
          action: string
          created_at: string
          created_by: string
          id: string
          photo_id: string
          polygon: Json
          product_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          created_by?: string
          id?: string
          photo_id: string
          polygon: Json
          product_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          created_by?: string
          id?: string
          photo_id?: string
          polygon?: Json
          product_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corrections_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrections_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      count_lines: {
        Row: {
          claude_count: number | null
          confidence: number | null
          created_at: string
          final_count: number | null
          flag_reason: string | null
          flagged: boolean
          id: string
          photo_ids: string[]
          product_id: string
          sam_count: number | null
          session_id: string
          user_count: number | null
        }
        Insert: {
          claude_count?: number | null
          confidence?: number | null
          created_at?: string
          final_count?: number | null
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          photo_ids?: string[]
          product_id: string
          sam_count?: number | null
          session_id: string
          user_count?: number | null
        }
        Update: {
          claude_count?: number | null
          confidence?: number | null
          created_at?: string
          final_count?: number | null
          flag_reason?: string | null
          flagged?: boolean
          id?: string
          photo_ids?: string[]
          product_id?: string
          sam_count?: number | null
          session_id?: string
          user_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "count_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "count_lines_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      count_sessions: {
        Row: {
          confirmed_at: string | null
          created_at: string
          error: string | null
          id: string
          kind: string
          processed_at: string | null
          progress: Json | null
          status: string
          supplier: string | null
          supplier_id: string | null
          user_id: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          processed_at?: string | null
          progress?: Json | null
          status?: string
          supplier?: string | null
          supplier_id?: string | null
          user_id?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          processed_at?: string | null
          progress?: Json | null
          status?: string
          supplier?: string | null
          supplier_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "count_sessions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      damage_reports: {
        Row: {
          box: Json
          confidence: number | null
          created_at: string
          damage_type: string
          description: string | null
          id: string
          photo_id: string
          polygon: Json | null
          product_id: string | null
          session_id: string
          status: string
          units: number
        }
        Insert: {
          box: Json
          confidence?: number | null
          created_at?: string
          damage_type: string
          description?: string | null
          id?: string
          photo_id: string
          polygon?: Json | null
          product_id?: string | null
          session_id: string
          status?: string
          units?: number
        }
        Update: {
          box?: Json
          confidence?: number | null
          created_at?: string
          damage_type?: string
          description?: string | null
          id?: string
          photo_id?: string
          polygon?: Json | null
          product_id?: string | null
          session_id?: string
          status?: string
          units?: number
        }
        Relationships: [
          {
            foreignKeyName: "damage_reports_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_reports_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_reports_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      detections: {
        Row: {
          created_at: string
          id: string
          photo_id: string
          polygon: Json
          product_id: string | null
          score: number | null
          source: string
        }
        Insert: {
          created_at?: string
          id?: string
          photo_id: string
          polygon: Json
          product_id?: string | null
          score?: number | null
          source: string
        }
        Update: {
          created_at?: string
          id?: string
          photo_id?: string
          polygon?: Json
          product_id?: string | null
          score?: number | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "detections_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detections_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_lines: {
        Row: {
          description: string
          expected_count: number | null
          id: string
          invoice_id: string
          line_total: number | null
          match_note: string | null
          paid_price: number | null
          position: number
          product_id: string | null
          quantity: number
          reference_price: number | null
          reference_source: string | null
          unit: string | null
          unit_price: number | null
          units_per_pack: number | null
        }
        Insert: {
          description: string
          expected_count?: number | null
          id?: string
          invoice_id: string
          line_total?: number | null
          match_note?: string | null
          paid_price?: number | null
          position?: number
          product_id?: string | null
          quantity: number
          reference_price?: number | null
          reference_source?: string | null
          unit?: string | null
          unit_price?: number | null
          units_per_pack?: number | null
        }
        Update: {
          description?: string
          expected_count?: number | null
          id?: string
          invoice_id?: string
          line_total?: number | null
          match_note?: string | null
          paid_price?: number | null
          position?: number
          product_id?: string | null
          quantity?: number
          reference_price?: number | null
          reference_source?: string | null
          unit?: string | null
          unit_price?: number | null
          units_per_pack?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          currency: string
          error: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          parsed: Json | null
          session_id: string
          status: string
          storage_path: string
          supplier: string | null
        }
        Insert: {
          created_at?: string
          currency?: string
          error?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          parsed?: Json | null
          session_id: string
          status?: string
          storage_path: string
          supplier?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          error?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          parsed?: Json | null
          session_id?: string
          status?: string
          storage_path?: string
          supplier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          created_at: string
          height: number | null
          id: string
          kind: string
          preview_path: string | null
          processed_at: string | null
          quality_flags: Json
          session_id: string
          storage_path: string
          width: number | null
        }
        Insert: {
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          preview_path?: string | null
          processed_at?: string | null
          quality_flags?: Json
          session_id: string
          storage_path: string
          width?: number | null
        }
        Update: {
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          preview_path?: string | null
          processed_at?: string | null
          quality_flags?: Json
          session_id?: string
          storage_path?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "photos_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      product_batches: {
        Row: {
          batch: string | null
          best_before: string
          created_at: string
          id: string
          photo_id: string | null
          product_id: string
          quantity: number | null
          session_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          batch?: string | null
          best_before: string
          created_at?: string
          id?: string
          photo_id?: string | null
          product_id: string
          quantity?: number | null
          session_id?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          batch?: string | null
          best_before?: string
          created_at?: string
          id?: string
          photo_id?: string | null
          product_id?: string
          quantity?: number | null
          session_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_batches_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_batches_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_batches_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "count_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          category: string
          created_at: string
          id: string
          name: string
          pack_type: string
          reference_image_path: string | null
          unit_price: number | null
          units_per_pack: number | null
        }
        Insert: {
          barcode?: string | null
          category: string
          created_at?: string
          id?: string
          name: string
          pack_type?: string
          reference_image_path?: string | null
          unit_price?: number | null
          units_per_pack?: number | null
        }
        Update: {
          barcode?: string | null
          category?: string
          created_at?: string
          id?: string
          name?: string
          pack_type?: string
          reference_image_path?: string | null
          unit_price?: number | null
          units_per_pack?: number | null
        }
        Relationships: []
      }
      sales: {
        Row: {
          created_at: string
          id: string
          net_sales: number | null
          product_id: string
          quantity: number
          sold_on: string
          source: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          net_sales?: number | null
          product_id: string
          quantity: number
          sold_on: string
          source: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          net_sales?: number | null
          product_id?: string
          quantity?: number
          sold_on?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_levels: {
        Row: {
          min_level: number
          par_level: number
          product_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          min_level?: number
          par_level?: number
          product_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          min_level?: number
          par_level?: number
          product_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_levels_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      handoff_put: {
        Args: { p_refresh_token: string; p_secret: string }
        Returns: undefined
      }
      handoff_take: { Args: { p_secret: string }; Returns: string }
      stock_loss: {
        Args: never
        Returns: {
          counted: number
          counted_at: string
          delivered: number
          expected: number
          gap: number
          gap_value: number
          name: string
          pack_type: string
          previous_at: string
          previous_count: number
          product_id: string
          simulated: boolean
          sold: number
          unit_price: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
