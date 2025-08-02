import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Check if environment variables are available
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase environment variables are not configured')
}

// Create client with fallback for missing env vars
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    },
    realtime: {
      params: {
        eventsPerSecond: 10
      }
    },
    db: {
      schema: 'public'
    },
    global: {
      headers: {
        'x-application-name': 'pramtech-votify',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    }
  }
)

// Helper function to check if Supabase is properly configured
export const isSupabaseConfigured = () => {
  return !!(supabaseUrl && supabaseAnonKey && 
    supabaseUrl !== 'https://placeholder.supabase.co' && 
    supabaseAnonKey !== 'placeholder-key')
}

export type Database = {
  public: {
    Tables: {
      voting_sessions: {
        Row: {
          id: string
          session_code: string
          session_name: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          session_code: string
          session_name: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          session_code?: string
          session_name?: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      candidates: {
        Row: {
          id: string
          name: string
          position: string
          course: string
          image_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          position: string
          course: string
          image_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          position?: string
          course?: string
          image_url?: string | null
          created_at?: string
        }
      }
      candidate_sessions: {
        Row: {
          id: string
          candidate_id: string
          session_code: string
          created_at: string
        }
        Insert: {
          id?: string
          candidate_id: string
          session_code: string
          created_at?: string
        }
        Update: {
          id?: string
          candidate_id?: string
          session_code?: string
          created_at?: string
        }
      }
      votes: {
        Row: {
          id: string
          session_code: string
          candidate_id: string
          position: string
          created_at: string
        }
        Insert: {
          id?: string
          session_code: string
          candidate_id: string
          position: string
          created_at?: string
        }
        Update: {
          id?: string
          session_code?: string
          candidate_id?: string
          position?: string
          created_at?: string
        }
      }
    }
  }
}