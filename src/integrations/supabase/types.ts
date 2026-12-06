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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          disabled_at: string | null
          enabled: boolean
          enabled_at: string | null
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          disabled_at?: string | null
          enabled?: boolean
          enabled_at?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          disabled_at?: string | null
          enabled?: boolean
          enabled_at?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      challenge_invites: {
        Row: {
          accepted_at: string | null
          challenge_level: string | null
          challenged_id: string
          challenger_id: string
          coffre_amount: number
          coffre_fee: number
          completed_at: string | null
          created_at: string
          distance_km: number
          duel_ends_at: string | null
          expires_at: string
          id: string
          responded_at: string | null
          scheduled_date: string | null
          stake_fp: number
          status: Database["public"]["Enums"]["challenge_invite_status"]
          winner_id: string | null
          winner_reward: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          challenge_level?: string | null
          challenged_id: string
          challenger_id: string
          coffre_amount?: number
          coffre_fee?: number
          completed_at?: string | null
          created_at?: string
          distance_km?: number
          duel_ends_at?: string | null
          expires_at?: string
          id?: string
          responded_at?: string | null
          scheduled_date?: string | null
          stake_fp?: number
          status?: Database["public"]["Enums"]["challenge_invite_status"]
          winner_id?: string | null
          winner_reward?: number
        }
        Update: {
          accepted_at?: string | null
          challenge_level?: string | null
          challenged_id?: string
          challenger_id?: string
          coffre_amount?: number
          coffre_fee?: number
          completed_at?: string | null
          created_at?: string
          distance_km?: number
          duel_ends_at?: string | null
          expires_at?: string
          id?: string
          responded_at?: string | null
          scheduled_date?: string | null
          stake_fp?: number
          status?: Database["public"]["Enums"]["challenge_invite_status"]
          winner_id?: string | null
          winner_reward?: number
        }
        Relationships: []
      }
      challenge_participations: {
        Row: {
          challenge_id: string
          completed: boolean
          created_at: string
          distance_km: number
          duration_seconds: number
          id: string
          team_id: string
          total_fp: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          completed?: boolean
          created_at?: string
          distance_km?: number
          duration_seconds?: number
          id?: string
          team_id: string
          total_fp?: number
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed?: boolean
          created_at?: string
          distance_km?: number
          duration_seconds?: number
          id?: string
          team_id?: string
          total_fp?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_participations_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_results: {
        Row: {
          challenge_id: string
          completed: boolean | null
          created_at: string | null
          distance_km: number | null
          freak_points: number | null
          id: string
          time_seconds: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          completed?: boolean | null
          created_at?: string | null
          distance_km?: number | null
          freak_points?: number | null
          id?: string
          time_seconds?: number | null
          user_id: string
        }
        Update: {
          challenge_id?: string
          completed?: boolean | null
          created_at?: string | null
          distance_km?: number | null
          freak_points?: number | null
          id?: string
          time_seconds?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_results_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          accepted_at: string | null
          coffre_amount: number
          coffre_fee: number
          created_at: string | null
          distance_km: number
          end_date: string | null
          id: string
          is_tie: boolean
          max_members: number | null
          reward_fp: number
          stake_fp: number
          start_date: string | null
          status: Database["public"]["Enums"]["challenge_status"] | null
          team_a_avg_time: number | null
          team_a_id: string
          team_a_members: string[] | null
          team_a_name: string | null
          team_b_avg_time: number | null
          team_b_id: string | null
          team_b_members: string[] | null
          team_b_name: string | null
          time_limit_hours: number | null
          winner_reward: number
          winner_team_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          coffre_amount?: number
          coffre_fee?: number
          created_at?: string | null
          distance_km?: number
          end_date?: string | null
          id?: string
          is_tie?: boolean
          max_members?: number | null
          reward_fp?: number
          stake_fp?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["challenge_status"] | null
          team_a_avg_time?: number | null
          team_a_id: string
          team_a_members?: string[] | null
          team_a_name?: string | null
          team_b_avg_time?: number | null
          team_b_id?: string | null
          team_b_members?: string[] | null
          team_b_name?: string | null
          time_limit_hours?: number | null
          winner_reward?: number
          winner_team_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          coffre_amount?: number
          coffre_fee?: number
          created_at?: string | null
          distance_km?: number
          end_date?: string | null
          id?: string
          is_tie?: boolean
          max_members?: number | null
          reward_fp?: number
          stake_fp?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["challenge_status"] | null
          team_a_avg_time?: number | null
          team_a_id?: string
          team_a_members?: string[] | null
          team_a_name?: string | null
          team_b_avg_time?: number | null
          team_b_id?: string | null
          team_b_members?: string[] | null
          team_b_name?: string | null
          time_limit_hours?: number | null
          winner_reward?: number
          winner_team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "challenges_team_a_id_fkey"
            columns: ["team_a_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenges_team_b_id_fkey"
            columns: ["team_b_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "challenges_winner_team_id_fkey"
            columns: ["winner_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_participations: {
        Row: {
          activity_id: string | null
          attempt_status: string
          completed: boolean
          created_at: string
          distance_km: number
          duration_seconds: number
          finished_at: string | null
          id: string
          invite_id: string
          settlement_eligible: boolean
          started_at: string | null
          threshold_reached_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          attempt_status?: string
          completed?: boolean
          created_at?: string
          distance_km?: number
          duration_seconds?: number
          finished_at?: string | null
          id?: string
          invite_id: string
          settlement_eligible?: boolean
          started_at?: string | null
          threshold_reached_at?: string | null
          user_id: string
        }
        Update: {
          activity_id?: string | null
          attempt_status?: string
          completed?: boolean
          created_at?: string
          distance_km?: number
          duration_seconds?: number
          finished_at?: string | null
          id?: string
          invite_id?: string
          settlement_eligible?: boolean
          started_at?: string | null
          threshold_reached_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duel_participations_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "user_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_participations_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "challenge_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      event_activity_ledger: {
        Row: {
          activity_id: string
          distance_km: number
          historical: boolean
          participation_id: string
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          distance_km: number
          historical?: boolean
          participation_id: string
          recorded_at?: string
        }
        Update: {
          activity_id?: string
          distance_km?: number
          historical?: boolean
          participation_id?: string
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_activity_ledger_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "user_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_activity_ledger_participation_id_fkey"
            columns: ["participation_id"]
            isOneToOne: false
            referencedRelation: "event_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      event_participants: {
        Row: {
          completed: boolean
          completed_at: string | null
          distance_completed: number
          event_distance_km: number | null
          event_end_date: string | null
          event_id: string | null
          event_reward_fp: number | null
          event_start_date: string | null
          event_title: string | null
          fp_earned: number
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          distance_completed?: number
          event_distance_km?: number | null
          event_end_date?: string | null
          event_id?: string | null
          event_reward_fp?: number | null
          event_start_date?: string | null
          event_title?: string | null
          fp_earned?: number
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          distance_completed?: number
          event_distance_km?: number | null
          event_end_date?: string | null
          event_id?: string | null
          event_reward_fp?: number | null
          event_start_date?: string | null
          event_title?: string | null
          fp_earned?: number
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          bonus_description: string | null
          created_at: string
          description: string | null
          distance_km: number
          end_date: string
          id: string
          image_url: string | null
          max_participants: number | null
          reward_fp: number
          start_date: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          bonus_description?: string | null
          created_at?: string
          description?: string | null
          distance_km?: number
          end_date: string
          id?: string
          image_url?: string | null
          max_participants?: number | null
          reward_fp?: number
          start_date: string
          status?: string
          title: string
        }
        Update: {
          bonus_description?: string | null
          created_at?: string
          description?: string | null
          distance_km?: number
          end_date?: string
          id?: string
          image_url?: string | null
          max_participants?: number | null
          reward_fp?: number
          start_date?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      followers: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      leaderboard_positions: {
        Row: {
          distance_km: number
          id: string
          period: string
          position: number
          recorded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          distance_km?: number
          id?: string
          period: string
          position: number
          recorded_at?: string
          user_id: string
        }
        Update: {
          distance_km?: number
          id?: string
          period?: string
          position?: number
          recorded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mobile_money_orders: {
        Row: {
          admin_note: string | null
          country: string | null
          created_at: string
          fp_price: number
          id: string
          operator: string
          order_number: string
          payout_amount: number
          payout_currency: string
          phone_number: string
          processed_at: string | null
          processed_by: string | null
          product_id: string | null
          product_name: string
          refunded: boolean
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          country?: string | null
          created_at?: string
          fp_price: number
          id?: string
          operator: string
          order_number: string
          payout_amount: number
          payout_currency?: string
          phone_number: string
          processed_at?: string | null
          processed_by?: string | null
          product_id?: string | null
          product_name: string
          refunded?: boolean
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          country?: string | null
          created_at?: string
          fp_price?: number
          id?: string
          operator?: string
          order_number?: string
          payout_amount?: number
          payout_currency?: string
          phone_number?: string
          processed_at?: string | null
          processed_by?: string | null
          product_id?: string | null
          product_name?: string
          refunded?: boolean
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mobile_money_orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string | null
          read: boolean
          related_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          related_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          created_at: string
          discount_amount: number
          fp_used: number
          id: string
          product_id: string
          quantity: number
          status: string
          total_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_amount?: number
          fp_used?: number
          id?: string
          product_id: string
          quantity?: number
          status?: string
          total_price: number
          user_id: string
        }
        Update: {
          created_at?: string
          discount_amount?: number
          fp_used?: number
          id?: string
          product_id?: string
          quantity?: number
          status?: string
          total_price?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          note: string | null
          token: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          note?: string | null
          token?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          note?: string | null
          token?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string | null
          country: string | null
          created_at: string
          currency: string
          description: string | null
          fp_discount_rate: number | null
          id: string
          image_url: string | null
          in_stock: boolean | null
          max_fp_discount: number | null
          name: string
          operator: string | null
          payout_amount: number | null
          payout_currency: string
          price: number
          product_type: string
          stock_quantity: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          fp_discount_rate?: number | null
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          max_fp_discount?: number | null
          name: string
          operator?: string | null
          payout_amount?: number | null
          payout_currency?: string
          price: number
          product_type?: string
          stock_quantity?: number | null
        }
        Update: {
          category?: string | null
          country?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          fp_discount_rate?: number | null
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          max_fp_discount?: number | null
          name?: string
          operator?: string | null
          payout_amount?: number | null
          payout_currency?: string
          price?: number
          product_type?: string
          stock_quantity?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          country: string | null
          created_at: string | null
          fitness_level: Database["public"]["Enums"]["fitness_level"] | null
          fp_base: number
          gender: Database["public"]["Enums"]["gender_type"] | null
          goal: Database["public"]["Enums"]["fitness_goal"] | null
          id: string
          onboarding_completed: boolean | null
          total_activities: number | null
          total_fp: number | null
          total_km: number | null
          total_steps: number | null
          updated_at: string | null
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string | null
          fitness_level?: Database["public"]["Enums"]["fitness_level"] | null
          fp_base?: number
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: Database["public"]["Enums"]["fitness_goal"] | null
          id?: string
          onboarding_completed?: boolean | null
          total_activities?: number | null
          total_fp?: number | null
          total_km?: number | null
          total_steps?: number | null
          updated_at?: string | null
          user_id: string
          username: string
        }
        Update: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string | null
          fitness_level?: Database["public"]["Enums"]["fitness_level"] | null
          fp_base?: number
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: Database["public"]["Enums"]["fitness_goal"] | null
          id?: string
          onboarding_completed?: boolean | null
          total_activities?: number | null
          total_fp?: number | null
          total_km?: number | null
          total_steps?: number | null
          updated_at?: string | null
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      purchase_qrcodes: {
        Row: {
          created_at: string
          discount_amount: number
          expires_at: string | null
          fp_used: number
          id: string
          product_id: string
          qr_data: string
          qr_uid: string | null
          scanned_by: string | null
          status: string
          total_price: number
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_amount?: number
          expires_at?: string | null
          fp_used?: number
          id?: string
          product_id: string
          qr_data: string
          qr_uid?: string | null
          scanned_by?: string | null
          status?: string
          total_price?: number
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          discount_amount?: number
          expires_at?: string | null
          fp_used?: number
          id?: string
          product_id?: string
          qr_data?: string
          qr_uid?: string | null
          scanned_by?: string | null
          status?: string
          total_price?: number
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_qrcodes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referee_id: string
          referrer_id: string
          reward_fp: number
          rewarded: boolean
          rewarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referee_id: string
          referrer_id: string
          reward_fp?: number
          rewarded?: boolean
          rewarded_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          referee_id?: string
          referrer_id?: string
          reward_fp?: number
          rewarded?: boolean
          rewarded_at?: string | null
        }
        Relationships: []
      }
      season_reset_logs: {
        Row: {
          admin_id: string
          created_at: string
          duels_settled: number
          fp_refunded: number
          id: string
          result: string
          season_from: number
          season_to: number
          team_challenges_settled: number
          total_fp_reset: number
          total_km_reset: number
          users_affected: number
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          created_at?: string
          duels_settled?: number
          fp_refunded?: number
          id?: string
          result?: string
          season_from: number
          season_to: number
          team_challenges_settled?: number
          total_fp_reset?: number
          total_km_reset?: number
          users_affected?: number
        }
        Update: {
          admin_id?: string
          created_at?: string
          duels_settled?: number
          fp_refunded?: number
          id?: string
          result?: string
          season_from?: number
          season_to?: number
          team_challenges_settled?: number
          total_fp_reset?: number
          total_km_reset?: number
          users_affected?: number
        }
        Relationships: []
      }
      seasons: {
        Row: {
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          number: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          number: number
          started_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          number?: number
          started_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          created_at: string
          id: string
          is_admin: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message: string
          sender_id: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_admin?: boolean
          message?: string
          sender_id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          category: string
          created_at: string
          id: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string | null
          id: string
          invited_by: string | null
          status: Database["public"]["Enums"]["member_status"] | null
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          invited_by?: string | null
          status?: Database["public"]["Enums"]["member_status"] | null
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          invited_by?: string | null
          status?: Database["public"]["Enums"]["member_status"] | null
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          closed_at: string | null
          created_at: string | null
          creator_id: string
          expires_at: string | null
          id: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string | null
          creator_id: string
          expires_at?: string | null
          id?: string
          name: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string | null
          creator_id?: string
          expires_at?: string | null
          id?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      user_activities: {
        Row: {
          avg_speed: number | null
          calories: number | null
          created_at: string | null
          distance_km: number
          duel_invite_id: string | null
          duel_received_at: string | null
          duration_seconds: number
          fp_from_km: number | null
          fp_from_steps: number | null
          gps_points: Json | null
          gps_version: number
          id: string
          integrity_status:
            | Database["public"]["Enums"]["integrity_status"]
            | null
          started_at: string | null
          steps: number
          total_fp: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_speed?: number | null
          calories?: number | null
          created_at?: string | null
          distance_km?: number
          duel_invite_id?: string | null
          duel_received_at?: string | null
          duration_seconds?: number
          fp_from_km?: number | null
          fp_from_steps?: number | null
          gps_points?: Json | null
          gps_version?: number
          id?: string
          integrity_status?:
            | Database["public"]["Enums"]["integrity_status"]
            | null
          started_at?: string | null
          steps?: number
          total_fp?: number | null
          user_id: string
        }
        Update: {
          avg_speed?: number | null
          calories?: number | null
          created_at?: string | null
          distance_km?: number
          duel_invite_id?: string | null
          duel_received_at?: string | null
          duration_seconds?: number
          fp_from_km?: number | null
          fp_from_steps?: number | null
          gps_points?: Json | null
          gps_version?: number
          id?: string
          integrity_status?:
            | Database["public"]["Enums"]["integrity_status"]
            | null
          started_at?: string | null
          steps?: number
          total_fp?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activities_duel_invite_id_fkey"
            columns: ["duel_invite_id"]
            isOneToOne: false
            referencedRelation: "challenge_invites"
            referencedColumns: ["id"]
          },
        ]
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
      accept_duel_invite: { Args: { p_invite_id: string }; Returns: undefined }
      accept_team_invite: { Args: { p_team_id: string }; Returns: undefined }
      admin_challenge_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_delete_product: {
        Args: { p_product_id: string }
        Returns: undefined
      }
      admin_referral_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          referee_username: string
          referrer_username: string
          reward_fp: number
          rewarded: boolean
          rewarded_at: string
        }[]
      }
      admin_reset_season: {
        Args: Record<PropertyKey, never>
        Returns: {
          duels_settled: number
          fp_refunded: number
          fp_reset: number
          km_reset: number
          new_season: number
          team_challenges_settled: number
          users_affected: number
        }[]
      }
      admin_season_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          last_reset_at: string
          season_number: number
          season_started_at: string
          total_fp: number
          total_km: number
          users_count: number
        }[]
      }
      admin_set_referral_enabled: {
        Args: { p_enabled: boolean }
        Returns: undefined
      }
      admin_update_mm_order: {
        Args: { p_note?: string; p_order_id: string; p_status: string }
        Returns: undefined
      }
      apply_referral_reward: { Args: { p_referee: string }; Returns: undefined }
      claim_partner_invite: { Args: { p_token: string }; Returns: boolean }
      cleanup_expired_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      close_group: {
        Args: { p_status: string; p_team_id: string }
        Returns: undefined
      }
      create_duel_invite: {
        Args: {
          p_challenged: string
          p_distance: number
          p_level: string
          p_scheduled?: string
        }
        Returns: string
      }
      create_group: {
        Args: { p_invitees: string[]; p_name: string }
        Returns: string
      }
      current_season_start: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      delete_group: { Args: { p_team_id: string }; Returns: undefined }
      duel_gps_result: {
        Args: {
          p_distance: number
          p_points: Json
          p_seconds: number
          p_started_at: number
          p_target: number
        }
        Returns: {
          distance_km: number
          duration_seconds: number
          threshold_ms: number
        }[]
      }
      duel_level_stake: { Args: { p_level: string }; Returns: number }
      expire_duel_invites: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_duels: { Args: Record<PropertyKey, never>; Returns: undefined }
      expire_old_challenges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_old_qrcodes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_team_challenges: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      finalize_duel: {
        Args: { p_invite_id: string; p_winner_id: string }
        Returns: undefined
      }
      finalize_duel_activity: {
        Args: {
          p_activity_id: string
          p_invite_id: string
          p_run: Json
          p_started_at: number
        }
        Returns: undefined
      }
      finalize_duel_auto: { Args: { p_invite_id: string }; Returns: undefined }
      finalize_team_challenge: {
        Args: { p_challenge_id: string }
        Returns: {
          avg_a: number
          avg_b: number
          winner_team_id: string
        }[]
      }
      get_follow_counts: {
        Args: { p_user_id: string }
        Returns: {
          follower_count: number
          following_count: number
          is_following: boolean
        }[]
      }
      get_leaderboard: {
        Args: { p_limit?: number; p_period?: string }
        Returns: {
          avatar_url: string
          delta: number
          distance_km: number
          previous_position: number
          rank_position: number
          total_fp: number
          user_id: string
          username: string
        }[]
      }
      get_team_member_count: { Args: { p_team_id: string }; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_to_group: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: undefined
      }
      is_team_member: {
        Args: { p_team_id: string; p_user_id: string }
        Returns: boolean
      }
      is_username_available: { Args: { p_username: string }; Returns: boolean }
      my_group_challenges: { Args: Record<PropertyKey, never>; Returns: Json }
      my_referral_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          kind: string
          km: number
          other_avatar: string
          other_username: string
          reward_fp: number
          rewarded: boolean
        }[]
      }
      partner_scan_validate: {
        Args: { p_uid: string }
        Returns: {
          already_used: boolean
          expired: boolean
          status: string
          used_at: string
        }[]
      }
      period_start: { Args: { p_period: string }; Returns: string }
      propose_group_challenge: {
        Args: {
          p_distance_km: number
          p_hours: number
          p_my_team: string
          p_stake_fp: number
          p_target_team: string
        }
        Returns: string
      }
      purchase_mobile_money: {
        Args: { p_phone: string; p_product_id: string }
        Returns: {
          fp_price: number
          order_id: string
          order_number: string
          status: string
        }[]
      }
      purchase_with_fp: {
        Args: { p_fp_to_use: number; p_product_id: string }
        Returns: {
          discount_amount: number
          fp_used: number
          qr_data: string
          qr_id: string
          qr_uid: string
          total_price: number
        }[]
      }
      recover_duel_attempt: {
        Args: { p_invite_id: string; p_user_id: string }
        Returns: boolean
      }
      referral_enabled: { Args: Record<PropertyKey, never>; Returns: boolean }
      refuse_duel_invite: { Args: { p_invite_id: string }; Returns: undefined }
      resolve_duel: {
        Args: { p_force: boolean; p_invite_id: string }
        Returns: undefined
      }
      respond_group_challenge: {
        Args: { p_accept: boolean; p_challenge_id: string }
        Returns: undefined
      }
      scan_qrcode_lookup: {
        Args: { p_uid: string }
        Returns: {
          buyer_name: string
          created_at: string
          discount_amount: number
          expires_at: string
          fp_used: number
          id: string
          product_name: string
          qr_uid: string
          status: string
          total_price: number
          used_at: string
        }[]
      }
      scan_qrcode_validate: {
        Args: { p_uid: string }
        Returns: {
          already_used: boolean
          status: string
          used_at: string
        }[]
      }
      set_referrer: { Args: { p_username: string }; Returns: string }
      snapshot_leaderboard: { Args: { p_period?: string }; Returns: undefined }
      start_duel_attempt: { Args: { p_invite_id: string }; Returns: undefined }
      submit_duel_run: {
        Args: {
          p_distance_km: number
          p_duration_seconds: number
          p_invite_id: string
        }
        Returns: undefined
      }
      submit_team_challenge_run: {
        Args: {
          p_challenge_id: string
          p_distance_km: number
          p_duration_seconds: number
          p_total_fp: number
        }
        Returns: undefined
      }
      sync_event_progress: {
        Args: { p_distance_km: number }
        Returns: undefined
      }
      update_profile_stats: { Args: { p_user_id: string }; Returns: undefined }
      user_active_group: { Args: { p_user: string }; Returns: string }
      valid_gps_point: { Args: { pt: Json }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "partner"
      challenge_invite_status:
        | "pending"
        | "accepted"
        | "refused"
        | "expired"
        | "completed"
      challenge_status:
        | "pending"
        | "active"
        | "completed"
        | "open"
        | "cancelled"
      fitness_goal: "perdre_poids" | "endurance" | "performance" | "bien_etre"
      fitness_level: "debutant" | "intermediaire" | "avance" | "pro"
      gender_type: "homme" | "femme"
      integrity_status: "clean" | "suspect" | "fraud"
      member_status: "invited" | "accepted"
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
      app_role: ["admin", "moderator", "user", "partner"],
      challenge_invite_status: [
        "pending",
        "accepted",
        "refused",
        "expired",
        "completed",
      ],
      challenge_status: ["pending", "active", "completed", "open", "cancelled"],
      fitness_goal: ["perdre_poids", "endurance", "performance", "bien_etre"],
      fitness_level: ["debutant", "intermediaire", "avance", "pro"],
      gender_type: ["homme", "femme"],
      integrity_status: ["clean", "suspect", "fraud"],
      member_status: ["invited", "accepted"],
    },
  },
} as const
