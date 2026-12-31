export type Json = string | number | boolean | null | {[key: string]: Json | undefined} | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  public: {
    Tables: {
      assistant_questions: {
        Row: {
          answer: string | null
          answered: boolean
          created_time: string
          id: number
          ip: string | null
          locale: string | null
          page: string
          question: string
          sources: string[]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered?: boolean
          created_time?: string
          id?: never
          ip?: string | null
          locale?: string | null
          page: string
          question: string
          sources?: string[]
          user_id?: string | null
        }
        Update: {
          answer?: string | null
          answered?: boolean
          created_time?: string
          id?: never
          ip?: string | null
          locale?: string | null
          page?: string
          question?: string
          sources?: string[]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'assistant_questions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      banned_emails: {
        Row: {
          ban_reason: string | null
          created_time: string
          email_hash: string
          expires_at: string | null
        }
        ComputedFields: never
        Insert: {
          ban_reason?: string | null
          created_time?: string
          email_hash: string
          expires_at?: string | null
        }
        Update: {
          ban_reason?: string | null
          created_time?: string
          email_hash?: string
          expires_at?: string | null
        }
        Relationships: []
      }
      banned_networks: {
        Row: {
          created_at: string
          device_token: string | null
          expires_at: string | null
          id: number
          network: unknown
          note: string | null
          source_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_token?: string | null
          expires_at?: string | null
          id?: never
          network?: unknown
          note?: string | null
          source_user_id?: string | null
        }
        Update: {
          created_at?: string
          device_token?: string | null
          expires_at?: string | null
          id?: never
          network?: unknown
          note?: string | null
          source_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'banned_networks_source_user_id_fkey'
            columns: ['source_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string | null
          content: NonNullable<Json>
          content_text: string
          cover_image_url: string | null
          created_time: string
          excerpt: string | null
          id: number
          notified_time: string | null
          published_time: string | null
          slug: string
          status: string
          title: string
          updated_time: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content?: NonNullable<Json>
          content_text?: string
          cover_image_url?: string | null
          created_time?: string
          excerpt?: string | null
          id?: never
          notified_time?: string | null
          published_time?: string | null
          slug: string
          status?: string
          title: string
          updated_time?: string
        }
        Update: {
          author_id?: string | null
          content?: NonNullable<Json>
          content_text?: string
          cover_image_url?: string | null
          created_time?: string
          excerpt?: string | null
          id?: never
          notified_time?: string | null
          published_time?: string | null
          slug?: string
          status?: string
          title?: string
          updated_time?: string
        }
        Relationships: [
          {
            foreignKeyName: 'blog_posts_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      bookmarked_searches: {
        Row: {
          created_time: string
          creator_id: string
          id: number
          last_checked_at: string | null
          last_notified_at: string | null
          location: Json | null
          search_filters: Json | null
          search_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          id?: never
          last_checked_at?: string | null
          last_notified_at?: string | null
          location?: Json | null
          search_filters?: Json | null
          search_name?: string | null
        }
        Update: {
          created_time?: string
          creator_id?: string
          id?: never
          last_checked_at?: string | null
          last_notified_at?: string | null
          location?: Json | null
          search_filters?: Json | null
          search_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'bookmarked_searches_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      causes: {
        Row: {
          creator_id: string | null
          id: number
          name: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          creator_id?: string | null
          id?: never
          name: string
          usage_count?: number
        }
        Update: {
          creator_id?: string | null
          id?: never
          name?: string
          usage_count?: number
        }
        Relationships: [
          {
            foreignKeyName: 'causes_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      causes_aliases: {
        Row: {
          alias: string
          created_time: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_time?: string
          option_id: number
        }
        Update: {
          alias?: string
          created_time?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'causes_aliases_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'causes'
            referencedColumns: ['id']
          },
        ]
      }
      causes_translations: {
        Row: {
          locale: string
          name: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          locale: string
          name: string
          option_id: number
        }
        Update: {
          locale?: string
          name?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'causes_translations_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'causes'
            referencedColumns: ['id']
          },
        ]
      }
      compatibility_answers: {
        Row: {
          created_time: string
          creator_id: string
          explanation: string | null
          id: number
          importance: number
          multiple_choice: number
          pref_choices: number[]
          question_id: number
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          explanation?: string | null
          id?: never
          importance: number
          multiple_choice: number
          pref_choices: number[]
          question_id: number
        }
        Update: {
          created_time?: string
          creator_id?: string
          explanation?: string | null
          id?: never
          importance?: number
          multiple_choice?: number
          pref_choices?: number[]
          question_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'compatibility_answers_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'compatibility_answers_question_id_fkey'
            columns: ['question_id']
            isOneToOne: false
            referencedRelation: 'compatibility_prompts'
            referencedColumns: ['id']
          },
        ]
      }
      compatibility_prompts: {
        Row: {
          answer_count: number | null
          answer_type: string
          category: string | null
          community_importance_score: number | null
          created_time: string
          creator_id: string | null
          id: number
          importance_score: number
          multiple_choice_options: Json | null
          question: string
        }
        ComputedFields: never
        Insert: {
          answer_count?: number | null
          answer_type?: string
          category?: string | null
          community_importance_score?: number | null
          created_time?: string
          creator_id?: string | null
          id?: never
          importance_score?: number
          multiple_choice_options?: Json | null
          question: string
        }
        Update: {
          answer_count?: number | null
          answer_type?: string
          category?: string | null
          community_importance_score?: number | null
          created_time?: string
          creator_id?: string | null
          id?: never
          importance_score?: number
          multiple_choice_options?: Json | null
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: 'compatibility_prompts_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      compatibility_prompts_pinned: {
        Row: {
          created_time: string
          id: number
          question_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          id?: never
          question_id: number
          user_id: string
        }
        Update: {
          created_time?: string
          id?: never
          question_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'compatibility_prompts_pinned_question_id_fkey'
            columns: ['question_id']
            isOneToOne: false
            referencedRelation: 'compatibility_prompts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'compatibility_prompts_pinned_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      compatibility_prompts_translations: {
        Row: {
          locale: string
          multiple_choice_options: Json | null
          question: string
          question_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          locale: string
          multiple_choice_options?: Json | null
          question: string
          question_id: number
          updated_at?: string
        }
        Update: {
          locale?: string
          multiple_choice_options?: Json | null
          question?: string
          question_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'fk_question'
            columns: ['question_id']
            isOneToOne: false
            referencedRelation: 'compatibility_prompts'
            referencedColumns: ['id']
          },
        ]
      }
      compatibility_scores: {
        Row: {
          created_time: string
          id: number
          modified_time: string
          prompt_score: number | null
          prompt_score_high: number | null
          prompt_score_low: number | null
          score: number | null
          score_high: number | null
          score_low: number | null
          shared_answers: number | null
          user_id_1: string
          user_id_2: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          id?: never
          modified_time?: string
          prompt_score?: number | null
          prompt_score_high?: number | null
          prompt_score_low?: number | null
          score?: number | null
          score_high?: number | null
          score_low?: number | null
          shared_answers?: number | null
          user_id_1: string
          user_id_2: string
        }
        Update: {
          created_time?: string
          id?: never
          modified_time?: string
          prompt_score?: number | null
          prompt_score_high?: number | null
          prompt_score_low?: number | null
          score?: number | null
          score_high?: number | null
          score_low?: number | null
          shared_answers?: number | null
          user_id_1?: string
          user_id_2?: string
        }
        Relationships: [
          {
            foreignKeyName: 'compatibility_scores_user_id_1_fkey'
            columns: ['user_id_1']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'compatibility_scores_user_id_2_fkey'
            columns: ['user_id_2']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      connection_interests: {
        Row: {
          connection_type: string
          created_at: string
          id: number
          target_user_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_type: string
          created_at?: string
          id?: never
          target_user_id: string
          user_id: string
        }
        Update: {
          connection_type?: string
          created_at?: string
          id?: never
          target_user_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'connection_interests_target_user_id_fkey'
            columns: ['target_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'connection_interests_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      contact: {
        Row: {
          content: Json | null
          created_time: string | null
          email: string | null
          id: string
          name: string | null
          subject: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content?: Json | null
          created_time?: string | null
          email?: string | null
          id?: string
          name?: string | null
          subject?: string | null
          user_id?: string | null
        }
        Update: {
          content?: Json | null
          created_time?: string | null
          email?: string | null
          id?: string
          name?: string | null
          subject?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'contact_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      deleted_users: {
        Row: {
          deleted_time: string
          follow_up_email: string | null
          follow_up_sent_time: string | null
          id: string
          reason_category: string | null
          reason_details: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          deleted_time?: string
          follow_up_email?: string | null
          follow_up_sent_time?: string | null
          id?: string
          reason_category?: string | null
          reason_details?: string | null
          username?: string | null
        }
        Update: {
          deleted_time?: string
          follow_up_email?: string | null
          follow_up_sent_time?: string | null
          id?: string
          reason_category?: string | null
          reason_details?: string | null
          username?: string | null
        }
        Relationships: []
      }
      donations: {
        Row: {
          admin_id: string | null
          amount_cents: number
          created_time: string
          donated_at: string
          fee_cents: number
          id: number
          note: string | null
          provider: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount_cents: number
          created_time?: string
          donated_at?: string
          fee_cents?: number
          id?: never
          note?: string | null
          provider?: string | null
          user_id?: string | null
        }
        Update: {
          admin_id?: string | null
          amount_cents?: number
          created_time?: string
          donated_at?: string
          fee_cents?: number
          id?: never
          note?: string | null
          provider?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'donations_admin_id_fkey'
            columns: ['admin_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'donations_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          notification_type: string | null
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          notification_type?: string | null
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          notification_type?: string | null
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'email_unsubscribe_tokens_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      events: {
        Row: {
          created_time: string
          creator_id: string | null
          description: string | null
          event_end_time: string | null
          event_start_time: string
          id: string
          is_public: boolean
          location_address: string | null
          location_type: string
          location_url: string | null
          max_participants: number | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id?: string | null
          description?: string | null
          event_end_time?: string | null
          event_start_time: string
          id?: string
          is_public?: boolean
          location_address?: string | null
          location_type: string
          location_url?: string | null
          max_participants?: number | null
          status?: string
          title: string
        }
        Update: {
          created_time?: string
          creator_id?: string | null
          description?: string | null
          event_end_time?: string | null
          event_start_time?: string
          id?: string
          is_public?: boolean
          location_address?: string | null
          location_type?: string
          location_url?: string | null
          max_participants?: number | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'events_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      events_participants: {
        Row: {
          event_id: string
          id: string
          rsvp_time: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          rsvp_time?: string
          status?: string
          user_id: string
        }
        Update: {
          event_id?: string
          id?: string
          rsvp_time?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'events_participants_event_id_fkey'
            columns: ['event_id']
            isOneToOne: false
            referencedRelation: 'events'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'events_participants_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      expenses: {
        Row: {
          admin_id: string | null
          amount_cents: number
          category: string
          created_time: string
          id: number
          label: string
          note: string | null
          spent_on: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          amount_cents: number
          category: string
          created_time?: string
          id?: never
          label: string
          note?: string | null
          spent_on: string
        }
        Update: {
          admin_id?: string | null
          amount_cents?: number
          category?: string
          created_time?: string
          id?: never
          label?: string
          note?: string | null
          spent_on?: string
        }
        Relationships: [
          {
            foreignKeyName: 'expenses_admin_id_fkey'
            columns: ['admin_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      forum_replies: {
        Row: {
          content: NonNullable<Json>
          created_time: string
          edited_time: string | null
          hidden: boolean
          hide_decided_by: string | null
          id: number
          thread_id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          hide_decided_by?: string | null
          id?: never
          thread_id: number
          user_id?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          hide_decided_by?: string | null
          id?: never
          thread_id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'forum_replies_thread_id_fkey'
            columns: ['thread_id']
            isOneToOne: false
            referencedRelation: 'forum_threads'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'forum_replies_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      forum_subscriptions: {
        Row: {
          created_time: string
          last_notified_time: string | null
          muted: boolean
          thread_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          last_notified_time?: string | null
          muted?: boolean
          thread_id: number
          user_id: string
        }
        Update: {
          created_time?: string
          last_notified_time?: string | null
          muted?: boolean
          thread_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'forum_subscriptions_thread_id_fkey'
            columns: ['thread_id']
            isOneToOne: false
            referencedRelation: 'forum_threads'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'forum_subscriptions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      forum_threads: {
        Row: {
          category: string
          content: NonNullable<Json>
          created_time: string
          edited_time: string | null
          hidden: boolean
          hide_decided_by: string | null
          id: number
          last_activity_time: string
          locked: boolean
          title: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          hide_decided_by?: string | null
          id?: never
          last_activity_time?: string
          locked?: boolean
          title: string
          user_id?: string | null
        }
        Update: {
          category?: string
          content?: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          hide_decided_by?: string | null
          id?: never
          last_activity_time?: string
          locked?: boolean
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'forum_threads_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      hidden_profiles: {
        Row: {
          created_time: string
          hidden_user_id: string
          hider_user_id: string
          id: number
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          hidden_user_id: string
          hider_user_id: string
          id?: never
        }
        Update: {
          created_time?: string
          hidden_user_id?: string
          hider_user_id?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: 'fk_hidden_profiles_hidden'
            columns: ['hidden_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'fk_hidden_profiles_hider'
            columns: ['hider_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      interests: {
        Row: {
          creator_id: string | null
          id: number
          name: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          creator_id?: string | null
          id?: never
          name: string
          usage_count?: number
        }
        Update: {
          creator_id?: string | null
          id?: never
          name?: string
          usage_count?: number
        }
        Relationships: [
          {
            foreignKeyName: 'interests_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      interests_aliases: {
        Row: {
          alias: string
          created_time: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_time?: string
          option_id: number
        }
        Update: {
          alias?: string
          created_time?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'interests_aliases_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'interests'
            referencedColumns: ['id']
          },
        ]
      }
      interests_translations: {
        Row: {
          locale: string
          name: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          locale: string
          name: string
          option_id: number
        }
        Update: {
          locale?: string
          name?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'interests_translations_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'interests'
            referencedColumns: ['id']
          },
        ]
      }
      job_applications: {
        Row: {
          about: string
          availability: string
          created_time: string
          id: number
          plan: string
          position: string
          rate: string
          updated_time: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          about: string
          availability: string
          created_time?: string
          id?: never
          plan: string
          position: string
          rate: string
          updated_time?: string
          user_id: string
        }
        Update: {
          about?: string
          availability?: string
          created_time?: string
          id?: never
          plan?: string
          position?: string
          rate?: string
          updated_time?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'job_applications_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      notification_template_translations: {
        Row: {
          created_time: string
          locale: string
          source_text: string
          template_id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          locale: string
          source_text: string
          template_id: string
          title?: string | null
        }
        Update: {
          created_time?: string
          locale?: string
          source_text?: string
          template_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'notification_template_translations_template_id_fkey'
            columns: ['template_id']
            isOneToOne: false
            referencedRelation: 'notification_templates'
            referencedColumns: ['id']
          },
        ]
      }
      notification_templates: {
        Row: {
          created_time: number
          data: Json | null
          id: string
          source_slug: string | null
          source_text: string
          source_type: string
          source_update_type: string | null
          source_user_avatar_url: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_time: number
          data?: Json | null
          id: string
          source_slug?: string | null
          source_text: string
          source_type: string
          source_update_type?: string | null
          source_user_avatar_url?: string | null
          title?: string | null
        }
        Update: {
          created_time?: number
          data?: Json | null
          id?: string
          source_slug?: string | null
          source_text?: string
          source_type?: string
          source_update_type?: string | null
          source_user_avatar_url?: string | null
          title?: string | null
        }
        Relationships: []
      }
      outreach_contacts: {
        Row: {
          created_time: string
          next_action: string | null
          stage: string | null
          updated_time: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          next_action?: string | null
          stage?: string | null
          updated_time?: string
          user_id: string
        }
        Update: {
          created_time?: string
          next_action?: string | null
          stage?: string | null
          updated_time?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'outreach_contacts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      outreach_sends: {
        Row: {
          context: NonNullable<Json>
          id: number
          kind: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: NonNullable<Json>
          id?: never
          kind: string
          sent_at?: string
          user_id: string
        }
        Update: {
          context?: NonNullable<Json>
          id?: never
          kind?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'outreach_sends_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      photo_verifications: {
        Row: {
          created_time: string
          decided_time: string | null
          failure_reason: string | null
          id: number
          photo_results: NonNullable<Json>
          photo_url: string
          provider: string
          provider_session_id: string | null
          required_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          decided_time?: string | null
          failure_reason?: string | null
          id?: never
          photo_results?: NonNullable<Json>
          photo_url: string
          provider: string
          provider_session_id?: string | null
          required_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_time?: string
          decided_time?: string | null
          failure_reason?: string | null
          id?: never
          photo_results?: NonNullable<Json>
          photo_url?: string
          provider?: string
          provider_session_id?: string | null
          required_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'photo_verifications_required_by_fkey'
            columns: ['required_by']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'photo_verifications_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      place_suggestions: {
        Row: {
          channel: string | null
          created_time: string
          id: number
          note: string | null
          place: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string | null
          created_time?: string
          id?: never
          note?: string | null
          place: string
          source: string
          user_id: string
        }
        Update: {
          channel?: string | null
          created_time?: string
          id?: never
          note?: string | null
          place?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'place_suggestions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      prebuilt_profile_contacts: {
        Row: {
          contact_hash: string
          created_time: string
          opted_out: boolean
        }
        ComputedFields: never
        Insert: {
          contact_hash: string
          created_time?: string
          opted_out?: boolean
        }
        Update: {
          contact_hash?: string
          created_time?: string
          opted_out?: boolean
        }
        Relationships: []
      }
      prebuilt_profiles: {
        Row: {
          claimed_by: string | null
          contact: string
          created_time: string
          expires_at: string
          first_name: string
          id: string
          matches: NonNullable<Json>
          profile: NonNullable<Json>
          source_url: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          claimed_by?: string | null
          contact: string
          created_time?: string
          expires_at: string
          first_name: string
          id?: string
          matches?: NonNullable<Json>
          profile: NonNullable<Json>
          source_url: string
          token_hash: string
        }
        Update: {
          claimed_by?: string | null
          contact?: string
          created_time?: string
          expires_at?: string
          first_name?: string
          id?: string
          matches?: NonNullable<Json>
          profile?: NonNullable<Json>
          source_url?: string
          token_hash?: string
        }
        Relationships: []
      }
      private_user_message_channel_members: {
        Row: {
          channel_id: number
          created_time: string
          id: number
          notify_after_time: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: number
          created_time?: string
          id?: never
          notify_after_time?: string
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          channel_id?: number
          created_time?: string
          id?: never
          notify_after_time?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'channel_id_fkey'
            columns: ['channel_id']
            isOneToOne: false
            referencedRelation: 'private_user_message_channels'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'private_user_message_channel_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      private_user_message_channels: {
        Row: {
          answer_reminder_time: string | null
          created_time: string
          id: number
          last_updated_time: string
          opener_review_passed: boolean | null
          short_no_welcome: boolean | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          answer_reminder_time?: string | null
          created_time?: string
          id?: never
          last_updated_time?: string
          opener_review_passed?: boolean | null
          short_no_welcome?: boolean | null
          title?: string | null
        }
        Update: {
          answer_reminder_time?: string | null
          created_time?: string
          id?: never
          last_updated_time?: string
          opener_review_passed?: boolean | null
          short_no_welcome?: boolean | null
          title?: string | null
        }
        Relationships: []
      }
      private_user_messages: {
        Row: {
          channel_id: number
          ciphertext: string | null
          created_time: string
          deleted: boolean | null
          edited_at: string | null
          id: number
          is_edited: boolean | null
          iv: string | null
          kind: string | null
          reactions: Json | null
          tag: string | null
          user_id: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          channel_id: number
          ciphertext?: string | null
          created_time?: string
          deleted?: boolean | null
          edited_at?: string | null
          id?: never
          is_edited?: boolean | null
          iv?: string | null
          kind?: string | null
          reactions?: Json | null
          tag?: string | null
          user_id?: string | null
          visibility?: string
        }
        Update: {
          channel_id?: number
          ciphertext?: string | null
          created_time?: string
          deleted?: boolean | null
          edited_at?: string | null
          id?: never
          is_edited?: boolean | null
          iv?: string | null
          kind?: string | null
          reactions?: Json | null
          tag?: string | null
          user_id?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: 'private_user_messages_channel_id_fkey'
            columns: ['channel_id']
            isOneToOne: false
            referencedRelation: 'private_user_message_channels'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'private_user_messages_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      private_user_seen_message_channels: {
        Row: {
          channel_id: number
          created_time: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: number
          created_time?: string
          id?: never
          user_id: string
        }
        Update: {
          channel_id?: number
          created_time?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'channel_id_fkey'
            columns: ['channel_id']
            isOneToOne: false
            referencedRelation: 'private_user_message_channels'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'private_user_seen_message_channels_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      private_users: {
        Row: {
          data: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'private_users_id_fkey'
            columns: ['id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_access: {
        Row: {
          created_time: string
          decided_time: string | null
          owner_id: string
          status: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          decided_time?: string | null
          owner_id: string
          status: string
          viewer_id: string
        }
        Update: {
          created_time?: string
          decided_time?: string | null
          owner_id?: string
          status?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_access_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_access_viewer_id_fkey'
            columns: ['viewer_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_causes: {
        Row: {
          id: number
          option_id: number
          profile_id: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          option_id: number
          profile_id: number
        }
        Update: {
          id?: never
          option_id?: number
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'profile_causes_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'causes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_causes_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_comments: {
        Row: {
          content: NonNullable<Json>
          created_time: string
          hidden: boolean
          id: number
          on_user_id: string
          reply_to_comment_id: number | null
          user_avatar_url: string | null
          user_id: string
          user_name: string
          user_username: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_time?: string
          hidden?: boolean
          id?: never
          on_user_id: string
          reply_to_comment_id?: number | null
          user_avatar_url?: string | null
          user_id: string
          user_name: string
          user_username: string
        }
        Update: {
          content?: NonNullable<Json>
          created_time?: string
          hidden?: boolean
          id?: never
          on_user_id?: string
          reply_to_comment_id?: number | null
          user_avatar_url?: string | null
          user_id?: string
          user_name?: string
          user_username?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_comments_on_user_id_fkey'
            columns: ['on_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_comments_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_extractions: {
        Row: {
          cache_key: string
          created_time: string
          result: Json | null
          status: string
          uid: string
          updated_time: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_time?: string
          result?: Json | null
          status: string
          uid: string
          updated_time?: string
        }
        Update: {
          cache_key?: string
          created_time?: string
          result?: Json | null
          status?: string
          uid?: string
          updated_time?: string
        }
        Relationships: []
      }
      profile_interests: {
        Row: {
          id: number
          option_id: number
          profile_id: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          option_id: number
          profile_id: number
        }
        Update: {
          id?: never
          option_id?: number
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'profile_interests_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'interests'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_interests_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profile_likes: {
        Row: {
          created_time: string
          creator_id: string
          like_id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          like_id?: string
          target_id: string
        }
        Update: {
          created_time?: string
          creator_id?: string
          like_id?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_likes_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_likes_target_id_fkey'
            columns: ['target_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_ships: {
        Row: {
          created_time: string
          creator_id: string
          ship_id: string
          target1_id: string
          target2_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          ship_id?: string
          target1_id: string
          target2_id: string
        }
        Update: {
          created_time?: string
          creator_id?: string
          ship_id?: string
          target1_id?: string
          target2_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_ships_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_ships_target1_id_fkey'
            columns: ['target1_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_ships_target2_id_fkey'
            columns: ['target2_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_spotlights: {
        Row: {
          admin_id: string | null
          admin_note: string | null
          age: number | null
          captured_time: string
          city: string | null
          country: string | null
          created_time: string
          featured_rank: number | null
          headline: string | null
          id: number
          name: string
          photo_url: string | null
          quote: string
          quote_context: string | null
          status: string
          tags: string[]
          updated_time: string
          user_id: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          admin_note?: string | null
          age?: number | null
          captured_time?: string
          city?: string | null
          country?: string | null
          created_time?: string
          featured_rank?: number | null
          headline?: string | null
          id?: never
          name: string
          photo_url?: string | null
          quote: string
          quote_context?: string | null
          status?: string
          tags?: string[]
          updated_time?: string
          user_id?: string | null
          username?: string | null
        }
        Update: {
          admin_id?: string | null
          admin_note?: string | null
          age?: number | null
          captured_time?: string
          city?: string | null
          country?: string | null
          created_time?: string
          featured_rank?: number | null
          headline?: string | null
          id?: never
          name?: string
          photo_url?: string | null
          quote?: string
          quote_context?: string | null
          status?: string
          tags?: string[]
          updated_time?: string
          user_id?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'profile_spotlights_admin_id_fkey'
            columns: ['admin_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_spotlights_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_stars: {
        Row: {
          created_time: string
          creator_id: string
          star_id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          star_id?: string
          target_id: string
        }
        Update: {
          created_time?: string
          creator_id?: string
          star_id?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profile_stars_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_stars_target_id_fkey'
            columns: ['target_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      profile_work: {
        Row: {
          id: number
          option_id: number
          profile_id: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          option_id: number
          profile_id: number
        }
        Update: {
          id?: never
          option_id?: number
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'profile_work_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'work'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_work_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          accessibility_notes: string | null
          age: number | null
          allow_direct_messaging: boolean
          allow_interest_indicating: boolean
          big5_agreeableness: number | null
          big5_aspect_assertiveness: number | null
          big5_aspect_compassion: number | null
          big5_aspect_enthusiasm: number | null
          big5_aspect_industriousness: number | null
          big5_aspect_intellect: number | null
          big5_aspect_openness: number | null
          big5_aspect_orderliness: number | null
          big5_aspect_politeness: number | null
          big5_aspect_volatility: number | null
          big5_aspect_withdrawal: number | null
          big5_conscientiousness: number | null
          big5_extraversion: number | null
          big5_neuroticism: number | null
          big5_openness: number | null
          bio: Json | null
          bio_length: number | null
          bio_text: string | null
          bio_tsv: unknown
          birth_date: string | null
          born_in_location: string | null
          cannabis: string | null
          cannabis_intention: string[] | null
          cannabis_pref: string[] | null
          city: string | null
          city_latitude: number | null
          city_longitude: number | null
          comments_enabled: boolean
          company: string | null
          country: string | null
          covid_conscious: boolean | null
          covid_details: string | null
          covid_open: boolean | null
          covid_partner_needs: string | null
          covid_precautions: string[] | null
          covid_precautions_other: string | null
          created_time: string
          diet: string[] | null
          diet_details: string | null
          disabled: boolean
          discoverable_outside_spaces: boolean
          donor_badge_hidden: boolean
          drinks_per_month: number | null
          education_level: string | null
          ethnicity: string[] | null
          exercise: string | null
          feed_visibility: Database['public']['Enums']['profile_feed_visibility']
          field_visibility: NonNullable<Json>
          third_party_ai: boolean
          gender: string | null
          gender_details: string | null
          geodb_city_id: string | null
          has_chronic_illness: boolean | null
          has_disability: boolean | null
          has_kids: number | null
          headline: string | null
          height_in_inches: number | null
          id: number
          image_descriptions: Json | null
          impact_details: string | null
          impact_giving: string | null
          impact_since: number | null
          is_smoker: boolean | null
          keywords: string[] | null
          languages: string[] | null
          last_modification_time: string
          links: NonNullable<Json>
          looking_for_matches: boolean
          main_photo_verified_at: string | null
          mbti: string | null
          neurotype: string[] | null
          neurotype_details: string | null
          occupation_title: string | null
          online_communities: string | null
          orientation: string[] | null
          orientation_details: string | null
          photo_urls: string[] | null
          pinned_url: string | null
          political_beliefs: string[] | null
          political_details: string | null
          pronouns: string | null
          pref_age_max: number | null
          pref_age_min: number | null
          pref_gender: string[] | null
          pref_max_distance: number | null
          pref_relation_styles: string[] | null
          pref_romantic_styles: string[] | null
          psychedelics: string | null
          psychedelics_intention: string[] | null
          psychedelics_pref: string[] | null
          raised_in_city: string | null
          raised_in_country: string | null
          raised_in_geodb_city_id: string | null
          raised_in_lat: number | null
          raised_in_lon: number | null
          raised_in_region_code: string | null
          referred_by_user_id: string | null
          referred_by_username: string | null
          region_code: string | null
          relationship_status: string[] | null
          religion: string[] | null
          religious_beliefs: string | null
          search_text: string | null
          search_tsv: unknown
          social_media_consent: boolean
          spotlight_consent: boolean
          university: string | null
          user_id: string
          vegan_activism: string | null
          vegan_reasons: string[] | null
          vegan_scope: string[] | null
          vegan_since: number | null
          verified_photo_senders_only: boolean
          verified_photo_urls: string[]
          visibility: Database['public']['Enums']['profile_visibility']
          wants_kids_strength: number | null
        }
        ComputedFields: never
        Insert: {
          accessibility_notes?: string | null
          age?: number | null
          allow_direct_messaging?: boolean
          allow_interest_indicating?: boolean
          big5_agreeableness?: number | null
          big5_aspect_assertiveness?: number | null
          big5_aspect_compassion?: number | null
          big5_aspect_enthusiasm?: number | null
          big5_aspect_industriousness?: number | null
          big5_aspect_intellect?: number | null
          big5_aspect_openness?: number | null
          big5_aspect_orderliness?: number | null
          big5_aspect_politeness?: number | null
          big5_aspect_volatility?: number | null
          big5_aspect_withdrawal?: number | null
          big5_conscientiousness?: number | null
          big5_extraversion?: number | null
          big5_neuroticism?: number | null
          big5_openness?: number | null
          bio?: Json | null
          bio_length?: number | null
          bio_text?: string | null
          bio_tsv?: never
          birth_date?: string | null
          born_in_location?: string | null
          cannabis?: string | null
          cannabis_intention?: string[] | null
          cannabis_pref?: string[] | null
          city?: string | null
          city_latitude?: number | null
          city_longitude?: number | null
          comments_enabled?: boolean
          company?: string | null
          country?: string | null
          covid_conscious?: boolean | null
          covid_details?: string | null
          covid_open?: boolean | null
          covid_partner_needs?: string | null
          covid_precautions?: string[] | null
          covid_precautions_other?: string | null
          created_time?: string
          diet?: string[] | null
          diet_details?: string | null
          disabled?: boolean
          discoverable_outside_spaces?: boolean
          donor_badge_hidden?: boolean
          drinks_per_month?: number | null
          education_level?: string | null
          ethnicity?: string[] | null
          exercise?: string | null
          feed_visibility?: Database['public']['Enums']['profile_feed_visibility']
          field_visibility?: NonNullable<Json>
          third_party_ai?: boolean
          gender?: string | null
          gender_details?: string | null
          geodb_city_id?: string | null
          has_chronic_illness?: boolean | null
          has_disability?: boolean | null
          has_kids?: number | null
          headline?: string | null
          height_in_inches?: number | null
          id?: never
          image_descriptions?: Json | null
          impact_details?: string | null
          impact_giving?: string | null
          impact_since?: number | null
          is_smoker?: boolean | null
          keywords?: string[] | null
          languages?: string[] | null
          last_modification_time?: string
          links?: NonNullable<Json>
          looking_for_matches?: boolean
          main_photo_verified_at?: string | null
          mbti?: string | null
          neurotype?: string[] | null
          neurotype_details?: string | null
          occupation_title?: string | null
          online_communities?: string | null
          orientation?: string[] | null
          orientation_details?: string | null
          photo_urls?: string[] | null
          pinned_url?: string | null
          political_beliefs?: string[] | null
          political_details?: string | null
          pronouns?: string | null
          pref_age_max?: number | null
          pref_age_min?: number | null
          pref_gender?: string[] | null
          pref_max_distance?: number | null
          pref_relation_styles?: string[] | null
          pref_romantic_styles?: string[] | null
          psychedelics?: string | null
          psychedelics_intention?: string[] | null
          psychedelics_pref?: string[] | null
          raised_in_city?: string | null
          raised_in_country?: string | null
          raised_in_geodb_city_id?: string | null
          raised_in_lat?: number | null
          raised_in_lon?: number | null
          raised_in_region_code?: string | null
          referred_by_user_id?: string | null
          referred_by_username?: string | null
          region_code?: string | null
          relationship_status?: string[] | null
          religion?: string[] | null
          religious_beliefs?: string | null
          search_text?: string | null
          search_tsv?: unknown
          social_media_consent?: boolean
          spotlight_consent?: boolean
          university?: string | null
          user_id: string
          vegan_activism?: string | null
          vegan_reasons?: string[] | null
          vegan_scope?: string[] | null
          vegan_since?: number | null
          verified_photo_senders_only?: boolean
          verified_photo_urls?: string[]
          visibility?: Database['public']['Enums']['profile_visibility']
          wants_kids_strength?: number | null
        }
        Update: {
          accessibility_notes?: string | null
          age?: number | null
          allow_direct_messaging?: boolean
          allow_interest_indicating?: boolean
          big5_agreeableness?: number | null
          big5_aspect_assertiveness?: number | null
          big5_aspect_compassion?: number | null
          big5_aspect_enthusiasm?: number | null
          big5_aspect_industriousness?: number | null
          big5_aspect_intellect?: number | null
          big5_aspect_openness?: number | null
          big5_aspect_orderliness?: number | null
          big5_aspect_politeness?: number | null
          big5_aspect_volatility?: number | null
          big5_aspect_withdrawal?: number | null
          big5_conscientiousness?: number | null
          big5_extraversion?: number | null
          big5_neuroticism?: number | null
          big5_openness?: number | null
          bio?: Json | null
          bio_length?: number | null
          bio_text?: string | null
          bio_tsv?: never
          birth_date?: string | null
          born_in_location?: string | null
          cannabis?: string | null
          cannabis_intention?: string[] | null
          cannabis_pref?: string[] | null
          city?: string | null
          city_latitude?: number | null
          city_longitude?: number | null
          comments_enabled?: boolean
          company?: string | null
          country?: string | null
          covid_conscious?: boolean | null
          covid_details?: string | null
          covid_open?: boolean | null
          covid_partner_needs?: string | null
          covid_precautions?: string[] | null
          covid_precautions_other?: string | null
          created_time?: string
          diet?: string[] | null
          diet_details?: string | null
          disabled?: boolean
          discoverable_outside_spaces?: boolean
          donor_badge_hidden?: boolean
          drinks_per_month?: number | null
          education_level?: string | null
          ethnicity?: string[] | null
          exercise?: string | null
          feed_visibility?: Database['public']['Enums']['profile_feed_visibility']
          field_visibility?: NonNullable<Json>
          third_party_ai?: boolean
          gender?: string | null
          gender_details?: string | null
          geodb_city_id?: string | null
          has_chronic_illness?: boolean | null
          has_disability?: boolean | null
          has_kids?: number | null
          headline?: string | null
          height_in_inches?: number | null
          id?: never
          image_descriptions?: Json | null
          impact_details?: string | null
          impact_giving?: string | null
          impact_since?: number | null
          is_smoker?: boolean | null
          keywords?: string[] | null
          languages?: string[] | null
          last_modification_time?: string
          links?: NonNullable<Json>
          looking_for_matches?: boolean
          main_photo_verified_at?: string | null
          mbti?: string | null
          neurotype?: string[] | null
          neurotype_details?: string | null
          occupation_title?: string | null
          online_communities?: string | null
          orientation?: string[] | null
          orientation_details?: string | null
          photo_urls?: string[] | null
          pinned_url?: string | null
          political_beliefs?: string[] | null
          political_details?: string | null
          pronouns?: string | null
          pref_age_max?: number | null
          pref_age_min?: number | null
          pref_gender?: string[] | null
          pref_max_distance?: number | null
          pref_relation_styles?: string[] | null
          pref_romantic_styles?: string[] | null
          psychedelics?: string | null
          psychedelics_intention?: string[] | null
          psychedelics_pref?: string[] | null
          raised_in_city?: string | null
          raised_in_country?: string | null
          raised_in_geodb_city_id?: string | null
          raised_in_lat?: number | null
          raised_in_lon?: number | null
          raised_in_region_code?: string | null
          referred_by_user_id?: string | null
          referred_by_username?: string | null
          region_code?: string | null
          relationship_status?: string[] | null
          religion?: string[] | null
          religious_beliefs?: string | null
          search_text?: string | null
          search_tsv?: unknown
          social_media_consent?: boolean
          spotlight_consent?: boolean
          university?: string | null
          user_id?: string
          vegan_activism?: string | null
          vegan_reasons?: string[] | null
          vegan_scope?: string[] | null
          vegan_since?: number | null
          verified_photo_senders_only?: boolean
          verified_photo_urls?: string[]
          visibility?: Database['public']['Enums']['profile_visibility']
          wants_kids_strength?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'profiles_referred_by_user_id_fkey'
            columns: ['referred_by_user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profiles_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string | null
          endpoint: string
          id: number
          keys: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          endpoint: string
          id?: number
          keys: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          endpoint?: string
          id?: number
          keys?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'push_subscriptions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      push_subscriptions_mobile: {
        Row: {
          created_at: string | null
          id: number
          platform: string
          renders_message_notifications: boolean
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: number
          platform: string
          renders_message_notifications?: boolean
          token: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          platform?: string
          renders_message_notifications?: boolean
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'push_subscriptions_mobile_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      rate_limits: {
        Row: {
          key: string
          tokens: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          tokens: number
          updated_at?: string
        }
        Update: {
          key?: string
          tokens?: number
          updated_at?: string
        }
        Relationships: []
      }
      report_conversation_messages: {
        Row: {
          ciphertext: string | null
          created_time: string
          edited_at: string | null
          is_edited: boolean
          iv: string | null
          kind: string | null
          message_id: number
          report_id: string
          tag: string | null
          user_id: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          ciphertext?: string | null
          created_time: string
          edited_at?: string | null
          is_edited?: boolean
          iv?: string | null
          kind?: string | null
          message_id: number
          report_id: string
          tag?: string | null
          user_id?: string | null
          visibility: string
        }
        Update: {
          ciphertext?: string | null
          created_time?: string
          edited_at?: string | null
          is_edited?: boolean
          iv?: string | null
          kind?: string | null
          message_id?: number
          report_id?: string
          tag?: string | null
          user_id?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: 'report_conversation_messages_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'report_conversations'
            referencedColumns: ['report_id']
          },
        ]
      }
      report_conversation_reads: {
        Row: {
          admin_id: string | null
          id: number
          read_time: string
          report_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          id?: never
          read_time?: string
          report_id: string
        }
        Update: {
          admin_id?: string | null
          id?: never
          read_time?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'report_conversation_reads_admin_id_fkey'
            columns: ['admin_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_conversation_reads_report_id_fkey'
            columns: ['report_id']
            isOneToOne: false
            referencedRelation: 'reports'
            referencedColumns: ['content_id']
          },
        ]
      }
      report_conversations: {
        Row: {
          anchor_message_id: number | null
          channel_id: number
          created_time: string
          message_count: number
          purged_time: string | null
          report_id: string
          reported_id: string
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          anchor_message_id?: number | null
          channel_id: number
          created_time?: string
          message_count?: number
          purged_time?: string | null
          report_id: string
          reported_id: string
          reporter_id: string
        }
        Update: {
          anchor_message_id?: number | null
          channel_id?: number
          created_time?: string
          message_count?: number
          purged_time?: string | null
          report_id?: string
          reported_id?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'report_conversations_report_id_fkey'
            columns: ['report_id']
            isOneToOne: true
            referencedRelation: 'reports'
            referencedColumns: ['content_id']
          },
          {
            foreignKeyName: 'report_conversations_reported_id_fkey'
            columns: ['reported_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'report_conversations_reporter_id_fkey'
            columns: ['reporter_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      reports: {
        Row: {
          content_id: string
          content_owner_id: string | null
          content_type: string
          created_time: string | null
          description: string | null
          id: string
          parent_id: string | null
          parent_type: string | null
          resolution_note: string | null
          resolved_by: string | null
          resolved_time: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_owner_id?: string | null
          content_type: string
          created_time?: string | null
          description?: string | null
          id?: string
          parent_id?: string | null
          parent_type?: string | null
          resolution_note?: string | null
          resolved_by?: string | null
          resolved_time?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string
          content_owner_id?: string | null
          content_type?: string
          created_time?: string | null
          description?: string | null
          id?: string
          parent_id?: string | null
          parent_type?: string | null
          resolution_note?: string | null
          resolved_by?: string | null
          resolved_time?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'reports_content_owner_id_fkey'
            columns: ['content_owner_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_resolved_by_fkey'
            columns: ['resolved_by']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reports_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      review_prompts: {
        Row: {
          attempt_no: number
          id: number
          platform: string
          prompt_trigger: string
          prompted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_no: number
          id?: never
          platform: string
          prompt_trigger: string
          prompted_at?: string
          user_id: string
        }
        Update: {
          attempt_no?: number
          id?: never
          platform?: string
          prompt_trigger?: string
          prompted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'review_prompts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      search_alert_sends: {
        Row: {
          created_time: string
          creator_id: string
          deleted_match_count: number
          id: number
          matched_user_ids: string[]
          search_ids: number[]
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id: string
          deleted_match_count?: number
          id?: never
          matched_user_ids: string[]
          search_ids: number[]
        }
        Update: {
          created_time?: string
          creator_id?: string
          deleted_match_count?: number
          id?: never
          matched_user_ids?: string[]
          search_ids?: number[]
        }
        Relationships: [
          {
            foreignKeyName: 'search_alert_sends_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      share_prompts: {
        Row: {
          attempt_no: number
          id: number
          platform: string
          prompt_trigger: string
          prompted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_no: number
          id?: never
          platform: string
          prompt_trigger: string
          prompted_at?: string
          user_id: string
        }
        Update: {
          attempt_no?: number
          id?: never
          platform?: string
          prompt_trigger?: string
          prompted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'share_prompts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      signup_sources: {
        Row: {
          created_time: string
          referring_host: string | null
          user_id: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          referring_host?: string | null
          user_id: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          created_time?: string
          referring_host?: string | null
          user_id?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'signup_sources_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      space_members: {
        Row: {
          id: number
          joined_at: string
          onboarding_open_to_all: boolean | null
          paths: string[]
          removed_until: string | null
          source: string
          space: string
          user_id: string
          verification_note: string | null
          verified_at: string | null
          verified_by: string | null
          verified_paths: string[]
          verified_senders_only: boolean
          verified_via: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          joined_at?: string
          onboarding_open_to_all?: boolean | null
          paths?: string[]
          removed_until?: string | null
          source: string
          space: string
          user_id: string
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_paths?: string[]
          verified_senders_only?: boolean
          verified_via?: string | null
        }
        Update: {
          id?: never
          joined_at?: string
          onboarding_open_to_all?: boolean | null
          paths?: string[]
          removed_until?: string | null
          source?: string
          space?: string
          user_id?: string
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_paths?: string[]
          verified_senders_only?: boolean
          verified_via?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'space_members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'space_members_verified_by_fkey'
            columns: ['verified_by']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      space_proposals: {
        Row: {
          created_time: string
          id: number
          user_id: string | null
          who_for: string
          why: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          id?: never
          user_id?: string | null
          who_for: string
          why: string
        }
        Update: {
          created_time?: string
          id?: never
          user_id?: string | null
          who_for?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: 'space_proposals_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      space_verification_requests: {
        Row: {
          created_time: string
          decided_at: string | null
          decided_by: string | null
          evidence_files: string[]
          evidence_url: string | null
          id: number
          linkedin_url: string | null
          note: string | null
          path: string
          reason: string | null
          space: string
          stated_income: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          decided_at?: string | null
          decided_by?: string | null
          evidence_files?: string[]
          evidence_url?: string | null
          id?: never
          linkedin_url?: string | null
          note?: string | null
          path: string
          reason?: string | null
          space: string
          stated_income?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_time?: string
          decided_at?: string | null
          decided_by?: string | null
          evidence_files?: string[]
          evidence_url?: string | null
          id?: never
          linkedin_url?: string | null
          note?: string | null
          path?: string
          reason?: string | null
          space?: string
          stated_income?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'space_verification_requests_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'space_verification_requests_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      testimonial_translations: {
        Row: {
          body: string
          created_time: string
          headline: string | null
          home_excerpt: string | null
          locale: string
          testimonial_id: number
          updated_time: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_time?: string
          headline?: string | null
          home_excerpt?: string | null
          locale: string
          testimonial_id: number
          updated_time?: string
        }
        Update: {
          body?: string
          created_time?: string
          headline?: string | null
          home_excerpt?: string | null
          locale?: string
          testimonial_id?: number
          updated_time?: string
        }
        Relationships: [
          {
            foreignKeyName: 'testimonial_translations_testimonial_id_fkey'
            columns: ['testimonial_id']
            isOneToOne: false
            referencedRelation: 'testimonials'
            referencedColumns: ['id']
          },
        ]
      }
      testimonials: {
        Row: {
          author_avatar_url: string | null
          author_id: string | null
          author_name: string
          author_username: string | null
          body: string
          created_time: string
          featured_rank: number | null
          headline: string | null
          home_excerpt: string | null
          home_space: string | null
          id: number
          moderated_time: string | null
          moderator_id: string | null
          moderator_note: string | null
          rating: number | null
          show_author: boolean
          source: string
          status: string
          updated_time: string
        }
        ComputedFields: never
        Insert: {
          author_avatar_url?: string | null
          author_id?: string | null
          author_name: string
          author_username?: string | null
          body: string
          created_time?: string
          featured_rank?: number | null
          headline?: string | null
          home_excerpt?: string | null
          home_space?: string | null
          id?: never
          moderated_time?: string | null
          moderator_id?: string | null
          moderator_note?: string | null
          rating?: number | null
          show_author?: boolean
          source?: string
          status?: string
          updated_time?: string
        }
        Update: {
          author_avatar_url?: string | null
          author_id?: string | null
          author_name?: string
          author_username?: string | null
          body?: string
          created_time?: string
          featured_rank?: number | null
          headline?: string | null
          home_excerpt?: string | null
          home_space?: string | null
          id?: never
          moderated_time?: string | null
          moderator_id?: string | null
          moderator_note?: string | null
          rating?: number | null
          show_author?: boolean
          source?: string
          status?: string
          updated_time?: string
        }
        Relationships: [
          {
            foreignKeyName: 'testimonials_author_id_fkey'
            columns: ['author_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'testimonials_moderator_id_fkey'
            columns: ['moderator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      unfinished_signups: {
        Row: {
          auth_created_at: string
          created_at: string
          delete_reason: string | null
          deleted_at: string | null
          firebase_uid: string
          notified_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          auth_created_at: string
          created_at?: string
          delete_reason?: string | null
          deleted_at?: string | null
          firebase_uid: string
          notified_at?: string | null
          token: string
        }
        Update: {
          auth_created_at?: string
          created_at?: string
          delete_reason?: string | null
          deleted_at?: string | null
          firebase_uid?: string
          notified_at?: string | null
          token?: string
        }
        Relationships: []
      }
      user_activity: {
        Row: {
          last_online_time: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_online_time: string
          user_id: string
        }
        Update: {
          last_online_time?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'user_activity_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_time: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_time?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_time?: string
        }
        Relationships: [
          {
            foreignKeyName: 'user_blocks_blocked_id_fkey'
            columns: ['blocked_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'user_blocks_blocker_id_fkey'
            columns: ['blocker_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      user_events: {
        Row: {
          ad_id: string | null
          comment_id: string | null
          contract_id: string | null
          data: NonNullable<Json>
          id: number
          name: string
          ts: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          comment_id?: string | null
          contract_id?: string | null
          data: NonNullable<Json>
          id?: never
          name: string
          ts?: string
          user_id?: string | null
        }
        Update: {
          ad_id?: string | null
          comment_id?: string | null
          contract_id?: string | null
          data?: NonNullable<Json>
          id?: never
          name?: string
          ts?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'user_events_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      user_notifications: {
        Row: {
          data: NonNullable<Json>
          notification_id: string
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          notification_id: string
          template_id?: string | null
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          notification_id?: string
          template_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'user_notifications_template_id_fkey'
            columns: ['template_id']
            isOneToOne: false
            referencedRelation: 'notification_templates'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'user_notifications_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          ban_reason: string | null
          created_time: string
          data: NonNullable<Json>
          id: string
          is_banned_from_posting: boolean
          is_demo: boolean
          name: string
          name_username_vector: unknown
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          ban_reason?: string | null
          created_time?: string
          data: NonNullable<Json>
          id?: string
          is_banned_from_posting?: boolean
          is_demo?: boolean
          name: string
          name_username_vector?: never
          username: string
        }
        Update: {
          avatar_url?: string | null
          ban_reason?: string | null
          created_time?: string
          data?: NonNullable<Json>
          id?: string
          is_banned_from_posting?: boolean
          is_demo?: boolean
          name?: string
          name_username_vector?: never
          username?: string
        }
        Relationships: []
      }
      vote_comment_edits: {
        Row: {
          comment_id: number
          content: NonNullable<Json>
          created_time: string
          id: number
        }
        ComputedFields: never
        Insert: {
          comment_id: number
          content: NonNullable<Json>
          created_time?: string
          id?: never
        }
        Update: {
          comment_id?: number
          content?: NonNullable<Json>
          created_time?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: 'vote_comment_edits_comment_id_fkey'
            columns: ['comment_id']
            isOneToOne: false
            referencedRelation: 'vote_comments'
            referencedColumns: ['id']
          },
        ]
      }
      vote_comments: {
        Row: {
          content: NonNullable<Json>
          created_time: string
          edited_time: string | null
          hidden: boolean
          id: number
          reply_to_comment_id: number | null
          stance: string | null
          user_avatar_url: string | null
          user_id: string
          user_name: string
          user_username: string
          vote_id: number
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          id?: never
          reply_to_comment_id?: number | null
          stance?: string | null
          user_avatar_url?: string | null
          user_id: string
          user_name: string
          user_username: string
          vote_id: number
        }
        Update: {
          content?: NonNullable<Json>
          created_time?: string
          edited_time?: string | null
          hidden?: boolean
          id?: never
          reply_to_comment_id?: number | null
          stance?: string | null
          user_avatar_url?: string | null
          user_id?: string
          user_name?: string
          user_username?: string
          vote_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'vote_comments_reply_to_comment_id_fkey'
            columns: ['reply_to_comment_id']
            isOneToOne: false
            referencedRelation: 'vote_comments'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'vote_comments_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'vote_comments_vote_id_fkey'
            columns: ['vote_id']
            isOneToOne: false
            referencedRelation: 'votes'
            referencedColumns: ['id']
          },
        ]
      }
      vote_edits: {
        Row: {
          created_time: string
          description: Json | null
          id: number
          title: string
          vote_id: number
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          description?: Json | null
          id?: never
          title: string
          vote_id: number
        }
        Update: {
          created_time?: string
          description?: Json | null
          id?: never
          title?: string
          vote_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'vote_edits_vote_id_fkey'
            columns: ['vote_id']
            isOneToOne: false
            referencedRelation: 'votes'
            referencedColumns: ['id']
          },
        ]
      }
      vote_results: {
        Row: {
          choice: number
          created_time: string
          id: number
          priority: number
          user_id: string
          vote_id: number
        }
        ComputedFields: never
        Insert: {
          choice: number
          created_time?: string
          id?: never
          priority: number
          user_id: string
          vote_id: number
        }
        Update: {
          choice?: number
          created_time?: string
          id?: never
          priority?: number
          user_id?: string
          vote_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'vote_results_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'vote_results_vote_id_fkey'
            columns: ['vote_id']
            isOneToOne: false
            referencedRelation: 'votes'
            referencedColumns: ['id']
          },
        ]
      }
      vote_subscriptions: {
        Row: {
          created_time: string
          last_notified_time: string | null
          muted: boolean
          user_id: string
          vote_id: number
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          last_notified_time?: string | null
          muted?: boolean
          user_id: string
          vote_id: number
        }
        Update: {
          created_time?: string
          last_notified_time?: string | null
          muted?: boolean
          user_id?: string
          vote_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'vote_subscriptions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'vote_subscriptions_vote_id_fkey'
            columns: ['vote_id']
            isOneToOne: false
            referencedRelation: 'votes'
            referencedColumns: ['id']
          },
        ]
      }
      votes: {
        Row: {
          created_time: string
          creator_id: string | null
          description: Json | null
          edited_time: string | null
          id: number
          is_anonymous: boolean
          status: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_time?: string
          creator_id?: string | null
          description?: Json | null
          edited_time?: string | null
          id?: never
          is_anonymous: boolean
          status?: string | null
          title: string
        }
        Update: {
          created_time?: string
          creator_id?: string | null
          description?: Json | null
          edited_time?: string | null
          id?: never
          is_anonymous?: boolean
          status?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'votes_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      work: {
        Row: {
          creator_id: string | null
          id: number
          name: string
          usage_count: number
        }
        ComputedFields: never
        Insert: {
          creator_id?: string | null
          id?: never
          name: string
          usage_count?: number
        }
        Update: {
          creator_id?: string | null
          id?: never
          name?: string
          usage_count?: number
        }
        Relationships: [
          {
            foreignKeyName: 'work_creator_id_fkey'
            columns: ['creator_id']
            isOneToOne: false
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
        ]
      }
      work_aliases: {
        Row: {
          alias: string
          created_time: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_time?: string
          option_id: number
        }
        Update: {
          alias?: string
          created_time?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'work_aliases_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'work'
            referencedColumns: ['id']
          },
        ]
      }
      work_translations: {
        Row: {
          locale: string
          name: string
          option_id: number
        }
        ComputedFields: never
        Insert: {
          locale: string
          name: string
          option_id: number
        }
        Update: {
          locale?: string
          name?: string
          option_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'work_translations_option_id_fkey'
            columns: ['option_id']
            isOneToOne: false
            referencedRelation: 'work'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_earth_distance_km: {
        Args: {lat1: number; lat2: number; lon1: number; lon2: number}
        Returns: number
      }
      can_access_private_messages: {
        Args: {channel_id: number; user_id: string}
        Returns: boolean
      }
      firebase_uid: {Args: Record<PropertyKey, never>; Returns: string}
      get_average_rating: {Args: {user_id: string}; Returns: number}
      get_display_users: {
        Args: {ids: string[]}
        Returns: {
          avatar_url: string
          ban_reason: string
          id: string
          is_banned_from_posting: boolean
          name: string
          username: string
        }[]
      }
      get_profile_by_user_id: {
        Args: {uid: string}
        Returns: {
          accessibility_notes: string | null
          age: number | null
          allow_direct_messaging: boolean
          allow_interest_indicating: boolean
          big5_agreeableness: number | null
          big5_aspect_assertiveness: number | null
          big5_aspect_compassion: number | null
          big5_aspect_enthusiasm: number | null
          big5_aspect_industriousness: number | null
          big5_aspect_intellect: number | null
          big5_aspect_openness: number | null
          big5_aspect_orderliness: number | null
          big5_aspect_politeness: number | null
          big5_aspect_volatility: number | null
          big5_aspect_withdrawal: number | null
          big5_conscientiousness: number | null
          big5_extraversion: number | null
          big5_neuroticism: number | null
          big5_openness: number | null
          bio: Json | null
          bio_length: number | null
          bio_text: string | null
          bio_tsv: unknown
          birth_date: string | null
          born_in_location: string | null
          cannabis: string | null
          cannabis_intention: string[] | null
          cannabis_pref: string[] | null
          city: string | null
          city_latitude: number | null
          city_longitude: number | null
          comments_enabled: boolean
          company: string | null
          country: string | null
          covid_conscious: boolean | null
          covid_details: string | null
          covid_open: boolean | null
          covid_partner_needs: string | null
          covid_precautions: string[] | null
          covid_precautions_other: string | null
          created_time: string
          diet: string[] | null
          diet_details: string | null
          disabled: boolean
          discoverable_outside_spaces: boolean
          donor_badge_hidden: boolean
          drinks_per_month: number | null
          education_level: string | null
          ethnicity: string[] | null
          exercise: string | null
          feed_visibility: Database['public']['Enums']['profile_feed_visibility']
          field_visibility: NonNullable<Json>
          third_party_ai: boolean
          gender: string | null
          gender_details: string | null
          geodb_city_id: string | null
          has_chronic_illness: boolean | null
          has_disability: boolean | null
          has_kids: number | null
          headline: string | null
          height_in_inches: number | null
          id: number
          image_descriptions: Json | null
          impact_details: string | null
          impact_giving: string | null
          impact_since: number | null
          is_smoker: boolean | null
          keywords: string[] | null
          languages: string[] | null
          last_modification_time: string
          links: NonNullable<Json>
          looking_for_matches: boolean
          main_photo_verified_at: string | null
          mbti: string | null
          neurotype: string[] | null
          neurotype_details: string | null
          occupation_title: string | null
          online_communities: string | null
          orientation: string[] | null
          orientation_details: string | null
          photo_urls: string[] | null
          pinned_url: string | null
          political_beliefs: string[] | null
          political_details: string | null
          pronouns: string | null
          pref_age_max: number | null
          pref_age_min: number | null
          pref_gender: string[] | null
          pref_max_distance: number | null
          pref_relation_styles: string[] | null
          pref_romantic_styles: string[] | null
          psychedelics: string | null
          psychedelics_intention: string[] | null
          psychedelics_pref: string[] | null
          raised_in_city: string | null
          raised_in_country: string | null
          raised_in_geodb_city_id: string | null
          raised_in_lat: number | null
          raised_in_lon: number | null
          raised_in_region_code: string | null
          referred_by_user_id: string | null
          referred_by_username: string | null
          region_code: string | null
          relationship_status: string[] | null
          religion: string[] | null
          religious_beliefs: string | null
          search_text: string | null
          search_tsv: unknown
          social_media_consent: boolean
          spotlight_consent: boolean
          university: string | null
          user_id: string
          vegan_activism: string | null
          vegan_reasons: string[] | null
          vegan_scope: string[] | null
          vegan_since: number | null
          verified_photo_senders_only: boolean
          verified_photo_urls: string[]
          visibility: Database['public']['Enums']['profile_visibility']
          wants_kids_strength: number | null
        }[]
        SetofOptions: {
          from: '*'
          to: 'profiles'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_user_activity: {
        Args: {uid: string}
        Returns: {
          last_online_time: string
          user_id: string
        }[]
        SetofOptions: {
          from: '*'
          to: 'user_activity'
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_vote_commenter_choices: {
        Args: {vid: number}
        Returns: {
          choice: number
          user_id: string
        }[]
      }
      get_votes_with_results: {
        Args: {only_vote_id?: number; order_by?: string}
        Returns: {
          comment_count: number
          created_time: string
          creator_id: string
          description: Json
          edited_time: string
          id: number
          is_anonymous: boolean
          priority: number
          status: string
          title: string
          top_against: Json
          top_for: Json
          votes_abstain: number
          votes_against: number
          votes_for: number
        }[]
      }
      is_admin:
        | {Args: Record<PropertyKey, never>; Returns: boolean}
        | {Args: {user_id: string}; Returns: boolean}
      millis_interval: {
        Args: {end_millis: number; start_millis: number}
        Returns: string
      }
      millis_to_ts: {Args: {millis: number}; Returns: string}
      normalize_option_name: {Args: {raw: string}; Returns: string}
      profile_age: {Args: {birth_date: string}; Returns: number}
      profile_field_is_public: {
        Args: {field: string; pid: number}
        Returns: boolean
      }
      random_alphanumeric: {Args: {length: number}; Returns: string}
      rate_limit_lease: {
        Args: {
          p_capacities: number[]
          p_costs: number[]
          p_keys: string[]
          p_refills: number[]
          p_share: number
          p_wants: number[]
        }
        Returns: {
          allowed: boolean
          granted: number[]
          refused_key: string
          retry_after_seconds: number
        }[]
      }
      rate_limit_take: {
        Args: {
          p_capacities: number[]
          p_costs: number[]
          p_keys: string[]
          p_refills: number[]
        }
        Returns: {
          allowed: boolean
          refused_key: string
          retry_after_seconds: number
        }[]
      }
      rebuild_profile_search: {
        Args: {profile_id_param: number}
        Returns: undefined
      }
      refresh_profile_ages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      show_limit: {Args: Record<PropertyKey, never>; Returns: number}
      show_trgm: {Args: {'': string}; Returns: string[]}
      to_jsonb: {Args: {'': Json}; Returns: Json}
      top_argument: {
        Args: {stance_param: string; vote_id_param: number}
        Returns: Json
      }
      update_compatibility_prompt_community_importance_score: {
        Args: {p_question_id: number}
        Returns: undefined
      }
    }
    Enums: {
      profile_feed_visibility: 'none' | 'basic' | 'full'
      profile_visibility: 'public' | 'member'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | {schema: keyof DatabaseWithoutInternals},
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | {schema: keyof DatabaseWithoutInternals},
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | {schema: keyof DatabaseWithoutInternals},
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | {schema: keyof DatabaseWithoutInternals},
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | {schema: keyof DatabaseWithoutInternals},
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      profile_feed_visibility: ['none', 'basic', 'full'],
      profile_visibility: ['public', 'member'],
    },
  },
} as const
