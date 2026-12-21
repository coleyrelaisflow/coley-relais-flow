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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_settings: {
        Row: {
          auto_activate: boolean
          id: boolean
          pin_hash: string
          pin_salt: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_activate?: boolean
          id?: boolean
          pin_hash: string
          pin_salt: string
          updated_at?: string
        }
        Update: {
          auto_activate?: boolean
          id?: boolean
          pin_hash?: string
          pin_salt?: string
          updated_at?: string
        }
        Relationships: []
      }
      merchant_locks: {
        Row: {
          pin_hash: string
          pin_salt: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          pin_hash: string
          pin_salt: string
          updated_at?: string
          user_id: string
        }
        Update: {
          pin_hash?: string
          pin_salt?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      merchants: {
        Row: {
          activations_count: number
          created_at: string
          email: string
          name: string
          paid_until: string | null
          trial_ends_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activations_count?: number
          created_at?: string
          email?: string
          name?: string
          paid_until?: string | null
          trial_ends_at?: string
          user_id: string
        }
        Update: {
          activations_count?: number
          created_at?: string
          email?: string
          name?: string
          paid_until?: string | null
          trial_ends_at?: string
          user_id?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount_collected: number | null
          created_at: string
          customer_name: string
          customer_whatsapp: string
          delivered_at: string | null
          delivery_fee: number
          id: string
          item: string
          note: string
          payment_method: string | null
          product_id: string | null
          quantity: number
          relay_id: string | null
          sale_type: string
          status: string
          total_amount: number
          updated_at: string
          user_id: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          amount_collected?: number | null
          created_at?: string
          customer_name: string
          customer_whatsapp?: string
          delivered_at?: string | null
          delivery_fee?: number
          id?: string
          item: string
          note?: string
          payment_method?: string | null
          product_id?: string | null
          quantity?: number
          relay_id?: string | null
          sale_type?: string
          status?: string
          total_amount?: number
          updated_at?: string
          user_id?: string
          zone?: string
        }
        Update: {
          amount_collected?: number | null
          created_at?: string
          customer_name?: string
          customer_whatsapp?: string
          delivered_at?: string | null
          delivery_fee?: number
          id?: string
          item?: string
          note?: string
          payment_method?: string | null
          product_id?: string | null
          quantity?: number
          relay_id?: string | null
          sale_type?: string
          status?: string
          total_amount?: number
          updated_at?: string
          user_id?: string
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_relay_id_fkey"
            columns: ["relay_id"]
            isOneToOne: false
            referencedRelation: "relays"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          operator: string
          processed_at: string | null
          status: string
          transaction_ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          operator: string
          processed_at?: string | null
          status?: string
          transaction_ref: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          operator?: string
          processed_at?: string | null
          status?: string
          transaction_ref?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          created_at: string
          id: string
          low_stock_threshold: number
          name: string
          price: number
          stock: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          low_stock_threshold?: number
          name: string
          price?: number
          stock?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          low_stock_threshold?: number
          name?: string
          price?: number
          stock?: number
          user_id?: string
        }
        Relationships: []
      }
      relay_parcels: {
        Row: {
          amount_due: number
          commission: number
          customer_name: string
          customer_whatsapp: string
          deposited_at: string
          description: string
          id: string
          payment_method: string | null
          picked_up_at: string | null
          pickup_code: string
          sender_name: string
          sender_phone: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_due?: number
          commission?: number
          customer_name: string
          customer_whatsapp?: string
          deposited_at?: string
          description?: string
          id?: string
          payment_method?: string | null
          picked_up_at?: string | null
          pickup_code: string
          sender_name: string
          sender_phone?: string
          status?: string
          user_id?: string
        }
        Update: {
          amount_due?: number
          commission?: number
          customer_name?: string
          customer_whatsapp?: string
          deposited_at?: string
          description?: string
          id?: string
          payment_method?: string | null
          picked_up_at?: string | null
          pickup_code?: string
          sender_name?: string
          sender_phone?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      relays: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          phone: string
          user_id: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          name: string
          phone?: string
          user_id?: string
          zone?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          phone?: string
          user_id?: string
          zone?: string
        }
        Relationships: []
      }
      seller_settings: {
        Row: {
          activity: string
          created_at: string
          dial_code: string
          phone: string
          shop_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity?: string
          created_at?: string
          dial_code?: string
          phone?: string
          shop_name?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          activity?: string
          created_at?: string
          dial_code?: string
          phone?: string
          shop_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      settlements: {
        Row: {
          amount_received: number
          created_at: string
          day: string
          id: string
          relay_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_received?: number
          created_at?: string
          day: string
          id?: string
          relay_id: string
          user_id?: string
        }
        Update: {
          amount_received?: number
          created_at?: string
          day?: string
          id?: string
          relay_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_relay_id_fkey"
            columns: ["relay_id"]
            isOneToOne: false
            referencedRelation: "relays"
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
      [_ in never]: never
    }
    Functions: {
      has_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      order_status_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          status: string
          total: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
