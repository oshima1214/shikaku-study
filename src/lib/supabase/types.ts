// 0001_profiles_classes.sql と 0002_study_data.sql と 0003_chat.sql に合わせた手書きの型。
// 列権限のため profiles / classes は `select *` できない。列を明示すること。

type Role = 'student' | 'teacher';

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: Role | null;
          display_name: string;
          account_name: string;
          weekly_goal_minutes: number;
          pet_id: string;
          pet_motion: string;
          share_study_time: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          role?: Role | null;
          display_name: string;
          account_name: string;
          weekly_goal_minutes?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          role?: Role | null;
          display_name?: string;
          account_name?: string;
          weekly_goal_minutes?: number;
          pet_id?: string;
          pet_motion?: string;
          share_study_time?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      classes: {
        Row: {
          id: string;
          name: string;
          student_code: string;
          teacher_code: string;
          created_by: string | null;
          closed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          student_code: string;
          teacher_code: string;
          created_by?: string | null;
          closed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          student_code?: string;
          teacher_code?: string;
          created_by?: string | null;
          closed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      class_teachers: {
        Row: { class_id: string; teacher_id: string };
        Insert: { class_id: string; teacher_id: string };
        Update: { class_id?: string; teacher_id?: string };
        Relationships: [];
      };
      class_members: {
        Row: { class_id: string; student_id: string; joined_at: string };
        Insert: { class_id: string; student_id: string; joined_at?: string };
        Update: { class_id?: string; student_id?: string; joined_at?: string };
        Relationships: [];
      };
      certifications: {
        Row: {
          id: string;
          student_id: string;
          name: string;
          exam_date: string | null;
          ended_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id?: string;
          name: string;
          exam_date?: string | null;
          ended_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          name?: string;
          exam_date?: string | null;
          ended_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      study_logs: {
        Row: {
          id: string;
          student_id: string;
          certification_id: string;
          studied_on: string;
          minutes: number;
          memo: string | null;
          score: number | null;
          max_score: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id?: string;
          certification_id: string;
          studied_on: string;
          minutes: number;
          memo?: string | null;
          score?: number | null;
          max_score?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          certification_id?: string;
          studied_on?: string;
          minutes?: number;
          memo?: string | null;
          score?: number | null;
          max_score?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      plan_items: {
        Row: {
          id: string;
          student_id: string;
          certification_id: string;
          due_on: string;
          title: string;
          done_at: string | null;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id?: string;
          certification_id: string;
          due_on: string;
          title: string;
          done_at?: string | null;
          position?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          certification_id?: string;
          due_on?: string;
          title?: string;
          done_at?: string | null;
          position?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      cert_units: {
        Row: {
          id: string;
          student_id: string;
          certification_id: string;
          section: string | null;
          title: string;
          status: number;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id?: string;
          certification_id: string;
          section?: string | null;
          title: string;
          status?: number;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          certification_id?: string;
          section?: string | null;
          title?: string;
          status?: number;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      study_schedules: {
        Row: {
          id: string;
          student_id: string;
          certification_id: string;
          exam_date: string;
          created_at: string;
          replanned_at: string | null;
        };
        Insert: {
          id?: string;
          student_id?: string;
          certification_id: string;
          exam_date: string;
          created_at?: string;
          replanned_at?: string | null;
        };
        Update: {
          id?: string;
          student_id?: string;
          certification_id?: string;
          exam_date?: string;
          created_at?: string;
          replanned_at?: string | null;
        };
        Relationships: [];
      };
      schedule_tasks: {
        Row: {
          id: string;
          student_id: string;
          certification_id: string;
          unit_id: string | null;
          due_on: string;
          kind: string;
          title: string;
          position: number;
          done_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id?: string;
          certification_id: string;
          unit_id?: string | null;
          due_on: string;
          kind: string;
          title: string;
          position?: number;
          done_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          certification_id?: string;
          unit_id?: string | null;
          due_on?: string;
          kind?: string;
          title?: string;
          position?: number;
          done_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          class_id: string;
          sender_id: string | null;
          sender_name: string;
          sender_is_teacher: boolean;
          body: string | null;
          attachment_path: string | null;
          attachment_name: string | null;
          attachment_size: number | null;
          attachment_type: string | null;
          attachment_deleted_at: string | null;
          created_at: string;
        };
        // sender_name / sender_is_teacher / created_at はトリガーが上書きするが、列は NOT NULL
        Insert: {
          id?: string;
          class_id: string;
          sender_id?: string | null;
          sender_name?: string;
          sender_is_teacher?: boolean;
          body?: string | null;
          attachment_path?: string | null;
          attachment_name?: string | null;
          attachment_size?: number | null;
          attachment_type?: string | null;
          attachment_deleted_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          class_id?: string;
          sender_id?: string | null;
          sender_name?: string;
          sender_is_teacher?: boolean;
          body?: string | null;
          attachment_path?: string | null;
          attachment_name?: string | null;
          attachment_size?: number | null;
          attachment_type?: string | null;
          attachment_deleted_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_reads: {
        Row: { user_id: string; class_id: string; last_read_at: string };
        Insert: { user_id: string; class_id: string; last_read_at: string };
        Update: { user_id?: string; class_id?: string; last_read_at?: string };
        Relationships: [];
      };
      ai_conversations: {
        Row: { id: string; student_id: string; title: string; created_at: string; updated_at: string };
        Insert: { id?: string; student_id?: string; title: string; created_at?: string; updated_at?: string };
        Update: { title?: string; updated_at?: string };
        Relationships: [];
      };
      ai_messages: {
        Row: { id: string; conversation_id: string; role: 'user' | 'model'; content: string; created_at: string };
        // created_at はトリガーが上書きする
        Insert: { id?: string; conversation_id: string; role: 'user' | 'model'; content: string; created_at?: string };
        Update: never;
        Relationships: [];
      };
      notification_settings: {
        Row: {
          user_id: string;
          daily_enabled: boolean;
          daily_time: string;
          daily_message: string;
          idle_enabled: boolean;
          idle_days: number;
          idle_message: string;
          last_sent_on: string | null;
          updated_at: string;
        };
        // last_sent_on は本人が書けない（service_role の mark_notified だけ）。updated_at はトリガーが上書きする
        Insert: {
          user_id?: string;
          daily_enabled?: boolean;
          daily_time?: string;
          daily_message?: string;
          idle_enabled?: boolean;
          idle_days?: number;
          idle_message?: string;
        };
        Update: {
          daily_enabled?: boolean;
          daily_time?: string;
          daily_message?: string;
          idle_enabled?: boolean;
          idle_days?: number;
          idle_message?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; created_at: string };
        Insert: { id?: string; user_id?: string; endpoint: string; p256dh: string; auth: string; created_at?: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      set_role_student: { Args: Record<string, never>; Returns: undefined };
      get_my_profile: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          role: Role | null;
          display_name: string;
          account_name: string;
          weekly_goal_minutes: number;
          pet_id: string;
          pet_motion: string;
          share_study_time: boolean;
        }[];
      };
      get_student_goal: { Args: { p_student: string }; Returns: number };
      replace_schedule_tasks: {
        Args: {
          p_cert: string;
          p_exam_date: string;
          p_tasks: { unit_id: string | null; due_on: string; kind: string; title: string; position: number }[];
        };
        Returns: number;
      };
      class_overdue_counts: { Args: { p_class: string }; Returns: { student_id: string; overdue: number }[] };
      schedule_counts: {
        Args: { p_student: string; p_cert?: string | null; p_until?: string | null; p_from?: string | null };
        Returns: { done: number; total: number }[];
      };
      set_schedule_task_done: { Args: { p_task: string; p_done: boolean }; Returns: undefined };
      class_week_ranking: { Args: Record<string, never>; Returns: unknown };
      class_week_ranking_for: { Args: { p_class: string }; Returns: unknown };
      sole_open_classes: { Args: Record<string, never>; Returns: { id: string; name: string }[] };
      advance_cert_units: {
        Args: { p_cert: string; p_ids: string[]; p_status: number };
        Returns: number;
      };
      insert_cert_units: {
        Args: { p_cert: string; p_units: { section: string | null; title: string }[]; p_only_if_empty: boolean };
        Returns: number;
      };
      create_class: {
        Args: { p_name: string };
        Returns: Database['public']['Tables']['classes']['Row'];
      };
      join_class: { Args: { p_code: string }; Returns: string };
      join_class_as_teacher: { Args: { p_code: string }; Returns: string };
      leave_class: { Args: Record<string, never>; Returns: undefined };
      remove_student: {
        Args: { p_class: string; p_student: string };
        Returns: undefined;
      };
      close_class: { Args: { p_class: string }; Returns: undefined };
      get_class_codes: {
        Args: { p_class: string };
        Returns: { student_code: string; teacher_code: string }[];
      };
      get_class_students: {
        Args: { p_class: string };
        Returns: { id: string; display_name: string; account_name: string }[];
      };
      mark_chat_read: { Args: { p_class: string }; Returns: undefined };
      chat_unread_count: { Args: Record<string, never>; Returns: number };
      chat_storage_files: {
        Args: Record<string, never>;
        Returns: { path: string; size: number; created_at: string }[];
      };
      mark_attachments_deleted: { Args: { p_paths: string[] }; Returns: undefined };
      release_storage_ownership: { Args: { p_user: string }; Returns: undefined };
      consume_ai_quota: { Args: { p_limit: number }; Returns: number };
      refund_ai_quota: { Args: { p_student: string }; Returns: undefined };
      ai_quota_remaining: { Args: { p_limit: number }; Returns: number };
      save_push_subscription: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string }; Returns: undefined };
      due_notifications: {
        Args: { p_now: string };
        Returns: { user_id: string; kind: 'idle' | 'daily'; body: string }[];
      };
      mark_notified: { Args: { p_user: string; p_now: string }; Returns: boolean };
      subscriptions_for: {
        Args: { p_user: string };
        Returns: { id: string; endpoint: string; p256dh: string; auth: string }[];
      };
      delete_subscription: { Args: { p_id: string }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Profile = {
  id: string;
  role: Role | null;
  display_name: string;
  account_name: string;
  weekly_goal_minutes: number;
  pet_id: string;
  pet_motion: string;
  share_study_time: boolean;
};
