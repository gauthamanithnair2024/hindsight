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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      account_history: {
        Row: {
          account_username: string
          action: string
          created_at: string
          id: string
          ip_address: unknown
          platform: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          account_username: string
          action: string
          created_at?: string
          id?: string
          ip_address?: unknown
          platform: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          account_username?: string
          action?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          platform?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      account_processing_queue: {
        Row: {
          account_id: string
          created_at: string
          error_message: string | null
          id: string
          platform: string
          retry_count: number
          status: string
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          account_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          platform: string
          retry_count?: number
          status?: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          account_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          platform?: string
          retry_count?: number
          status?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_processing_queue_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_processing_queue_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "account_processing_queue_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
        ]
      }
      account_tags: {
        Row: {
          account_id: string
          created_at: string
          id: string
          tag_id: string
        }
        Insert: {
          account_id: string
          created_at?: string
          id?: string
          tag_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_tags_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_tags_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "account_tags_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "account_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_actions: {
        Row: {
          action_type: string
          admin_user_id: string
          created_at: string
          details: Json | null
          id: string
          ip_address: unknown
          target_user_id: string | null
          user_agent: string | null
        }
        Insert: {
          action_type: string
          admin_user_id: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: unknown
          target_user_id?: string | null
          user_agent?: string | null
        }
        Update: {
          action_type?: string
          admin_user_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: unknown
          target_user_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_client_tags: {
        Row: {
          admin_tag_id: string
          assigned_by_admin_id: string
          client_id: string
          created_at: string
          id: string
        }
        Insert: {
          admin_tag_id: string
          assigned_by_admin_id: string
          client_id: string
          created_at?: string
          id?: string
        }
        Update: {
          admin_tag_id?: string
          assigned_by_admin_id?: string
          client_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_client_tags_admin_tag_id_fkey"
            columns: ["admin_tag_id"]
            isOneToOne: false
            referencedRelation: "admin_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_tags: {
        Row: {
          color: string
          created_at: string
          created_by_admin_id: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          created_by_admin_id: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by_admin_id?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_brain_chats: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_brain_messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string
          id: string
          role: string
        }
        Insert: {
          chat_id: string
          content: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_brain_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "ai_brain_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      banner_messages: {
        Row: {
          created_at: string
          created_by_admin_id: string
          expires_at: string | null
          id: string
          is_active: boolean
          message: string
          message_type: string
          target_origin: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by_admin_id: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message: string
          message_type?: string
          target_origin?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_admin_id?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          message?: string
          message_type?: string
          target_origin?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      campaign_accounts: {
        Row: {
          account_id: string
          baseline_engagement_rate: number | null
          baseline_followers: number | null
          baseline_total_comments: number | null
          baseline_total_likes: number | null
          baseline_total_views: number | null
          campaign_id: string
          created_at: string
          current_engagement_rate: number | null
          current_followers: number | null
          current_total_comments: number | null
          current_total_likes: number | null
          current_total_views: number | null
          id: string
          last_synced_at: string | null
        }
        Insert: {
          account_id: string
          baseline_engagement_rate?: number | null
          baseline_followers?: number | null
          baseline_total_comments?: number | null
          baseline_total_likes?: number | null
          baseline_total_views?: number | null
          campaign_id: string
          created_at?: string
          current_engagement_rate?: number | null
          current_followers?: number | null
          current_total_comments?: number | null
          current_total_likes?: number | null
          current_total_views?: number | null
          id?: string
          last_synced_at?: string | null
        }
        Update: {
          account_id?: string
          baseline_engagement_rate?: number | null
          baseline_followers?: number | null
          baseline_total_comments?: number | null
          baseline_total_likes?: number | null
          baseline_total_views?: number | null
          campaign_id?: string
          created_at?: string
          current_engagement_rate?: number | null
          current_followers?: number | null
          current_total_comments?: number | null
          current_total_likes?: number | null
          current_total_views?: number | null
          id?: string
          last_synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_accounts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_accounts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "campaign_accounts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "campaign_accounts_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          created_at: string
          description: string | null
          end_date: string
          id: string
          name: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date: string
          id?: string
          name: string
          start_date: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string
          id?: string
          name?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string
          description: string
          feedback_type: string
          id: string
          priority: string | null
          reward_granted: boolean | null
          status: string | null
          title: string
          updated_at: string
          user_email: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          feedback_type: string
          id?: string
          priority?: string | null
          reward_granted?: boolean | null
          status?: string | null
          title: string
          updated_at?: string
          user_email: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          feedback_type?: string
          id?: string
          priority?: string | null
          reward_granted?: boolean | null
          status?: string | null
          title?: string
          updated_at?: string
          user_email?: string
          user_id?: string | null
        }
        Relationships: []
      }
      instagram_account_data: {
        Row: {
          ai_summary: Json | null
          audience_insights: Json | null
          avg_comments: number | null
          avg_likes: number | null
          avg_views: number | null
          BANNED: boolean | null
          best_posting_times: Json | null
          biography: string | null
          business_category: string | null
          created_at: string
          day_performance: Json | null
          engagement_rate: number | null
          external_urls: Json | null
          followers_count: number | null
          following_count: number | null
          full_name: string | null
          growth_analysis: Json | null
          hourly_performance: Json | null
          id: string
          image_posts: number | null
          inactive: boolean | null
          incomplete: boolean | null
          is_business_account: boolean | null
          is_private: boolean | null
          is_verified: boolean | null
          new_posts_number: number | null
          origin: string | null
          platform_user_id: string | null
          posts_by_month: Json | null
          posts_count: number | null
          profile_picture_url: string | null
          raw_posts_json: Json | null
          top_posts: Json | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_views: number | null
          updated_at: string
          username: string | null
          video_posts: number | null
        }
        Insert: {
          ai_summary?: Json | null
          audience_insights?: Json | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          BANNED?: boolean | null
          best_posting_times?: Json | null
          biography?: string | null
          business_category?: string | null
          created_at?: string
          day_performance?: Json | null
          engagement_rate?: number | null
          external_urls?: Json | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          growth_analysis?: Json | null
          hourly_performance?: Json | null
          id?: string
          image_posts?: number | null
          inactive?: boolean | null
          incomplete?: boolean | null
          is_business_account?: boolean | null
          is_private?: boolean | null
          is_verified?: boolean | null
          new_posts_number?: number | null
          origin?: string | null
          platform_user_id?: string | null
          posts_by_month?: Json | null
          posts_count?: number | null
          profile_picture_url?: string | null
          raw_posts_json?: Json | null
          top_posts?: Json | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_views?: number | null
          updated_at?: string
          username?: string | null
          video_posts?: number | null
        }
        Update: {
          ai_summary?: Json | null
          audience_insights?: Json | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          BANNED?: boolean | null
          best_posting_times?: Json | null
          biography?: string | null
          business_category?: string | null
          created_at?: string
          day_performance?: Json | null
          engagement_rate?: number | null
          external_urls?: Json | null
          followers_count?: number | null
          following_count?: number | null
          full_name?: string | null
          growth_analysis?: Json | null
          hourly_performance?: Json | null
          id?: string
          image_posts?: number | null
          inactive?: boolean | null
          incomplete?: boolean | null
          is_business_account?: boolean | null
          is_private?: boolean | null
          is_verified?: boolean | null
          new_posts_number?: number | null
          origin?: string | null
          platform_user_id?: string | null
          posts_by_month?: Json | null
          posts_count?: number | null
          profile_picture_url?: string | null
          raw_posts_json?: Json | null
          top_posts?: Json | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_views?: number | null
          updated_at?: string
          username?: string | null
          video_posts?: number | null
        }
        Relationships: []
      }
      instagram_posts: {
        Row: {
          account_data_id: string | null
          caption: string | null
          cdn_link: string | null
          comments: number | null
          created_at: string | null
          created_time: string | null
          day: number | null
          engagement: number | null
          hour: number | null
          id: string
          is_video_post: boolean | null
          likes: number | null
          month: number | null
          platform_user_id: string
          post_id: string
          shortcode: string | null
          transcript: string | null
          url: string | null
          views: number | null
          weekday: string | null
          year: number | null
        }
        Insert: {
          account_data_id?: string | null
          caption?: string | null
          cdn_link?: string | null
          comments?: number | null
          created_at?: string | null
          created_time?: string | null
          day?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          is_video_post?: boolean | null
          likes?: number | null
          month?: number | null
          platform_user_id: string
          post_id: string
          shortcode?: string | null
          transcript?: string | null
          url?: string | null
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Update: {
          account_data_id?: string | null
          caption?: string | null
          cdn_link?: string | null
          comments?: number | null
          created_at?: string | null
          created_time?: string | null
          day?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          is_video_post?: boolean | null
          likes?: number | null
          month?: number | null
          platform_user_id?: string
          post_id?: string
          shortcode?: string | null
          transcript?: string | null
          url?: string | null
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "instagram_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "instagram_account_data"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instagram_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "v_instagram_accounts_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instagram_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["data_id"]
          },
        ]
      }
      profiles: {
        Row: {
          abuse_flagged: boolean | null
          abuse_flagged_at: string | null
          abuse_reason: string | null
          BETA: boolean | null
          created_at: string | null
          current_subscription_id: string | null
          email: string | null
          full_name: string | null
          id: string
          is_admin: boolean | null
          max_accounts: number | null
          mediaflooding: boolean | null
          origin: string | null
          plan_id: string | null
          razorpay_customer_id: string | null
          referral_completed: boolean
          subscription_accounts: number | null
          subscription_end_date: string | null
          subscription_renewed_on: string | null
          subscription_start_date: string | null
          subscription_status: string | null
          SUPER_ADMIN: boolean | null
          updated_at: string | null
        }
        Insert: {
          abuse_flagged?: boolean | null
          abuse_flagged_at?: string | null
          abuse_reason?: string | null
          BETA?: boolean | null
          created_at?: string | null
          current_subscription_id?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_admin?: boolean | null
          max_accounts?: number | null
          mediaflooding?: boolean | null
          origin?: string | null
          plan_id?: string | null
          razorpay_customer_id?: string | null
          referral_completed?: boolean
          subscription_accounts?: number | null
          subscription_end_date?: string | null
          subscription_renewed_on?: string | null
          subscription_start_date?: string | null
          subscription_status?: string | null
          SUPER_ADMIN?: boolean | null
          updated_at?: string | null
        }
        Update: {
          abuse_flagged?: boolean | null
          abuse_flagged_at?: string | null
          abuse_reason?: string | null
          BETA?: boolean | null
          created_at?: string | null
          current_subscription_id?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean | null
          max_accounts?: number | null
          mediaflooding?: boolean | null
          origin?: string | null
          plan_id?: string | null
          razorpay_customer_id?: string | null
          referral_completed?: boolean
          subscription_accounts?: number | null
          subscription_end_date?: string | null
          subscription_renewed_on?: string | null
          subscription_start_date?: string | null
          subscription_status?: string | null
          SUPER_ADMIN?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_subscription_id_fkey"
            columns: ["current_subscription_id"]
            isOneToOne: false
            referencedRelation: "user_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      razorpay_payments: {
        Row: {
          accounts_count: number
          amount: number
          created_at: string
          currency: string
          id: string
          payment_completed_at: string | null
          plan_id: string | null
          razorpay_order_id: string
          razorpay_payment_id: string | null
          status: string
          subscription_months: number
          updated_at: string
          user_id: string
        }
        Insert: {
          accounts_count?: number
          amount: number
          created_at?: string
          currency?: string
          id?: string
          payment_completed_at?: string | null
          plan_id?: string | null
          razorpay_order_id: string
          razorpay_payment_id?: string | null
          status?: string
          subscription_months: number
          updated_at?: string
          user_id: string
        }
        Update: {
          accounts_count?: number
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          payment_completed_at?: string | null
          plan_id?: string | null
          razorpay_order_id?: string
          razorpay_payment_id?: string | null
          status?: string
          subscription_months?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referee_user_id: string
          referrer_code: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          referee_user_id: string
          referrer_code?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          referee_user_id?: string
          referrer_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referrer_code_fkey"
            columns: ["referrer_code"]
            isOneToOne: false
            referencedRelation: "referral_stats"
            referencedColumns: ["referral_code"]
          },
          {
            foreignKeyName: "referrals_referrer_code_fkey"
            columns: ["referrer_code"]
            isOneToOne: false
            referencedRelation: "referrers"
            referencedColumns: ["referral_code"]
          },
        ]
      }
      referrers: {
        Row: {
          cost_per_account: number | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          owner_email: string | null
          owner_name: string | null
          referral_code: string
          user_id: string
        }
        Insert: {
          cost_per_account?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          owner_email?: string | null
          owner_name?: string | null
          referral_code: string
          user_id: string
        }
        Update: {
          cost_per_account?: number | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          owner_email?: string | null
          owner_name?: string | null
          referral_code?: string
          user_id?: string
        }
        Relationships: []
      }
      scheduled_report_settings: {
        Row: {
          account_id: string
          created_at: string
          frequency: string
          id: string
          include_engagement: boolean
          include_growth: boolean
          include_posting_times: boolean
          include_top_posts: boolean
          is_active: boolean
          last_sent_at: string | null
          next_send_at: string | null
          notify_email: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          created_at?: string
          frequency?: string
          id?: string
          include_engagement?: boolean
          include_growth?: boolean
          include_posting_times?: boolean
          include_top_posts?: boolean
          is_active?: boolean
          last_sent_at?: string | null
          next_send_at?: string | null
          notify_email?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          frequency?: string
          id?: string
          include_engagement?: boolean
          include_growth?: boolean
          include_posting_times?: boolean
          include_top_posts?: boolean
          is_active?: boolean
          last_sent_at?: string | null
          next_send_at?: string | null
          notify_email?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_report_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_report_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "scheduled_report_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          client_email: string
          client_id: string | null
          created_at: string | null
          FAILED: boolean | null
          id: string
          platform: string | null
          platform_user_id: string | null
          status: string | null
          status_text: string | null
          updated_at: string | null
          username: string
        }
        Insert: {
          client_email: string
          client_id?: string | null
          created_at?: string | null
          FAILED?: boolean | null
          id?: string
          platform?: string | null
          platform_user_id?: string | null
          status?: string | null
          status_text?: string | null
          updated_at?: string | null
          username: string
        }
        Update: {
          client_email?: string
          client_id?: string | null
          created_at?: string | null
          FAILED?: boolean | null
          id?: string
          platform?: string | null
          platform_user_id?: string | null
          status?: string | null
          status_text?: string | null
          updated_at?: string | null
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_profile"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          tag_type: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          tag_type?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          tag_type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tiktok_account_data: {
        Row: {
          audience_insights: Json | null
          avatar_larger: string | null
          avg_comments: number | null
          avg_likes: number | null
          avg_views: number | null
          best_posting_times: Json | null
          created_at: string
          day_performance: Json | null
          engagement_rate: number | null
          follower_count: number | null
          following_count: number | null
          full_raw: Json | null
          growth_analysis: Json | null
          hashtag_analysis: Json | null
          hourly_performance: Json | null
          id: string
          is_business_account: boolean | null
          is_private: boolean | null
          last_scraped_at: string | null
          music_analysis: Json | null
          nickname: string | null
          platform_user_id: string
          posts_by_month: Json | null
          posts_fetched: number | null
          profile_picture_url: string | null
          scraping_completion_rate: number | null
          scraping_status: string | null
          signature: string | null
          top_posts: Json | null
          total_bookmarks: number | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_shares: number | null
          total_views: number | null
          updated_at: string
          username: string | null
          verified: boolean | null
          video_duration_analysis: Json | null
        }
        Insert: {
          audience_insights?: Json | null
          avatar_larger?: string | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          best_posting_times?: Json | null
          created_at?: string
          day_performance?: Json | null
          engagement_rate?: number | null
          follower_count?: number | null
          following_count?: number | null
          full_raw?: Json | null
          growth_analysis?: Json | null
          hashtag_analysis?: Json | null
          hourly_performance?: Json | null
          id?: string
          is_business_account?: boolean | null
          is_private?: boolean | null
          last_scraped_at?: string | null
          music_analysis?: Json | null
          nickname?: string | null
          platform_user_id: string
          posts_by_month?: Json | null
          posts_fetched?: number | null
          profile_picture_url?: string | null
          scraping_completion_rate?: number | null
          scraping_status?: string | null
          signature?: string | null
          top_posts?: Json | null
          total_bookmarks?: number | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_shares?: number | null
          total_views?: number | null
          updated_at?: string
          username?: string | null
          verified?: boolean | null
          video_duration_analysis?: Json | null
        }
        Update: {
          audience_insights?: Json | null
          avatar_larger?: string | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          best_posting_times?: Json | null
          created_at?: string
          day_performance?: Json | null
          engagement_rate?: number | null
          follower_count?: number | null
          following_count?: number | null
          full_raw?: Json | null
          growth_analysis?: Json | null
          hashtag_analysis?: Json | null
          hourly_performance?: Json | null
          id?: string
          is_business_account?: boolean | null
          is_private?: boolean | null
          last_scraped_at?: string | null
          music_analysis?: Json | null
          nickname?: string | null
          platform_user_id?: string
          posts_by_month?: Json | null
          posts_fetched?: number | null
          profile_picture_url?: string | null
          scraping_completion_rate?: number | null
          scraping_status?: string | null
          signature?: string | null
          top_posts?: Json | null
          total_bookmarks?: number | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_shares?: number | null
          total_views?: number | null
          updated_at?: string
          username?: string | null
          verified?: boolean | null
          video_duration_analysis?: Json | null
        }
        Relationships: []
      }
      tiktok_posts: {
        Row: {
          account_data_id: string | null
          comments: number | null
          created_at: string | null
          created_time: string | null
          day: number | null
          description: string | null
          duration_seconds: number | null
          engagement: number | null
          hour: number | null
          id: string
          likes: number | null
          month: number | null
          platform_user_id: string
          post_id: string
          shares: number | null
          url: string | null
          views: number | null
          weekday: string | null
          year: number | null
        }
        Insert: {
          account_data_id?: string | null
          comments?: number | null
          created_at?: string | null
          created_time?: string | null
          day?: number | null
          description?: string | null
          duration_seconds?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          likes?: number | null
          month?: number | null
          platform_user_id: string
          post_id: string
          shares?: number | null
          url?: string | null
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Update: {
          account_data_id?: string | null
          comments?: number | null
          created_at?: string | null
          created_time?: string | null
          day?: number | null
          description?: string | null
          duration_seconds?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          likes?: number | null
          month?: number | null
          platform_user_id?: string
          post_id?: string
          shares?: number | null
          url?: string | null
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tiktok_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "tiktok_account_data"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tiktok_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "v_tiktok_accounts_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      user_subscriptions: {
        Row: {
          accounts_count: number
          auto_renew: boolean | null
          created_at: string
          id: string
          payment_id: string | null
          plan_id: string | null
          status: string
          subscription_end: string
          subscription_start: string
          updated_at: string
          user_id: string
        }
        Insert: {
          accounts_count?: number
          auto_renew?: boolean | null
          created_at?: string
          id?: string
          payment_id?: string | null
          plan_id?: string | null
          status?: string
          subscription_end: string
          subscription_start: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accounts_count?: number
          auto_renew?: boolean | null
          created_at?: string
          id?: string
          payment_id?: string | null
          plan_id?: string | null
          status?: string
          subscription_end?: string
          subscription_start?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "razorpay_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist_signups: {
        Row: {
          answers: Json | null
          consent_marketing: boolean | null
          country: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          instagram_url: string | null
          instagram_username: string | null
          ip_address: unknown
          priority_reason: string | null
          priority_score: number | null
          referral_code: string | null
          signup_order: number | null
          social_summary: Json | null
          source: string | null
          subscribed: boolean | null
          tiktok_url: string | null
          tiktok_username: string | null
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          answers?: Json | null
          consent_marketing?: boolean | null
          country?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          instagram_url?: string | null
          instagram_username?: string | null
          ip_address?: unknown
          priority_reason?: string | null
          priority_score?: number | null
          referral_code?: string | null
          signup_order?: number | null
          social_summary?: Json | null
          source?: string | null
          subscribed?: boolean | null
          tiktok_url?: string | null
          tiktok_username?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          answers?: Json | null
          consent_marketing?: boolean | null
          country?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          instagram_url?: string | null
          instagram_username?: string | null
          ip_address?: unknown
          priority_reason?: string | null
          priority_score?: number | null
          referral_code?: string | null
          signup_order?: number | null
          social_summary?: Json | null
          source?: string | null
          subscribed?: boolean | null
          tiktok_url?: string | null
          tiktok_username?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      watchlist_alert_logs: {
        Row: {
          account_id: string
          alert_data: Json | null
          alert_type: string
          created_at: string
          email_sent: boolean
          id: string
          user_id: string
        }
        Insert: {
          account_id: string
          alert_data?: Json | null
          alert_type: string
          created_at?: string
          email_sent?: boolean
          id?: string
          user_id: string
        }
        Update: {
          account_id?: string
          alert_data?: Json | null
          alert_type?: string
          created_at?: string
          email_sent?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_alert_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watchlist_alert_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "watchlist_alert_logs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
        ]
      }
      watchlist_alert_settings: {
        Row: {
          account_id: string
          alert_on_engagement_spike: boolean
          alert_on_follower_change: boolean
          alert_on_new_posts: boolean
          created_at: string
          email_enabled: boolean
          follower_change_threshold: number
          id: string
          is_active: boolean
          last_alerted_at: string | null
          notify_email: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          alert_on_engagement_spike?: boolean
          alert_on_follower_change?: boolean
          alert_on_new_posts?: boolean
          created_at?: string
          email_enabled?: boolean
          follower_change_threshold?: number
          id?: string
          is_active?: boolean
          last_alerted_at?: string | null
          notify_email?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          alert_on_engagement_spike?: boolean
          alert_on_follower_change?: boolean
          alert_on_new_posts?: boolean
          created_at?: string
          email_enabled?: boolean
          follower_change_threshold?: number
          id?: string
          is_active?: boolean
          last_alerted_at?: string | null
          notify_email?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_alert_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watchlist_alert_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_account_summaries"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "watchlist_alert_settings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_latest_instagram_status"
            referencedColumns: ["account_id"]
          },
        ]
      }
      whitelabel_configs: {
        Row: {
          allowed_routes: Json | null
          app_name: string
          auto_deploy: boolean | null
          created_at: string
          created_by_admin_id: string
          deployment_notes: string | null
          deployment_status: string | null
          deployment_url: string | null
          domain: string | null
          features: Json | null
          id: string
          is_active: boolean
          logo_url: string | null
          origin: string | null
          price_per_account: number | null
          primary_color: string | null
          secondary_color: string | null
          subdomain_prefix: string | null
          updated_at: string
        }
        Insert: {
          allowed_routes?: Json | null
          app_name: string
          auto_deploy?: boolean | null
          created_at?: string
          created_by_admin_id: string
          deployment_notes?: string | null
          deployment_status?: string | null
          deployment_url?: string | null
          domain?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          origin?: string | null
          price_per_account?: number | null
          primary_color?: string | null
          secondary_color?: string | null
          subdomain_prefix?: string | null
          updated_at?: string
        }
        Update: {
          allowed_routes?: Json | null
          app_name?: string
          auto_deploy?: boolean | null
          created_at?: string
          created_by_admin_id?: string
          deployment_notes?: string | null
          deployment_status?: string | null
          deployment_url?: string | null
          domain?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean
          logo_url?: string | null
          origin?: string | null
          price_per_account?: number | null
          primary_color?: string | null
          secondary_color?: string | null
          subdomain_prefix?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      youtube_account_data: {
        Row: {
          audience_insights: Json | null
          avg_comments: number | null
          avg_likes: number | null
          avg_views: number | null
          best_hashtags: Json | null
          best_posting_times: Json | null
          biography: string | null
          created_at: string | null
          day_performance: Json | null
          engagement_rate: number | null
          full_name: string | null
          growth_analysis: Json | null
          hourly_performance: Json | null
          id: number
          long_videos: number | null
          origin: string | null
          platform_user_id: string
          posts_by_month: Json | null
          profile_picture_url: string | null
          raw_posts_json: Json | null
          short_videos: number | null
          subscriber_count: number | null
          top_posts: Json | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_views: number | null
          updated_at: string | null
          username: string | null
        }
        Insert: {
          audience_insights?: Json | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          best_hashtags?: Json | null
          best_posting_times?: Json | null
          biography?: string | null
          created_at?: string | null
          day_performance?: Json | null
          engagement_rate?: number | null
          full_name?: string | null
          growth_analysis?: Json | null
          hourly_performance?: Json | null
          id?: never
          long_videos?: number | null
          origin?: string | null
          platform_user_id: string
          posts_by_month?: Json | null
          profile_picture_url?: string | null
          raw_posts_json?: Json | null
          short_videos?: number | null
          subscriber_count?: number | null
          top_posts?: Json | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_views?: number | null
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          audience_insights?: Json | null
          avg_comments?: number | null
          avg_likes?: number | null
          avg_views?: number | null
          best_hashtags?: Json | null
          best_posting_times?: Json | null
          biography?: string | null
          created_at?: string | null
          day_performance?: Json | null
          engagement_rate?: number | null
          full_name?: string | null
          growth_analysis?: Json | null
          hourly_performance?: Json | null
          id?: never
          long_videos?: number | null
          origin?: string | null
          platform_user_id?: string
          posts_by_month?: Json | null
          profile_picture_url?: string | null
          raw_posts_json?: Json | null
          short_videos?: number | null
          subscriber_count?: number | null
          top_posts?: Json | null
          total_comments?: number | null
          total_likes?: number | null
          total_posts?: number | null
          total_views?: number | null
          updated_at?: string | null
          username?: string | null
        }
        Relationships: []
      }
      youtube_discovery_runs: {
        Row: {
          api_usage: Json
          channels_data: Json
          created_at: string
          id: string
          niche: string
          results_count: number
          search_filters: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          api_usage?: Json
          channels_data?: Json
          created_at?: string
          id?: string
          niche: string
          results_count?: number
          search_filters?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          api_usage?: Json
          channels_data?: Json
          created_at?: string
          id?: string
          niche?: string
          results_count?: number
          search_filters?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      youtube_posts: {
        Row: {
          account_data_id: number | null
          comments: number | null
          created_at: string | null
          day: number | null
          description: string | null
          duration_seconds: number | null
          engagement: number | null
          hour: number | null
          id: string
          is_short: boolean | null
          likes: number | null
          month: number | null
          platform_user_id: string
          published_at: string | null
          title: string | null
          url: string | null
          video_id: string
          views: number | null
          weekday: string | null
          year: number | null
        }
        Insert: {
          account_data_id?: number | null
          comments?: number | null
          created_at?: string | null
          day?: number | null
          description?: string | null
          duration_seconds?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          is_short?: boolean | null
          likes?: number | null
          month?: number | null
          platform_user_id: string
          published_at?: string | null
          title?: string | null
          url?: string | null
          video_id: string
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Update: {
          account_data_id?: number | null
          comments?: number | null
          created_at?: string | null
          day?: number | null
          description?: string | null
          duration_seconds?: number | null
          engagement?: number | null
          hour?: number | null
          id?: string
          is_short?: boolean | null
          likes?: number | null
          month?: number | null
          platform_user_id?: string
          published_at?: string | null
          title?: string | null
          url?: string | null
          video_id?: string
          views?: number | null
          weekday?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "youtube_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "v_youtube_accounts_summary"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "youtube_posts_account_data_id_fkey"
            columns: ["account_data_id"]
            isOneToOne: false
            referencedRelation: "youtube_account_data"
            referencedColumns: ["id"]
          },
        ]
      }
      zernio_user_profiles: {
        Row: {
          client_tag_id: string
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          zernio_profile_id: string
        }
        Insert: {
          client_tag_id: string
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          zernio_profile_id: string
        }
        Update: {
          client_tag_id?: string
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          zernio_profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zernio_user_profiles_client_tag_id_fkey"
            columns: ["client_tag_id"]
            isOneToOne: true
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      zernio_comment_automation: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          client_tag_id: string
          zernio_profile_id: string
          account_id: string
          enabled: boolean
          reply_template: string
          keywords: string
          match_all: boolean
          skip_thread_replies: boolean
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          client_tag_id: string
          zernio_profile_id: string
          account_id: string
          enabled?: boolean
          reply_template?: string
          keywords?: string
          match_all?: boolean
          skip_thread_replies?: boolean
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          client_tag_id?: string
          zernio_profile_id?: string
          account_id?: string
          enabled?: boolean
          reply_template?: string
          keywords?: string
          match_all?: boolean
          skip_thread_replies?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "zernio_comment_automation_client_tag_id_fkey"
            columns: ["client_tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      zernio_comment_flow_rules: {
        Row: {
          id: string
          created_at: string
          flow_id: string
          sort_order: number
          catch_all: boolean
          keywords: string
          keyword_match: string
          response_style: string
          response_templates: string
          stop_after_match: boolean
        }
        Insert: {
          id?: string
          created_at?: string
          flow_id: string
          sort_order?: number
          catch_all?: boolean
          keywords?: string
          keyword_match?: string
          response_style?: string
          response_templates?: string
          stop_after_match?: boolean
        }
        Update: {
          id?: string
          created_at?: string
          flow_id?: string
          sort_order?: number
          catch_all?: boolean
          keywords?: string
          keyword_match?: string
          response_style?: string
          response_templates?: string
          stop_after_match?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "zernio_comment_flow_rules_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "zernio_comment_flows"
            referencedColumns: ["id"]
          },
        ]
      }
      zernio_comment_flows: {
        Row: {
          id: string
          created_at: string
          updated_at: string
          client_tag_id: string
          zernio_profile_id: string
          account_id: string
          name: string
          description: string
          target_post_id: string | null
          priority: number
          enabled: boolean
          require_follower: boolean
          non_follower_reply: string
        }
        Insert: {
          id?: string
          created_at?: string
          updated_at?: string
          client_tag_id: string
          zernio_profile_id: string
          account_id: string
          name?: string
          description?: string
          target_post_id?: string | null
          priority?: number
          enabled?: boolean
          require_follower?: boolean
          non_follower_reply?: string
        }
        Update: {
          id?: string
          created_at?: string
          updated_at?: string
          client_tag_id?: string
          zernio_profile_id?: string
          account_id?: string
          name?: string
          description?: string
          target_post_id?: string | null
          priority?: number
          enabled?: boolean
          require_follower?: boolean
          non_follower_reply?: string
        }
        Relationships: [
          {
            foreignKeyName: "zernio_comment_flows_client_tag_id_fkey"
            columns: ["client_tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      referral_stats: {
        Row: {
          cost_per_account: number | null
          created_at: string | null
          description: string | null
          id: string | null
          is_active: boolean | null
          owner_email: string | null
          owner_name: string | null
          referral_code: string | null
          total_accounts: number | null
          total_revenue: number | null
          total_signups: number | null
          user_id: string | null
        }
        Relationships: []
      }
      v_account_summaries: {
        Row: {
          account_created_at: string | null
          account_id: string | null
          biography: string | null
          client_id: string | null
          display_name: string | null
          engagement_rate: number | null
          follower_count: number | null
          platform: string | null
          platform_user_id: string | null
          profile_picture_url: string | null
          status: string | null
          status_text: string | null
          total_posts: number | null
          total_views: number | null
          username: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_profile"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_instagram_accounts_summary: {
        Row: {
          avg_comments: number | null
          avg_likes: number | null
          avg_views: number | null
          biography: string | null
          business_category: string | null
          created_at: string | null
          engagement_rate: number | null
          followers_count: number | null
          full_name: string | null
          id: string | null
          is_private: boolean | null
          is_verified: boolean | null
          origin: string | null
          platform_user_id: string | null
          profile_picture_url: string | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_views: number | null
          updated_at: string | null
          username: string | null
        }
        Relationships: []
      }
      v_latest_instagram_status: {
        Row: {
          account_created_at: string | null
          account_id: string | null
          account_status: string | null
          BANNED: boolean | null
          client_email: string | null
          client_id: string | null
          data_id: string | null
          inactive: boolean | null
          latest_data_created_at: string | null
          platform_user_id: string | null
          username: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_profile"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_tiktok_accounts_summary: {
        Row: {
          avatar_larger: string | null
          created_at: string | null
          engagement_rate: number | null
          follower_count: number | null
          id: string | null
          nickname: string | null
          platform_user_id: string | null
          profile_picture_url: string | null
          signature: string | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_views: number | null
          updated_at: string | null
          username: string | null
        }
        Relationships: []
      }
      v_youtube_accounts_summary: {
        Row: {
          avg_comments: number | null
          avg_likes: number | null
          avg_views: number | null
          biography: string | null
          created_at: string | null
          engagement_rate: number | null
          full_name: string | null
          id: number | null
          long_videos: number | null
          origin: string | null
          platform_user_id: string | null
          profile_picture_url: string | null
          short_videos: number | null
          subscriber_count: number | null
          total_comments: number | null
          total_likes: number | null
          total_posts: number | null
          total_views: number | null
          updated_at: string | null
          username: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      backfill_platform_user_ids: { Args: never; Returns: undefined }
      check_account_duplicate: {
        Args: {
          check_platform: string
          check_platform_user_id?: string
          check_username: string
        }
        Returns: Json
      }
      delete_account_data: {
        Args: { target_platform_user_id: string }
        Returns: undefined
      }
      detect_account_abuse: {
        Args: { check_user_id: string }
        Returns: boolean
      }
      get_admin_clients_count: {
        Args: { filter_origin?: string; filter_tag_ids?: string[] }
        Returns: number
      }
      get_admin_dashboard_data: {
        Args: {
          filter_origin?: string
          filter_tag_ids?: string[]
          page_limit?: number
          page_offset?: number
        }
        Returns: {
          assigned_tags: Json
          client_id: string
          created_at: string
          email: string
          full_name: string
          instagram_accounts: Json
          is_admin: boolean
          latest_subscription: Json
          max_accounts: number
          origin: string
          subscription_accounts: number
          subscription_end: string
          subscription_status: string
          tiktok_accounts: Json
          total_accounts: number
          total_engagement_rate: number
          total_followers: number
          youtube_accounts: Json
        }[]
      }
      get_razorpay_account_slots: { Args: { user_id: string }; Returns: number }
      get_remaining_account_slots: {
        Args: { user_id: string }
        Returns: number
      }
      has_active_razorpay_subscription: {
        Args: { user_id: string }
        Returns: boolean
      }
      has_active_subscription: { Args: { user_id: string }; Returns: boolean }
      is_admin: { Args: { user_id: string }; Returns: boolean }
      is_service_role: { Args: never; Returns: boolean }
      mark_failed_social_accounts: { Args: never; Returns: number }
      migrate_instagram_posts_from_json: {
        Args: {
          account_platform_user_id: string
          account_record_id: string
          posts_json: Json
        }
        Returns: undefined
      }
      migrate_raw_posts_to_tables: { Args: never; Returns: undefined }
      migrate_tiktok_posts_from_json: {
        Args: {
          account_platform_user_id: string
          account_record_id: string
          posts_json: Json
        }
        Returns: undefined
      }
      migrate_youtube_posts_from_json: {
        Args: {
          account_platform_user_id: string
          account_record_id: number
          posts_json: Json
        }
        Returns: undefined
      }
      user_has_account: {
        Args: { check_platform: string; check_username: string }
        Returns: boolean
      }
      user_owns_platform_account: {
        Args: { p_platform_user_id: string; user_id: string }
        Returns: boolean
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
