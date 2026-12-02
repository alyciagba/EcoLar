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
      diary_entries: {
        Row: {
          activities_summary: string
          amount_spent: number
          created_at: string
          entry_date: string
          expense_category: string
          id: string
          labor_description: string
          materials_description: string
          notes: string
          perceived_waste: string
          photo_path: string | null
          problems_found: string
          project_id: string
          stage_id: string | null
          stage_label: string
          updated_at: string
          user_id: string
          weather_observed: string
        }
        ComputedFields: never
        Insert: {
          activities_summary?: string
          amount_spent?: number
          created_at?: string
          entry_date?: string
          expense_category?: string
          id?: string
          labor_description?: string
          materials_description?: string
          notes?: string
          perceived_waste?: string
          photo_path?: string | null
          problems_found?: string
          project_id: string
          stage_id?: string | null
          stage_label: string
          updated_at?: string
          user_id: string
          weather_observed?: string
        }
        Update: {
          activities_summary?: string
          amount_spent?: number
          created_at?: string
          entry_date?: string
          expense_category?: string
          id?: string
          labor_description?: string
          materials_description?: string
          notes?: string
          perceived_waste?: string
          photo_path?: string | null
          problems_found?: string
          project_id?: string
          stage_id?: string | null
          stage_label?: string
          updated_at?: string
          user_id?: string
          weather_observed?: string
        }
        Relationships: [
          {
            foreignKeyName: "diary_entries_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "diary_entries_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "diary_entries_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "diary_entries_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_stage_summary"
            referencedColumns: ["stage_id", "project_id", "user_id"]
          },
        ]
      }
      improvement_catalog: {
        Row: {
          applicable_goals: string[]
          applicable_stages: string[]
          applicable_work_types: string[]
          assumptions_text: string
          category: string
          co2_avoided_kg: number
          created_at: string
          default_estimated_cost: number
          default_estimated_savings: number
          difficulty: string
          explanation: string
          id: string
          ideal_timing: string
          is_active: boolean
          slug: string
          sort_order: number
          title: string
          updated_at: string
          waste_avoided_kg: number
          water_saved_liters: number
        }
        ComputedFields: never
        Insert: {
          applicable_goals?: string[]
          applicable_stages?: string[]
          applicable_work_types?: string[]
          assumptions_text: string
          category: string
          co2_avoided_kg?: number
          created_at?: string
          default_estimated_cost?: number
          default_estimated_savings?: number
          difficulty: string
          explanation: string
          id?: string
          ideal_timing: string
          is_active?: boolean
          slug: string
          sort_order?: number
          title: string
          updated_at?: string
          waste_avoided_kg?: number
          water_saved_liters?: number
        }
        Update: {
          applicable_goals?: string[]
          applicable_stages?: string[]
          applicable_work_types?: string[]
          assumptions_text?: string
          category?: string
          co2_avoided_kg?: number
          created_at?: string
          default_estimated_cost?: number
          default_estimated_savings?: number
          difficulty?: string
          explanation?: string
          id?: string
          ideal_timing?: string
          is_active?: boolean
          slug?: string
          sort_order?: number
          title?: string
          updated_at?: string
          waste_avoided_kg?: number
          water_saved_liters?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_project_id: string | null
          avatar_path: string | null
          created_at: string
          full_name: string
          id: string
          theme_preference: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_project_id?: string | null
          avatar_path?: string | null
          created_at?: string
          full_name?: string
          id: string
          theme_preference?: string
          updated_at?: string
        }
        Update: {
          active_project_id?: string | null
          avatar_path?: string | null
          created_at?: string
          full_name?: string
          id?: string
          theme_preference?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_project_fkey"
            columns: ["active_project_id", "id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "profiles_active_project_fkey"
            columns: ["active_project_id", "id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      project_alerts: {
        Row: {
          alert_type: string
          created_at: string
          dedup_key: string | null
          expires_at: string | null
          explanation: string
          id: string
          is_resolved: boolean
          metadata: NonNullable<Json>
          project_id: string
          recommended_action: string
          resolved_at: string | null
          severity: string
          source: string
          source_diary_id: string | null
          source_task_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string
          dedup_key?: string | null
          expires_at?: string | null
          explanation: string
          id?: string
          is_resolved?: boolean
          metadata?: NonNullable<Json>
          project_id: string
          recommended_action: string
          resolved_at?: string | null
          severity?: string
          source?: string
          source_diary_id?: string | null
          source_task_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          dedup_key?: string | null
          expires_at?: string | null
          explanation?: string
          id?: string
          is_resolved?: boolean
          metadata?: NonNullable<Json>
          project_id?: string
          recommended_action?: string
          resolved_at?: string | null
          severity?: string
          source?: string
          source_diary_id?: string | null
          source_task_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_alerts_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_alerts_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_alerts_source_diary_fkey"
            columns: ["source_diary_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "project_alerts_source_task_fkey"
            columns: ["source_task_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id", "project_id", "user_id"]
          },
        ]
      }
      project_change_logs: {
        Row: {
          change_type: string
          created_at: string
          id: string
          new_values: NonNullable<Json>
          previous_values: NonNullable<Json>
          project_id: string
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          change_type: string
          created_at?: string
          id?: string
          new_values?: NonNullable<Json>
          previous_values?: NonNullable<Json>
          project_id: string
          summary: string
          user_id: string
        }
        Update: {
          change_type?: string
          created_at?: string
          id?: string
          new_values?: NonNullable<Json>
          previous_values?: NonNullable<Json>
          project_id?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_change_logs_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_change_logs_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      project_expenses: {
        Row: {
          amount_paid: number
          category: string
          created_at: string
          description: string
          diary_entry_id: string | null
          expense_date: string
          high_waste_risk: boolean
          id: string
          origin: string
          project_id: string
          quantity: number | null
          stage_id: string | null
          stage_label: string
          supplier: string | null
          unit: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          category: string
          created_at?: string
          description: string
          diary_entry_id?: string | null
          expense_date?: string
          high_waste_risk?: boolean
          id?: string
          origin?: string
          project_id: string
          quantity?: number | null
          stage_id?: string | null
          stage_label: string
          supplier?: string | null
          unit?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_paid?: number
          category?: string
          created_at?: string
          description?: string
          diary_entry_id?: string | null
          expense_date?: string
          high_waste_risk?: boolean
          id?: string
          origin?: string
          project_id?: string
          quantity?: number | null
          stage_id?: string | null
          stage_label?: string
          supplier?: string | null
          unit?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_expenses_diary_entry_fkey"
            columns: ["diary_entry_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "diary_entries"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "project_expenses_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_expenses_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_expenses_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "project_expenses_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_stage_summary"
            referencedColumns: ["stage_id", "project_id", "user_id"]
          },
        ]
      }
      project_improvements: {
        Row: {
          adopted_at: string | null
          assumptions_text: string
          catalog_id: string | null
          category: string
          co2_avoided_kg: number
          created_at: string
          estimated_cost: number
          estimated_savings: number
          id: string
          implemented_at: string | null
          project_id: string
          recorded_savings: number | null
          relevance_reason: string
          status: string
          title: string
          updated_at: string
          user_id: string
          waste_avoided_kg: number
          water_saved_liters: number
        }
        ComputedFields: never
        Insert: {
          adopted_at?: string | null
          assumptions_text?: string
          catalog_id?: string | null
          category: string
          co2_avoided_kg?: number
          created_at?: string
          estimated_cost?: number
          estimated_savings?: number
          id?: string
          implemented_at?: string | null
          project_id: string
          recorded_savings?: number | null
          relevance_reason?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
          waste_avoided_kg?: number
          water_saved_liters?: number
        }
        Update: {
          adopted_at?: string | null
          assumptions_text?: string
          catalog_id?: string | null
          category?: string
          co2_avoided_kg?: number
          created_at?: string
          estimated_cost?: number
          estimated_savings?: number
          id?: string
          implemented_at?: string | null
          project_id?: string
          recorded_savings?: number | null
          relevance_reason?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          waste_avoided_kg?: number
          water_saved_liters?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_improvements_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "improvement_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_improvements_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_improvements_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      project_plan_proposals: {
        Row: {
          approach_key: string
          assumptions: NonNullable<Json>
          created_at: string
          estimated_cost_max: number
          estimated_cost_min: number
          estimated_duration_weeks: number
          estimated_savings: number
          generated_by: string
          goal_alignment: string
          id: string
          is_selected: boolean
          limitations: NonNullable<Json>
          option_order: number
          plan_id: string
          project_id: string
          pros: NonNullable<Json>
          stage_allocation: NonNullable<Json>
          summary: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approach_key: string
          assumptions?: NonNullable<Json>
          created_at?: string
          estimated_cost_max: number
          estimated_cost_min: number
          estimated_duration_weeks: number
          estimated_savings?: number
          generated_by?: string
          goal_alignment?: string
          id?: string
          is_selected?: boolean
          limitations?: NonNullable<Json>
          option_order: number
          plan_id: string
          project_id: string
          pros?: NonNullable<Json>
          stage_allocation?: NonNullable<Json>
          summary: string
          title: string
          user_id: string
        }
        Update: {
          approach_key?: string
          assumptions?: NonNullable<Json>
          created_at?: string
          estimated_cost_max?: number
          estimated_cost_min?: number
          estimated_duration_weeks?: number
          estimated_savings?: number
          generated_by?: string
          goal_alignment?: string
          id?: string
          is_selected?: boolean
          limitations?: NonNullable<Json>
          option_order?: number
          plan_id?: string
          project_id?: string
          pros?: NonNullable<Json>
          stage_allocation?: NonNullable<Json>
          summary?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_plan_proposals_plan_fkey"
            columns: ["plan_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_plans"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "project_plan_proposals_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_plan_proposals_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      project_plans: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          project_id: string
          questionnaire_snapshot: NonNullable<Json>
          selected_proposal_id: string | null
          status: string
          updated_at: string
          user_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          project_id: string
          questionnaire_snapshot?: NonNullable<Json>
          selected_proposal_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
          version_number?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          project_id?: string
          questionnaire_snapshot?: NonNullable<Json>
          selected_proposal_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_plans_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_plans_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_plans_selected_proposal_fkey"
            columns: ["selected_proposal_id", "id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_plan_proposals"
            referencedColumns: ["id", "plan_id", "project_id", "user_id"]
          },
        ]
      }
      project_stages: {
        Row: {
          created_at: string
          id: string
          name: string
          planned_amount: number
          progress_pct: number
          project_id: string
          sort_order: number
          status: string
          updated_at: string
          user_id: string
          weight_pct: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          planned_amount?: number
          progress_pct?: number
          project_id: string
          sort_order?: number
          status?: string
          updated_at?: string
          user_id: string
          weight_pct: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          planned_amount?: number
          progress_pct?: number
          project_id?: string
          sort_order?: number
          status?: string
          updated_at?: string
          user_id?: string
          weight_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_stages_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_stages_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      project_tasks: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          description: string
          due_date: string | null
          id: string
          origin: string
          priority: string
          project_id: string
          stage_id: string | null
          status: string
          title: string
          updated_at: string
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
          origin?: string
          priority?: string
          project_id: string
          stage_id?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          origin?: string
          priority?: string
          project_id?: string
          stage_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_tasks_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_tasks_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "project_stages"
            referencedColumns: ["id", "project_id", "user_id"]
          },
          {
            foreignKeyName: "project_tasks_stage_fkey"
            columns: ["stage_id", "project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_stage_summary"
            referencedColumns: ["stage_id", "project_id", "user_id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string
          architectural_plan_level: string
          area_m2: number
          beneficiaries_count: number
          city: string
          climate_region: string
          created_at: string
          current_stage: string
          defined_materials: string
          expected_end_date: string | null
          has_electricity: boolean
          has_sanitation: boolean
          has_water: boolean
          id: string
          latitude: number | null
          longitude: number | null
          main_goal: string
          name: string
          priorities: string[]
          start_date: string
          state_uf: string
          status: string
          terrain_type: string
          total_budget: number
          updated_at: string
          user_id: string
          work_type: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          architectural_plan_level?: string
          area_m2: number
          beneficiaries_count?: number
          city: string
          climate_region?: string
          created_at?: string
          current_stage?: string
          defined_materials?: string
          expected_end_date?: string | null
          has_electricity?: boolean
          has_sanitation?: boolean
          has_water?: boolean
          id?: string
          latitude?: number | null
          longitude?: number | null
          main_goal: string
          name: string
          priorities?: string[]
          start_date?: string
          state_uf: string
          status?: string
          terrain_type?: string
          total_budget: number
          updated_at?: string
          user_id: string
          work_type: string
        }
        Update: {
          address?: string
          architectural_plan_level?: string
          area_m2?: number
          beneficiaries_count?: number
          city?: string
          climate_region?: string
          created_at?: string
          current_stage?: string
          defined_materials?: string
          expected_end_date?: string | null
          has_electricity?: boolean
          has_sanitation?: boolean
          has_water?: boolean
          id?: string
          latitude?: number | null
          longitude?: number | null
          main_goal?: string
          name?: string
          priorities?: string[]
          start_date?: string
          state_uf?: string
          status?: string
          terrain_type?: string
          total_budget?: number
          updated_at?: string
          user_id?: string
          work_type?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_project_overview: {
        Row: {
          area_m2: number | null
          city: string | null
          created_at: string | null
          current_stage: string | null
          diary_entries_count: number | null
          expected_end_date: string | null
          has_active_plan: boolean | null
          id: string | null
          latitude: number | null
          longitude: number | null
          main_goal: string | null
          name: string | null
          open_alerts_count: number | null
          pending_tasks_count: number | null
          real_progress_pct: number | null
          remaining_budget: number | null
          stages_count: number | null
          start_date: string | null
          state_uf: string | null
          status: string | null
          total_budget: number | null
          total_spent: number | null
          updated_at: string | null
          user_id: string | null
          work_type: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_project_stage_summary: {
        Row: {
          planned_amount: number | null
          progress_pct: number | null
          project_id: string | null
          remaining_amount: number | null
          sort_order: number | null
          spent_amount: number | null
          spent_pct: number | null
          stage_id: string | null
          stage_name: string | null
          status: string | null
          user_id: string | null
          weight_pct: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "project_stages_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "project_stages_project_user_fkey"
            columns: ["project_id", "user_id"]
            isOneToOne: false
            referencedRelation: "v_project_overview"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Functions: {
      activate_plan_proposal: {
        Args: { p_plan_id: string; p_proposal_id: string }
        Returns: Json
      }
      delete_own_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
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
  public: {
    Enums: {},
  },
} as const
