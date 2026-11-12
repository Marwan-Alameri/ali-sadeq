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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          description: string | null
          icon: string | null
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          description?: string | null
          icon?: string | null
          id: string
          name: string
          sort_order?: number
        }
        Update: {
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      credit_accounts: {
        Row: {
          balance: number
          credit_limit: number
          requested_by: string | null
          requested_limit: number | null
          review_note: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          credit_limit?: number
          requested_by?: string | null
          requested_limit?: number | null
          review_note?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          credit_limit?: number
          requested_by?: string | null
          requested_limit?: number | null
          review_note?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          actor_id: string | null
          amount: number
          created_at: string
          id: string
          kind: string
          order_id: string | null
          reference: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          amount: number
          created_at?: string
          id?: string
          kind: string
          order_id?: string | null
          reference: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          order_id?: string | null
          reference?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_ledger_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "credit_accounts"
            referencedColumns: ["user_id"]
          },
        ]
      }
      order_financials: {
        Row: {
          base_sar: number
          base_yer: number
          commission_sar: number
          commission_yer: number
          order_id: string
          rate_sar: number
          rate_yer: number
        }
        Insert: {
          base_sar: number
          base_yer: number
          commission_sar: number
          commission_yer: number
          order_id: string
          rate_sar: number
          rate_yer: number
        }
        Update: {
          base_sar?: number
          base_yer?: number
          commission_sar?: number
          commission_yer?: number
          order_id?: string
          rate_sar?: number
          rate_yer?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_financials_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          cartons_reserved: number | null
          id: number
          is_half: boolean
          is_piece: boolean
          name: string
          order_id: string
          price_sar: number
          price_yer: number
          product_id: number | null
          quantity: number
          unit_title: string
        }
        Insert: {
          cartons_reserved?: number | null
          id?: number
          is_half?: boolean
          is_piece?: boolean
          name: string
          order_id: string
          price_sar: number
          price_yer: number
          product_id?: number | null
          quantity: number
          unit_title: string
        }
        Update: {
          cartons_reserved?: number | null
          id?: number
          is_half?: boolean
          is_piece?: boolean
          name?: string
          order_id?: string
          price_sar?: number
          price_yer?: number
          product_id?: number | null
          quantity?: number
          unit_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          courier_name: string | null
          courier_phone: string | null
          created_at: string
          customer_name: string
          delivery_fee_sar: number
          delivery_fee_yer: number
          delivery_zone: string
          id: string
          neighborhood: string
          notes: string | null
          order_number: string
          payment_method: string
          payment_ref: string | null
          phone: string
          status: string
          subtotal_sar: number
          subtotal_yer: number
          total_sar: number
          total_yer: number
          updated_at: string
          user_id: string
        }
        Insert: {
          courier_name?: string | null
          courier_phone?: string | null
          created_at?: string
          customer_name?: string
          delivery_fee_sar?: number
          delivery_fee_yer?: number
          delivery_zone?: string
          id?: string
          neighborhood?: string
          notes?: string | null
          order_number?: string
          payment_method?: string
          payment_ref?: string | null
          phone?: string
          status?: string
          subtotal_sar?: number
          subtotal_yer?: number
          total_sar?: number
          total_yer?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          courier_name?: string | null
          courier_phone?: string | null
          created_at?: string
          customer_name?: string
          delivery_fee_sar?: number
          delivery_fee_yer?: number
          delivery_zone?: string
          id?: string
          neighborhood?: string
          notes?: string | null
          order_number?: string
          payment_method?: string
          payment_ref?: string | null
          phone?: string
          status?: string
          subtotal_sar?: number
          subtotal_yer?: number
          total_sar?: number
          total_yer?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_receipts: {
        Row: {
          id: string
          image_hash: string
          order_id: string
          reference: string
          storage_path: string
          user_id: string
          verified_at: string
        }
        Insert: {
          id?: string
          image_hash: string
          order_id: string
          reference: string
          storage_path: string
          user_id: string
          verified_at?: string
        }
        Update: {
          id?: string
          image_hash?: string
          order_id?: string
          reference?: string
          storage_path?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          allow_half: boolean
          allow_piece: boolean
          category_id: string
          created_at: string
          expiry_date: string | null
          id: number
          image_url: string | null
          is_popular: boolean
          name: string
          piece_label: string
          piece_price_sar: number
          piece_price_yer: number
          pieces_per_carton: number
          price_sar: number
          price_yer: number
          sales_count: number
          stock_cartons: number
          unit_type: string
          yer_fixed: boolean
        }
        Insert: {
          allow_half?: boolean
          allow_piece?: boolean
          category_id: string
          created_at?: string
          expiry_date?: string | null
          id?: number
          image_url?: string | null
          is_popular?: boolean
          name: string
          piece_label?: string
          piece_price_sar?: number
          piece_price_yer?: number
          pieces_per_carton?: number
          price_sar?: number
          price_yer?: number
          sales_count?: number
          stock_cartons?: number
          unit_type?: string
          yer_fixed?: boolean
        }
        Update: {
          allow_half?: boolean
          allow_piece?: boolean
          category_id?: string
          created_at?: string
          expiry_date?: string | null
          id?: number
          image_url?: string | null
          is_popular?: boolean
          name?: string
          piece_label?: string
          piece_price_sar?: number
          piece_price_yer?: number
          pieces_per_carton?: number
          price_sar?: number
          price_yer?: number
          sales_count?: number
          stock_cartons?: number
          unit_type?: string
          yer_fixed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          shop_name: string | null
        }
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          shop_name?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          shop_name?: string | null
        }
        Relationships: []
      }
      receipt_checks: {
        Row: {
          blocked: boolean
          created_at: string
          id: string
          order_id: string
          user_id: string
        }
        Insert: {
          blocked?: boolean
          created_at?: string
          id?: string
          order_id: string
          user_id: string
        }
        Update: {
          blocked?: boolean
          created_at?: string
          id?: string
          order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      store_administrators: {
        Row: {
          created_at: string
          created_by: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_administrators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          haseb_point_name: string
          haseb_point_number: string
          id: boolean
          kuraimi_sar_account_name: string
          kuraimi_sar_account_number: string
          kuraimi_yer_account_name: string
          kuraimi_yer_account_number: string
          sar_pricing: boolean
          sar_rate: number
          updated_at: string
        }
        Insert: {
          haseb_point_name?: string
          haseb_point_number?: string
          id?: boolean
          kuraimi_sar_account_name?: string
          kuraimi_sar_account_number?: string
          kuraimi_yer_account_name?: string
          kuraimi_yer_account_number?: string
          sar_pricing?: boolean
          sar_rate?: number
          updated_at?: string
        }
        Update: {
          haseb_point_name?: string
          haseb_point_number?: string
          id?: boolean
          kuraimi_sar_account_name?: string
          kuraimi_sar_account_number?: string
          kuraimi_yer_account_name?: string
          kuraimi_yer_account_number?: string
          sar_pricing?: boolean
          sar_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
      whatsapp_account_state: {
        Row: {
          can_send: boolean
          event: string
          id: boolean
          updated_at: string
        }
        Insert: {
          can_send?: boolean
          event: string
          id?: boolean
          updated_at?: string
        }
        Update: {
          can_send?: boolean
          event?: string
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_inbound_messages: {
        Row: {
          body: Json
          id: string
          media_id: string | null
          received_at: string
          sender: string
        }
        Insert: {
          body: Json
          id: string
          media_id?: string | null
          received_at?: string
          sender: string
        }
        Update: {
          body?: Json
          id?: string
          media_id?: string | null
          received_at?: string
          sender?: string
        }
        Relationships: []
      }
      whatsapp_jobs: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          delivered_at: string | null
          error: Json | null
          id: string
          next_attempt_at: string
          order_id: string | null
          payload: Json
          provider_id: string | null
          read_at: string | null
          recipient: string
          sent_at: string | null
          state: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          delivered_at?: string | null
          error?: Json | null
          id?: string
          next_attempt_at?: string
          order_id?: string | null
          payload: Json
          provider_id?: string | null
          read_at?: string | null
          recipient: string
          sent_at?: string | null
          state?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          delivered_at?: string | null
          error?: Json | null
          id?: string
          next_attempt_at?: string
          order_id?: string | null
          payload?: Json
          provider_id?: string | null
          read_at?: string | null
          recipient?: string
          sent_at?: string | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_jobs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_status_events: {
        Row: {
          delivery_id: string
          errors: Json | null
          provider_id: string
          provider_time: string
          status: string
        }
        Insert: {
          delivery_id: string
          errors?: Json | null
          provider_id: string
          provider_time: string
          status: string
        }
        Update: {
          delivery_id?: string
          errors?: Json | null
          provider_id?: string
          provider_time?: string
          status?: string
        }
        Relationships: []
      }
      whatsapp_webhook_events: {
        Row: {
          delivery_id: string
          event: string
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        Insert: {
          delivery_id: string
          event: string
          next_attempt_at?: string
          payload: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          delivery_id?: string
          event?: string
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_sar_rate: { Args: never; Returns: number }
      can_manage_orders: { Args: never; Returns: boolean }
      commission_rate: {
        Args: { p_currency: string; p_method: string; p_total: number }
        Returns: number
      }
      finalize_payment_receipt: {
        Args: {
          p_hash: string
          p_order: string
          p_path: string
          p_ref: string
          p_user: string
        }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_platform_admin: { Args: never; Returns: boolean }
      is_store_manager: { Args: never; Returns: boolean }
      manage_store_administrator: {
        Args: { p_enabled: boolean; p_user: string }
        Returns: undefined
      }
      place_order: {
        Args: {
          p_courier_name: string
          p_courier_phone: string
          p_items: Json
          p_method: string
          p_neighborhood: string
          p_notes: string
          p_phone: string
          p_zone: string
        }
        Returns: Json
      }
      record_credit_payment: {
        Args: { p_amount: number; p_reference: string; p_user: string }
        Returns: undefined
      }
      request_credit: {
        Args: { p_limit: number; p_user: string }
        Returns: undefined
      }
      reset_store_operations: { Args: never; Returns: undefined }
      review_credit: {
        Args: { p_approve: boolean; p_note: string; p_user: string }
        Returns: undefined
      }
      save_payment_settings: {
        Args: {
          p_name: string
          p_number: string
          p_rate: number
          p_sar_name: string
          p_sar_number: string
          p_sar_pricing: boolean
          p_yer_name: string
          p_yer_number: string
        }
        Returns: undefined
      }
      save_store_settings: {
        Args: {
          p_name: string
          p_number: string
          p_rate: number
          p_sar_pricing: boolean
        }
        Returns: undefined
      }
      set_credit_limit: {
        Args: { p_limit: number; p_user: string }
        Returns: undefined
      }
      set_order_courier: {
        Args: { p_name: string; p_order_id: string; p_phone: string }
        Returns: undefined
      }
      set_order_status: {
        Args: { p_order_id: string; p_status: string }
        Returns: undefined
      }
      submit_payment: {
        Args: { p_order_id: string; p_ref: string }
        Returns: undefined
      }
      whatsapp_claim_job: {
        Args: { p_id: string }
        Returns: {
          attempts: number
          created_at: string
          dedupe_key: string
          delivered_at: string | null
          error: Json | null
          id: string
          next_attempt_at: string
          order_id: string | null
          payload: Json
          provider_id: string | null
          read_at: string | null
          recipient: string
          sent_at: string | null
          state: string
        }[]
        SetofOptions: {
          from: "*"
          to: "whatsapp_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      whatsapp_digits: { Args: { p: string }; Returns: string }
      whatsapp_finish_job: {
        Args: { p_id: string; p_provider: string }
        Returns: undefined
      }
      whatsapp_process_delivery: {
        Args: { p_delivery: string }
        Returns: undefined
      }
      whatsapp_reconcile: { Args: { p_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin" | "credit" | "customer"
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
      app_role: ["admin", "credit", "customer"],
    },
  },
} as const
