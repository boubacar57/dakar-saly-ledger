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
  public: {
    Tables: {
      accounts: {
        Row: {
          establishment_id: string
          id: string
          name: string
          opening_balance: number
          type: string
        }
        ComputedFields: never
        Insert: {
          establishment_id: string
          id?: string
          name: string
          opening_balance?: number
          type: string
        }
        Update: {
          establishment_id?: string
          id?: string
          name?: string
          opening_balance?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          action: string
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          establishment_id: string | null
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          establishment_id?: string | null
          id?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          establishment_id?: string | null
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          active: boolean
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          kind: string
          name: string
        }
        Update: {
          active?: boolean
          id?: string
          kind?: string
          name?: string
        }
        Relationships: []
      }
      entries: {
        Row: {
          account_id: string | null
          amount: number
          amount_ht: number
          category_id: string | null
          collector_id: string | null
          collector_role: string | null
          created_at: string
          created_by: string
          delivery_fee: number
          description: string | null
          due_date: string | null
          entry_date: string
          establishment_id: string | null
          id: string
          kind: string
          order_ref: string | null
          payment_method: string | null
          receipt_path: string | null
          remitted_at: string | null
          remitted_by: string | null
          reverses_id: string | null
          seq: number
          status: string
          supplier: string | null
          to_account_id: string | null
          to_remit: boolean
          transaction_ref: string | null
          vat_amount: number
          vat_deductible: boolean
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          amount_ht?: number
          category_id?: string | null
          collector_id?: string | null
          collector_role?: string | null
          created_at?: string
          created_by: string
          delivery_fee?: number
          description?: string | null
          due_date?: string | null
          entry_date?: string
          establishment_id?: string | null
          id?: string
          kind: string
          order_ref?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          remitted_at?: string | null
          remitted_by?: string | null
          reverses_id?: string | null
          seq?: never
          status?: string
          supplier?: string | null
          to_account_id?: string | null
          to_remit?: boolean
          transaction_ref?: string | null
          vat_amount?: number
          vat_deductible?: boolean
          vat_rate?: number
        }
        Update: {
          account_id?: string | null
          amount?: number
          amount_ht?: number
          category_id?: string | null
          collector_id?: string | null
          collector_role?: string | null
          created_at?: string
          created_by?: string
          delivery_fee?: number
          description?: string | null
          due_date?: string | null
          entry_date?: string
          establishment_id?: string | null
          id?: string
          kind?: string
          order_ref?: string | null
          payment_method?: string | null
          receipt_path?: string | null
          remitted_at?: string | null
          remitted_by?: string | null
          reverses_id?: string | null
          seq?: never
          status?: string
          supplier?: string | null
          to_account_id?: string | null
          to_remit?: boolean
          transaction_ref?: string | null
          vat_amount?: number
          vat_deductible?: boolean
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: true
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      establishments: {
        Row: {
          city: Database["public"]["Enums"]["city"]
          concept: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          city: Database["public"]["Enums"]["city"]
          concept: string
          id: string
          name: string
        }
        Update: {
          city?: Database["public"]["Enums"]["city"]
          concept?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      owner_designation: {
        Row: {
          email: string
          id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id: number
          user_id?: string | null
        }
        Update: {
          email?: string
          id?: number
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          id: number
          show_vat_on_receipts: boolean
          vat_enabled: boolean
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          show_vat_on_receipts?: boolean
          vat_enabled?: boolean
          vat_rate?: number
        }
        Update: {
          id?: number
          show_vat_on_receipts?: boolean
          vat_enabled?: boolean
          vat_rate?: number
        }
        Relationships: []
      }
      user_cities: {
        Row: {
          city: Database["public"]["Enums"]["city"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: Database["public"]["Enums"]["city"]
          user_id: string
        }
        Update: {
          city?: Database["public"]["Enums"]["city"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_cities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_establishments: {
        Row: {
          establishment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          establishment_id: string
          user_id: string
        }
        Update: {
          establishment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_establishments_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_establishments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          balance: number | null
          establishment_id: string | null
          id: string | null
          name: string | null
          opening_balance: number | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: never
          establishment_id?: string | null
          id?: string | null
          name?: string | null
          opening_balance?: number | null
          type?: string | null
        }
        Update: {
          balance?: never
          establishment_id?: string | null
          id?: string | null
          name?: string | null
          opening_balance?: number | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accounts_establishment_id_fkey"
            columns: ["establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      account_for: { Args: { _est: string; _method: string }; Returns: string }
      can_access_receipt: {
        Args: { _name: string; _uid: string }
        Returns: boolean
      }
      can_manage_est: { Args: { _est: string; _uid: string }; Returns: boolean }
      create_collection: {
        Args: {
          p_amount: number
          p_delivery_fee: number
          p_est: string
          p_method: string
          p_order_ref: string
          p_personal: boolean
          p_ref: string
        }
        Returns: string
      }
      create_expense: {
        Args: {
          p_account: string
          p_amount: number
          p_category: string
          p_date: string
          p_description: string
          p_due_date: string
          p_est: string
          p_method: string
          p_receipt_path: string
          p_status: string
          p_supplier: string
          p_vat_deductible: boolean
          p_vat_rate: number
        }
        Returns: string
      }
      create_income: {
        Args: {
          p_account: string
          p_amount: number
          p_category: string
          p_date: string
          p_description: string
          p_est: string
          p_method: string
        }
        Returns: string
      }
      create_transfer: {
        Args: {
          p_amount: number
          p_date: string
          p_description: string
          p_from: string
          p_to: string
        }
        Returns: string
      }
      current_vat_rate: { Args: Record<PropertyKey, never>; Returns: number }
      dakar_today: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_cashier_of: { Args: { _est: string; _uid: string }; Returns: boolean }
      is_driver_of: { Args: { _est: string; _uid: string }; Returns: boolean }
      log_activity: {
        Args: {
          _action: string
          _details: Json
          _entity: string
          _est: string
          _id: string
        }
        Returns: undefined
      }
      pay_expense: {
        Args: { p_account: string; p_entry: string }
        Returns: undefined
      }
      remit_collection: { Args: { p_entry: string }; Returns: undefined }
      reverse_entry: {
        Args: { p_entry: string; p_reason: string }
        Returns: string
      }
      set_opening_balance: {
        Args: { p_account: string; p_amount: number }
        Returns: undefined
      }
      set_staff_access: {
        Args: {
          p_cities: Database["public"]["Enums"]["city"][]
          p_establishments: string[]
          p_role: Database["public"]["Enums"]["app_role"]
          p_user: string
        }
        Returns: undefined
      }
      vat_split: {
        Args: { _rate: number; _ttc: number }
        Returns: {
          ht: number
          vat: number
        }[]
      }
    }
    Enums: {
      app_role: "owner" | "accountant" | "cashier" | "driver"
      city: "dakar" | "saly"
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
  public: {
    Enums: {
      app_role: ["owner", "accountant", "cashier", "driver"],
      city: ["dakar", "saly"],
    },
  },
} as const
