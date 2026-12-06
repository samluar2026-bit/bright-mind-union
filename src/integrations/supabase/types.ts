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
      ads: {
        Row: {
          ad_type: string
          body: string
          campaign: string
          clicks: number
          created_at: string
          cta: string
          ends_at: string | null
          id: string
          image_url: string | null
          impressions: number
          is_active: boolean
          link_url: string
          placement: string
          starts_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          ad_type?: string
          body?: string
          campaign?: string
          clicks?: number
          created_at?: string
          cta?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          is_active?: boolean
          link_url: string
          placement?: string
          starts_at?: string | null
          title: string
        }
        Update: {
          ad_type?: string
          body?: string
          campaign?: string
          clicks?: number
          created_at?: string
          cta?: string
          ends_at?: string | null
          id?: string
          image_url?: string | null
          impressions?: number
          is_active?: boolean
          link_url?: string
          placement?: string
          starts_at?: string | null
          title?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          is_active: boolean
          level: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          level?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_active?: boolean
          level?: string
          title?: string
        }
        Relationships: []
      }
      api_providers: {
        Row: {
          default_model: string | null
          fallback_models: string[]
          id: string
          is_enabled: boolean
          name: string
          notes: string
          purpose: string
          secret_name: string | null
          slug: string
          updated_at: string
          vision_models: string[]
        }
        ComputedFields: never
        Insert: {
          default_model?: string | null
          fallback_models?: string[]
          id?: string
          is_enabled?: boolean
          name: string
          notes?: string
          purpose?: string
          secret_name?: string | null
          slug: string
          updated_at?: string
          vision_models?: string[]
        }
        Update: {
          default_model?: string | null
          fallback_models?: string[]
          id?: string
          is_enabled?: boolean
          name?: string
          notes?: string
          purpose?: string
          secret_name?: string | null
          slug?: string
          updated_at?: string
          vision_models?: string[]
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target?: string | null
        }
        Relationships: []
      }
      chat_shared_responses: {
        Row: {
          content: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          revoked_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          token?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          token?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          model: string | null
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model?: string | null
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string | null
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          tool_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tool_slug: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          tool_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          attachments: NonNullable<Json>
          content: string
          conversation_id: string
          created_at: string
          id: string
          model: string | null
          reasoning: string
          role: string
          sources: NonNullable<Json>
          steps: NonNullable<Json>
          thought_ms: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          model?: string | null
          reasoning?: string
          role: string
          sources?: NonNullable<Json>
          steps?: NonNullable<Json>
          thought_ms?: number | null
          user_id?: string
        }
        Update: {
          attachments?: NonNullable<Json>
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          model?: string | null
          reasoning?: string
          role?: string
          sources?: NonNullable<Json>
          steps?: NonNullable<Json>
          thought_ms?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          provider: string
          provider_payment_id: string | null
          status: string
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          provider: string
          provider_payment_id?: string | null
          status: string
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          provider?: string
          provider_payment_id?: string | null
          status?: string
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          allowed_models: string[]
          badge: string
          created_at: string
          currency: string
          daily_tool_runs: number
          features: string[]
          history_days: number | null
          id: string
          is_active: boolean
          is_featured: boolean
          max_file_mb: number
          monthly_images: number
          monthly_messages: number
          name: string
          no_ads: boolean
          price_monthly: number
          price_yearly: number
          priority: number
          provider_price_monthly_id: string | null
          provider_price_yearly_id: string | null
          rank: number
          slug: string
          tagline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_models?: string[]
          badge?: string
          created_at?: string
          currency?: string
          daily_tool_runs?: number
          features?: string[]
          history_days?: number | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          max_file_mb?: number
          monthly_images?: number
          monthly_messages?: number
          name: string
          no_ads?: boolean
          price_monthly?: number
          price_yearly?: number
          priority?: number
          provider_price_monthly_id?: string | null
          provider_price_yearly_id?: string | null
          rank?: number
          slug: string
          tagline?: string
          updated_at?: string
        }
        Update: {
          allowed_models?: string[]
          badge?: string
          created_at?: string
          currency?: string
          daily_tool_runs?: number
          features?: string[]
          history_days?: number | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          max_file_mb?: number
          monthly_images?: number
          monthly_messages?: number
          name?: string
          no_ads?: boolean
          price_monthly?: number
          price_yearly?: number
          priority?: number
          provider_price_monthly_id?: string | null
          provider_price_yearly_id?: string | null
          rank?: number
          slug?: string
          tagline?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          email_notifications: boolean
          id: string
          language: string
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_notifications?: boolean
          id: string
          language?: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_notifications?: boolean
          id?: string
          language?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          billing_period: string
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          id: string
          plan_id: string
          provider: string
          provider_subscription_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_period?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan_id: string
          provider?: string
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_period?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan_id?: string
          provider?: string
          provider_subscription_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      test_bot_sessions: {
        Row: {
          created_at: string
          credits_remaining: number
          input_tokens: number
          instructions: string
          last_model: string | null
          last_seen_at: string
          output_tokens: number
          purpose: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_remaining?: number
          input_tokens?: number
          instructions?: string
          last_model?: string | null
          last_seen_at?: string
          output_tokens?: number
          purpose?: string
          session_id: string
        }
        Update: {
          created_at?: string
          credits_remaining?: number
          input_tokens?: number
          instructions?: string
          last_model?: string | null
          last_seen_at?: string
          output_tokens?: number
          purpose?: string
          session_id?: string
        }
        Relationships: []
      }
      tool_runs: {
        Row: {
          created_at: string
          id: string
          input: NonNullable<Json>
          output: string
          tool_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input?: NonNullable<Json>
          output?: string
          tool_slug: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          input?: NonNullable<Json>
          output?: string
          tool_slug?: string
          user_id?: string
        }
        Relationships: []
      }
      tools: {
        Row: {
          is_active: boolean
          min_plan_rank: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          is_active?: boolean
          min_plan_rank?: number
          slug: string
          updated_at?: string
        }
        Update: {
          is_active?: boolean
          min_plan_rank?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      usage_records: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          model: string | null
          provider: string | null
          status: string
          tokens_in: number
          tokens_out: number
          tool_slug: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          model?: string | null
          provider?: string | null
          status?: string
          tokens_in?: number
          tokens_out?: number
          tool_slug?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          model?: string | null
          provider?: string | null
          status?: string
          tokens_in?: number
          tokens_out?: number
          tool_slug?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_memories: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_memory_settings: {
        Row: {
          enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_first_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      consume_test_bot_credits: {
        Args: {
          p_amount: number
          p_input_tokens: number
          p_model: string
          p_output_tokens: number
          p_session_id: string
        }
        Returns: number
      }
      current_plan_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      record_ad_event: {
        Args: { _ad_id: string; _kind: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
