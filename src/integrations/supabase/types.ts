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
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      fund_requests: {
        Row: {
          admin_note: string
          amount: number
          created_at: string
          id: string
          method: string
          reference: string
          reviewed_at: string | null
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          amount: number
          created_at?: string
          id?: string
          method?: string
          reference?: string
          reviewed_at?: string | null
          status?: string
          type: string
          user_id: string
        }
        Update: {
          admin_note?: string
          amount?: number
          created_at?: string
          id?: string
          method?: string
          reference?: string
          reviewed_at?: string | null
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      holdings: {
        Row: {
          avg_price: number
          id: string
          quantity: number
          stock_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_price?: number
          id?: string
          quantity?: number
          stock_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avg_price?: number
          id?: string
          quantity?: number
          stock_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "holdings_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          commission: number
          created_at: string
          id: string
          price: number
          quantity: number
          realized_pl: number
          side: string
          status: string
          stock_id: string
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commission?: number
          created_at?: string
          id?: string
          price: number
          quantity: number
          realized_pl?: number
          side: string
          status?: string
          stock_id: string
          total: number
          user_id: string
        }
        Update: {
          commission?: number
          created_at?: string
          id?: string
          price?: number
          quantity?: number
          realized_pl?: number
          side?: string
          status?: string
          stock_id?: string
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          created_at: string
          id: number
          price: number
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          price: number
          stock_id: string
        }
        Update: {
          created_at?: string
          id?: number
          price?: number
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string
          avatar_url: string | null
          bo_account: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          nid: string
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          avatar_url?: string | null
          bo_account?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          nid?: string
          phone?: string
          status?: string
        }
        Update: {
          address?: string
          avatar_url?: string | null
          bo_account?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          nid?: string
          phone?: string
          status?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          commission_rate: number
          deposit_instructions: string
          id: number
          market_open: boolean
          min_deposit: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_rate?: number
          deposit_instructions?: string
          id?: number
          market_open?: boolean
          min_deposit?: number
          updated_at?: string
        }
        Update: {
          commission_rate?: number
          deposit_instructions?: string
          id?: number
          market_open?: boolean
          min_deposit?: number
          updated_at?: string
        }
        Relationships: []
      }
      stocks: {
        Row: {
          category: string
          created_at: string
          high: number
          id: string
          is_active: boolean
          low: number
          name: string
          open_price: number
          prev_close: number
          price: number
          sector: string
          symbol: string
          updated_at: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          high: number
          id?: string
          is_active?: boolean
          low: number
          name: string
          open_price: number
          prev_close: number
          price: number
          sector?: string
          symbol: string
          updated_at?: string
          volume?: number
        }
        Update: {
          category?: string
          created_at?: string
          high?: number
          id?: string
          is_active?: boolean
          low?: number
          name?: string
          open_price?: number
          prev_close?: number
          price?: number
          sector?: string
          symbol?: string
          updated_at?: string
          volume?: number
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          id: string
          note: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          id?: string
          note?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          id?: string
          note?: string
          type?: string
          user_id?: string
        }
        Relationships: []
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
      wallets: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_balance: {
        Args: { _amount: number; _note: string; _type: string; _user: string }
        Returns: undefined
      }
      admin_adjust_holding: {
        Args: { _avg: number; _delta: number; _stock: string; _user: string }
        Returns: undefined
      }
      admin_new_trading_day: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_review_fund: {
        Args: { _approve: boolean; _id: string; _note: string }
        Returns: undefined
      }
      admin_set_role: {
        Args: { _make_admin: boolean; _user: string }
        Returns: undefined
      }
      admin_update_price: {
        Args: { _price: number; _stock: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      place_order: {
        Args: { _quantity: number; _side: string; _stock_id: string }
        Returns: string
      }
      request_fund: {
        Args: {
          _amount: number
          _method: string
          _reference: string
          _type: string
        }
        Returns: string
      }
      require_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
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
