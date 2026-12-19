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
      activity_log: {
        Row: {
          category: string
          id: string
          kind: string
          minutes: number | null
          occurred_at: string
          occurred_on: string
          ref_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          id?: string
          kind: string
          minutes?: number | null
          occurred_at?: string
          occurred_on: string
          ref_id?: string | null
          title: string
          user_id?: string
        }
        Update: {
          category?: string
          id?: string
          kind?: string
          minutes?: number | null
          occurred_at?: string
          occurred_on?: string
          ref_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      checklist_completions: {
        Row: {
          completed_at: string
          completed_on: string
          id: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          completed_on: string
          id?: string
          item_id: string
          user_id?: string
        }
        Update: {
          completed_at?: string
          completed_on?: string
          id?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_completions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "checklist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_items: {
        Row: {
          completed_at: string | null
          created_at: string
          detail: string
          group_label: string
          id: string
          kind: string
          metric_key: string
          parent_id: string | null
          sort_order: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          detail?: string
          group_label?: string
          id?: string
          kind: string
          metric_key?: string
          parent_id?: string | null
          sort_order?: number
          title: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          detail?: string
          group_label?: string
          id?: string
          kind?: string
          metric_key?: string
          parent_id?: string | null
          sort_order?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          classroom_url: string
          code: string
          created_at: string
          exam_date: string | null
          exam_title: string
          id: string
          next_deadline: string | null
          next_deadline_title: string
          sort_order: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_url?: string
          code: string
          created_at?: string
          exam_date?: string | null
          exam_title?: string
          id?: string
          next_deadline?: string | null
          next_deadline_title?: string
          sort_order?: number
          title?: string
          user_id?: string
        }
        Update: {
          classroom_url?: string
          code?: string
          created_at?: string
          exam_date?: string | null
          exam_title?: string
          id?: string
          next_deadline?: string | null
          next_deadline_title?: string
          sort_order?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      evaluations: {
        Row: {
          cost_per_task: number | null
          created_at: string
          failure_rate: number | null
          id: string
          latency_ms: number | null
          notes: string
          pass_rate: number | null
          run_on: string
          source: string
          system: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          cost_per_task?: number | null
          created_at?: string
          failure_rate?: number | null
          id?: string
          latency_ms?: number | null
          notes?: string
          pass_rate?: number | null
          run_on?: string
          source?: string
          system: string
          user_id?: string
          version?: string
        }
        Update: {
          cost_per_task?: number | null
          created_at?: string
          failure_rate?: number | null
          id?: string
          latency_ms?: number | null
          notes?: string
          pass_rate?: number | null
          run_on?: string
          source?: string
          system?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      experiments: {
        Row: {
          config: string
          created_at: string
          id: string
          model: string
          objective: string
          observations: string
          prompt: string
          run_on: string
          title: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          config?: string
          created_at?: string
          id?: string
          model?: string
          objective?: string
          observations?: string
          prompt?: string
          run_on?: string
          title: string
          user_id?: string
          version?: string
        }
        Update: {
          config?: string
          created_at?: string
          id?: string
          model?: string
          objective?: string
          observations?: string
          prompt?: string
          run_on?: string
          title?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      lab_items: {
        Row: {
          created_at: string
          id: string
          kind: string
          notes: string
          subtitle: string
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          notes?: string
          subtitle?: string
          title: string
          url?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          notes?: string
          subtitle?: string
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      outreach_leads: {
        Row: {
          channel: string
          company: string
          created_at: string
          date_sent: string
          id: string
          name: string
          notes: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          company?: string
          created_at?: string
          date_sent?: string
          id?: string
          name: string
          notes?: string
          status?: string
          user_id?: string
        }
        Update: {
          channel?: string
          company?: string
          created_at?: string
          date_sent?: string
          id?: string
          name?: string
          notes?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      pins: {
        Row: {
          created_at: string
          group_name: string
          icon: string
          id: string
          label: string
          page: string
          shortcut: string
          sort_order: number
          url: string
          user_id: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_name?: string
          icon?: string
          id?: string
          label: string
          page?: string
          shortcut?: string
          sort_order?: number
          url: string
          user_id?: string
          visible?: boolean
        }
        Update: {
          created_at?: string
          group_name?: string
          icon?: string
          id?: string
          label?: string
          page?: string
          shortcut?: string
          sort_order?: number
          url?: string
          user_id?: string
          visible?: boolean
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          deploy_url: string
          description: string
          id: string
          is_flagship: boolean
          links: NonNullable<Json>
          name: string
          notes: string
          repo_url: string
          sort_order: number
          start_date: string | null
          status: string
          target_date: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deploy_url?: string
          description?: string
          id?: string
          is_flagship?: boolean
          links?: NonNullable<Json>
          name: string
          notes?: string
          repo_url?: string
          sort_order?: number
          start_date?: string | null
          status?: string
          target_date?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          deploy_url?: string
          description?: string
          id?: string
          is_flagship?: boolean
          links?: NonNullable<Json>
          name?: string
          notes?: string
          repo_url?: string
          sort_order?: number
          start_date?: string | null
          status?: string
          target_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      red_team_entries: {
        Row: {
          attempt: string
          category: string
          created_at: string
          id: string
          observations: string
          result: string
          target_system: string
          technique: string
          tested_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt?: string
          category?: string
          created_at?: string
          id?: string
          observations?: string
          result?: string
          target_system: string
          technique?: string
          tested_on?: string
          user_id?: string
        }
        Update: {
          attempt?: string
          category?: string
          created_at?: string
          id?: string
          observations?: string
          result?: string
          target_system?: string
          technique?: string
          tested_on?: string
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          description: string
          due_date: string | null
          id: string
          minutes: number | null
          notes: string
          priority: string
          project_id: string | null
          recurrence_rule: string
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          minutes?: number | null
          notes?: string
          priority?: string
          project_id?: string | null
          recurrence_rule?: string
          status?: string
          title: string
          user_id?: string
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          minutes?: number | null
          notes?: string
          priority?: string
          project_id?: string | null
          recurrence_rule?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      update_reads: {
        Row: {
          id: string
          item_key: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_key: string
          read_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          item_key?: string
          read_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          settings: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          settings?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      weekly_diagnostics: {
        Row: {
          cause: string
          created_at: string
          id: string
          metric: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          cause: string
          created_at?: string
          id?: string
          metric: string
          user_id?: string
          week_start: string
        }
        Update: {
          cause?: string
          created_at?: string
          id?: string
          metric?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
