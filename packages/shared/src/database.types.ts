// 자동 생성 파일 — 직접 수정하지 마세요. 스키마 변경 후: pnpm db:types
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      bio_edit_usage: {
        Row: {
          count: number;
          day: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          day: string;
          user_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bio_edit_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey";
            columns: ["blocked_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey";
            columns: ["blocker_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      consents: {
        Row: {
          created_at: string;
          granted: boolean;
          id: number;
          kind: string;
          user_id: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          granted: boolean;
          id?: never;
          kind: string;
          user_id: string;
          version: string;
        };
        Update: {
          created_at?: string;
          granted?: boolean;
          id?: never;
          kind?: string;
          user_id?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          created_at: string;
          id: string;
          initiator_id: string | null;
          last_message_at: string | null;
          match_id: string;
          policy: string;
          policy_version_id: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          initiator_id?: string | null;
          last_message_at?: string | null;
          match_id: string;
          policy?: string;
          policy_version_id?: number | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          initiator_id?: string | null;
          last_message_at?: string | null;
          match_id?: string;
          policy?: string;
          policy_version_id?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: true;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_picks: {
        Row: {
          created_at: string;
          id: string;
          pick_date: string;
          score: number;
          seen_at: string | null;
          target_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          pick_date: string;
          score: number;
          seen_at?: string | null;
          target_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          pick_date?: string;
          score?: number;
          seen_at?: string | null;
          target_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_picks_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_picks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      ledger_entries: {
        Row: {
          created_at: string;
          delta: number;
          id: number;
          item: string;
          reason: string;
          ref_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          delta: number;
          id?: never;
          item: string;
          reason: string;
          ref_id?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          delta?: number;
          id?: never;
          item?: string;
          reason?: string;
          ref_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ledger_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      likes: {
        Row: {
          created_at: string;
          from_id: string;
          id: string;
          opener_text: string | null;
          to_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          from_id: string;
          id?: string;
          opener_text?: string | null;
          to_id: string;
        };
        Update: {
          created_at?: string;
          from_id?: string;
          id?: string;
          opener_text?: string | null;
          to_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "likes_from_id_fkey";
            columns: ["from_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "likes_to_id_fkey";
            columns: ["to_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      markets: {
        Row: {
          code: string;
          enabled: boolean;
          launched_at: string | null;
          name: string;
          ui_locale: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          enabled?: boolean;
          launched_at?: string | null;
          name: string;
          ui_locale: string;
        };
        Update: {
          code?: string;
          enabled?: boolean;
          launched_at?: string | null;
          name?: string;
          ui_locale?: string;
        };
        Relationships: [];
      };
      matches: {
        Row: {
          closed_at: string | null;
          closed_by: string | null;
          id: string;
          matched_at: string;
          user_a: string;
          user_b: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          closed_by?: string | null;
          id?: string;
          matched_at?: string;
          user_a: string;
          user_b: string;
        };
        Update: {
          closed_at?: string | null;
          closed_by?: string | null;
          id?: string;
          matched_at?: string;
          user_a?: string;
          user_b?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_closed_by_fkey";
            columns: ["closed_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_user_a_fkey";
            columns: ["user_a"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_user_b_fkey";
            columns: ["user_b"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      message_translations: {
        Row: {
          created_at: string;
          cultural_note: string | null;
          message_id: string;
          model: string;
          target_lang: string;
          text: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          cultural_note?: string | null;
          message_id: string;
          model: string;
          target_lang: string;
          text: string;
        };
        Update: {
          created_at?: string;
          cultural_note?: string | null;
          message_id?: string;
          model?: string;
          target_lang?: string;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "message_translations_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          body: string | null;
          conversation_id: string;
          created_at: string;
          id: string;
          media_key: string | null;
          read_at: string | null;
          safety_flags: Database["public"]["Enums"]["safety_flag"][];
          sender_id: string;
          source_lang: string | null;
          type: Database["public"]["Enums"]["message_type"];
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          conversation_id: string;
          created_at?: string;
          id?: string;
          media_key?: string | null;
          read_at?: string | null;
          safety_flags?: Database["public"]["Enums"]["safety_flag"][];
          sender_id: string;
          source_lang?: string | null;
          type?: Database["public"]["Enums"]["message_type"];
        };
        Update: {
          body?: string | null;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          media_key?: string | null;
          read_at?: string | null;
          safety_flags?: Database["public"]["Enums"]["safety_flag"][];
          sender_id?: string;
          source_lang?: string | null;
          type?: Database["public"]["Enums"]["message_type"];
        };
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      moderation_queue: {
        Row: {
          ai_summary: string | null;
          alerted_at: string | null;
          created_at: string;
          escalated_at: string | null;
          flags: Database["public"]["Enums"]["safety_flag"][];
          id: string;
          labels: string[];
          message_id: string | null;
          photo_id: string | null;
          priority: number;
          report_id: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          source: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          ai_summary?: string | null;
          alerted_at?: string | null;
          created_at?: string;
          escalated_at?: string | null;
          flags?: Database["public"]["Enums"]["safety_flag"][];
          id?: string;
          labels?: string[];
          message_id?: string | null;
          photo_id?: string | null;
          priority?: number;
          report_id?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          source: string;
          status?: string;
        };
        Update: {
          ai_summary?: string | null;
          alerted_at?: string | null;
          created_at?: string;
          escalated_at?: string | null;
          flags?: Database["public"]["Enums"]["safety_flag"][];
          id?: string;
          labels?: string[];
          message_id?: string | null;
          photo_id?: string | null;
          priority?: number;
          report_id?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          source?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "moderation_queue_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_queue_photo_id_fkey";
            columns: ["photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_queue_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "moderation_queue_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      photos: {
        Row: {
          created_at: string;
          id: string;
          is_private: boolean;
          moderation_status: Database["public"]["Enums"]["moderation_status"];
          position: number;
          r2_key: string;
          rejection_reason: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_private?: boolean;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          position?: number;
          r2_key: string;
          rejection_reason?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_private?: boolean;
          moderation_status?: Database["public"]["Enums"]["moderation_status"];
          position?: number;
          r2_key?: string;
          rejection_reason?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photos_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_bio_translations: {
        Row: {
          bio: string;
          created_at: string;
          model: string;
          source_hash: string;
          source_lang: string | null;
          target_lang: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bio: string;
          created_at?: string;
          model: string;
          source_hash: string;
          source_lang?: string | null;
          target_lang: string;
          user_id: string;
        };
        Update: {
          bio?: string;
          created_at?: string;
          model?: string;
          source_hash?: string;
          source_lang?: string | null;
          target_lang?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profile_bio_translations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          ai_assist_enabled: boolean;
          bio: string | null;
          bio_embedding: string | null;
          birth_year: number;
          country: string;
          created_at: string;
          gender: Database["public"]["Enums"]["gender"];
          intents: Database["public"]["Enums"]["intent"][];
          interests: string[];
          languages: string[];
          last_active_at: string;
          learning_languages: string[];
          nickname: string;
          region_code: string | null;
          translation_enabled: boolean;
          updated_at: string;
          user_id: string;
          voice_intro_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_assist_enabled?: boolean;
          bio?: string | null;
          bio_embedding?: string | null;
          birth_year: number;
          country: string;
          created_at?: string;
          gender: Database["public"]["Enums"]["gender"];
          intents?: Database["public"]["Enums"]["intent"][];
          interests?: string[];
          languages?: string[];
          last_active_at?: string;
          learning_languages?: string[];
          nickname: string;
          region_code?: string | null;
          translation_enabled?: boolean;
          updated_at?: string;
          user_id: string;
          voice_intro_key?: string | null;
        };
        Update: {
          ai_assist_enabled?: boolean;
          bio?: string | null;
          bio_embedding?: string | null;
          birth_year?: number;
          country?: string;
          created_at?: string;
          gender?: Database["public"]["Enums"]["gender"];
          intents?: Database["public"]["Enums"]["intent"][];
          interests?: string[];
          languages?: string[];
          last_active_at?: string;
          learning_languages?: string[];
          nickname?: string;
          region_code?: string | null;
          translation_enabled?: boolean;
          updated_at?: string;
          user_id?: string;
          voice_intro_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      purchases: {
        Row: {
          id: string;
          original_tx_id: string | null;
          product_id: string;
          purchased_at: string;
          raw_event: NonNullable<Json>;
          refunded_at: string | null;
          store: Database["public"]["Enums"]["store"];
          tx_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          original_tx_id?: string | null;
          product_id: string;
          purchased_at: string;
          raw_event?: NonNullable<Json>;
          refunded_at?: string | null;
          store: Database["public"]["Enums"]["store"];
          tx_id: string;
          user_id: string;
        };
        Update: {
          id?: string;
          original_tx_id?: string | null;
          product_id?: string;
          purchased_at?: string;
          raw_event?: NonNullable<Json>;
          refunded_at?: string | null;
          store?: Database["public"]["Enums"]["store"];
          tx_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "purchases_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          conversation_id: string | null;
          created_at: string;
          detail: string | null;
          id: string;
          message_ids: string[];
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_id: string;
          snapshot: NonNullable<Json>;
          status: Database["public"]["Enums"]["report_status"];
          target_id: string;
        };
        ComputedFields: never;
        Insert: {
          conversation_id?: string | null;
          created_at?: string;
          detail?: string | null;
          id?: string;
          message_ids?: string[];
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_id: string;
          snapshot?: NonNullable<Json>;
          status?: Database["public"]["Enums"]["report_status"];
          target_id: string;
        };
        Update: {
          conversation_id?: string | null;
          created_at?: string;
          detail?: string | null;
          id?: string;
          message_ids?: string[];
          reason?: Database["public"]["Enums"]["report_reason"];
          reporter_id?: string;
          snapshot?: NonNullable<Json>;
          status?: Database["public"]["Enums"]["report_status"];
          target_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_target_id_fkey";
            columns: ["target_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      sanctions: {
        Row: {
          created_at: string;
          ends_at: string | null;
          id: string;
          issued_by: string | null;
          reason: string;
          report_id: string | null;
          starts_at: string;
          type: Database["public"]["Enums"]["sanction_type"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          issued_by?: string | null;
          reason: string;
          report_id?: string | null;
          starts_at?: string;
          type: Database["public"]["Enums"]["sanction_type"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          issued_by?: string | null;
          reason?: string;
          report_id?: string | null;
          starts_at?: string;
          type?: Database["public"]["Enums"]["sanction_type"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sanctions_issued_by_fkey";
            columns: ["issued_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sanctions_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sanctions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          expires_at: string | null;
          id: string;
          original_tx_id: string;
          plan: string;
          product_id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          store: Database["public"]["Enums"]["store"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          expires_at?: string | null;
          id?: string;
          original_tx_id: string;
          plan: string;
          product_id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          store: Database["public"]["Enums"]["store"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          expires_at?: string | null;
          id?: string;
          original_tx_id?: string;
          plan?: string;
          product_id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          store?: Database["public"]["Enums"]["store"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      translation_usage: {
        Row: {
          count: number;
          day: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          day: string;
          user_id: string;
        };
        Update: {
          count?: number;
          day?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "translation_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          adult_verified_at: string | null;
          country: string | null;
          created_at: string;
          id: string;
          phone_hash: string | null;
          status: Database["public"]["Enums"]["user_status"];
        };
        ComputedFields: never;
        Insert: {
          adult_verified_at?: string | null;
          country?: string | null;
          created_at?: string;
          id: string;
          phone_hash?: string | null;
          status?: Database["public"]["Enums"]["user_status"];
        };
        Update: {
          adult_verified_at?: string | null;
          country?: string | null;
          created_at?: string;
          id?: string;
          phone_hash?: string | null;
          status?: Database["public"]["Enums"]["user_status"];
        };
        Relationships: [];
      };
      verifications: {
        Row: {
          created_at: string;
          dedupe_hash: string;
          id: string;
          method: Database["public"]["Enums"]["verification_method"];
          provider_ref: string | null;
          result: Database["public"]["Enums"]["verification_result"];
          user_id: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dedupe_hash: string;
          id?: string;
          method: Database["public"]["Enums"]["verification_method"];
          provider_ref?: string | null;
          result?: Database["public"]["Enums"]["verification_result"];
          user_id: string;
          verified_at?: string | null;
        };
        Update: {
          created_at?: string;
          dedupe_hash?: string;
          id?: string;
          method?: Database["public"]["Enums"]["verification_method"];
          provider_ref?: string | null;
          result?: Database["public"]["Enums"]["verification_result"];
          user_id?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "verifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      waitlist: {
        Row: {
          country: string | null;
          created_at: string;
          email: string;
          gender: Database["public"]["Enums"]["gender"] | null;
          id: string;
          intent: Database["public"]["Enums"]["intent"] | null;
          invited_at: string | null;
          locale: string;
          referrer: string | null;
        };
        ComputedFields: never;
        Insert: {
          country?: string | null;
          created_at?: string;
          email: string;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          intent?: Database["public"]["Enums"]["intent"] | null;
          invited_at?: string | null;
          locale?: string;
          referrer?: string | null;
        };
        Update: {
          country?: string | null;
          created_at?: string;
          email?: string;
          gender?: Database["public"]["Enums"]["gender"] | null;
          id?: string;
          intent?: Database["public"]["Enums"]["intent"] | null;
          invited_at?: string | null;
          locale?: string;
          referrer?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      item_balances: {
        Row: {
          balance: number | null;
          item: string;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "ledger_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      admin_approve_pricing_version: { Args: { p_effective_at?: string; p_version_id: number }; Returns: string };
      admin_create_pricing_draft: { Args: { p_note?: string; p_params: Json; p_policy: string }; Returns: number };
      admin_pricing_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_reject_pricing_version: { Args: { p_note?: string; p_version_id: number }; Returns: undefined };
      admin_set_pricing_gate: { Args: { p_approved: boolean; p_gate: string; p_note: string }; Returns: undefined };
      admin_set_pricing_rule: {
        Args: { p_b_share: number; p_c_share: number; p_existing_opt_in_b: boolean; p_market: string };
        Returns: undefined;
      };
      choose_pricing_policy: { Args: { p_policy: string }; Returns: string };
      claim_daily_reward: { Args: Record<PropertyKey, never>; Returns: Json };
      admin_decide_photo: {
        Args: { p_approve: boolean; p_queue_id: string; p_reason?: string; p_suspend_user?: boolean };
        Returns: undefined;
      };
      admin_resolve_suspension: { Args: { p_confirm_underage: boolean; p_note?: string; p_user: string }; Returns: undefined };
      admin_suspended_accounts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          birth_year: number | null;
          country: string | null;
          gender: Database["public"]["Enums"]["gender"] | null;
          nickname: string | null;
          rejected_photos: number;
          sanction_reason: string;
          suspended_at: string;
          user_id: string;
          verification_method: Database["public"]["Enums"]["verification_method"] | null;
          verified_at: string | null;
        }[];
      };
      admin_photo_queue: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age: number | null;
          ai_summary: string | null;
          country: string | null;
          gender: string | null;
          labels: string[];
          nickname: string | null;
          photo_id: string;
          photo_position: number;
          priority: number;
          queue_id: string;
          queued_at: string;
          r2_key: string;
          reference_keys: string[];
          user_id: string;
        }[];
      };
      can_send_in_conversation: { Args: { cid: string }; Returns: boolean };
      consume_translation_quota: { Args: { uid: string }; Returns: boolean };
      current_plan: { Args: { uid: string }; Returns: string };
      daily_pick_quota: { Args: { uid: string }; Returns: number };
      generate_daily_picks: { Args: { p_date?: string; p_exposure_cap?: number }; Returns: number };
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean };
      is_conversation_member: { Args: { cid: string }; Returns: boolean };
      is_enabled_market: { Args: { c: string }; Returns: boolean };
      is_match_member: { Args: { mid: string }; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_verified_active: { Args: { uid: string }; Returns: boolean };
      my_entitlements: { Args: Record<PropertyKey, never>; Returns: Json };
      received_likes_count: { Args: Record<PropertyKey, never>; Returns: number };
      restricted_partners: { Args: Record<PropertyKey, never>; Returns: { nickname: string | null; user_id: string }[] };
    };
    Enums: {
      gender: "male" | "female" | "nonbinary";
      intent: "language_exchange" | "friendship" | "dating";
      message_type: "text" | "image" | "voice" | "system";
      moderation_status: "pending" | "approved" | "rejected";
      report_reason: "spam" | "scam" | "sexual" | "harassment" | "underage" | "fake_profile" | "other";
      report_status: "open" | "reviewing" | "actioned" | "dismissed";
      safety_flag: "money_request" | "external_messenger" | "sexual_coercion";
      sanction_type: "warning" | "suspend_7d" | "permanent_ban" | "suspend_pending_review" | "reinstated";
      store: "app_store" | "play_store" | "web";
      subscription_status: "active" | "grace" | "cancelled" | "expired" | "refunded";
      user_status: "active" | "suspended" | "banned" | "deleted";
      verification_method: "kr_phone" | "passport_ekyc";
      verification_result: "pending" | "passed" | "failed";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      gender: ["male", "female", "nonbinary"],
      intent: ["language_exchange", "friendship", "dating"],
      message_type: ["text", "image", "voice", "system"],
      moderation_status: ["pending", "approved", "rejected"],
      report_reason: ["spam", "scam", "sexual", "harassment", "underage", "fake_profile", "other"],
      report_status: ["open", "reviewing", "actioned", "dismissed"],
      safety_flag: ["money_request", "external_messenger", "sexual_coercion"],
      sanction_type: ["warning", "suspend_7d", "permanent_ban", "suspend_pending_review", "reinstated"],
      store: ["app_store", "play_store", "web"],
      subscription_status: ["active", "grace", "cancelled", "expired", "refunded"],
      user_status: ["active", "suspended", "banned", "deleted"],
      verification_method: ["kr_phone", "passport_ekyc"],
      verification_result: ["pending", "passed", "failed"],
    },
  },
} as const;
