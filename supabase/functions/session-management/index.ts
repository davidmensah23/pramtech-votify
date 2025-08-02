import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const url = new URL(req.url)
    const sessionCode = url.searchParams.get('session_code')

    switch (req.method) {
      case 'GET':
        // Get session information
        if (!sessionCode) {
          // Get all sessions
          const { data: sessions, error } = await supabaseClient
            .from('voting_sessions')
            .select('*')
            .order('created_at', { ascending: false })

          if (error) {
            return new Response(
              JSON.stringify({ error: 'Failed to fetch sessions' }),
              {
                status: 500,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              }
            )
          }

          return new Response(
            JSON.stringify({ sessions }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        } else {
          // Get specific session
          const { data: session, error } = await supabaseClient
            .from('voting_sessions')
            .select('*')
            .eq('session_code', sessionCode)
            .single()

          if (error) {
            return new Response(
              JSON.stringify({ error: 'Session not found' }),
              {
                status: 404,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              }
            )
          }

          return new Response(
            JSON.stringify({ session }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

      case 'POST':
        // Create new session
        const createData = await req.json()
        const { session_code, session_name } = createData

        if (!session_code || !session_name) {
          return new Response(
            JSON.stringify({ error: 'session_code and session_name are required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        const { data: newSession, error: createError } = await supabaseClient
          .from('voting_sessions')
          .insert([{
            session_code: session_code.toUpperCase(),
            session_name,
            is_active: false
          }])
          .select()
          .single()

        if (createError) {
          return new Response(
            JSON.stringify({ error: 'Failed to create session' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ session: newSession }),
          {
            status: 201,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      case 'PUT':
        // Update session
        if (!sessionCode) {
          return new Response(
            JSON.stringify({ error: 'session_code parameter is required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        const updateData = await req.json()
        const { session_name, is_active } = updateData

        const updateFields: any = {}
        if (session_name !== undefined) updateFields.session_name = session_name
        if (is_active !== undefined) updateFields.is_active = is_active

        const { data: updatedSession, error: updateError } = await supabaseClient
          .from('voting_sessions')
          .update(updateFields)
          .eq('session_code', sessionCode)
          .select()
          .single()

        if (updateError) {
          return new Response(
            JSON.stringify({ error: 'Failed to update session' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ session: updatedSession }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      case 'DELETE':
        // Delete session and all related data
        if (!sessionCode) {
          return new Response(
            JSON.stringify({ error: 'session_code parameter is required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        // Delete session (cascades to candidates and votes)
        const { error: deleteError } = await supabaseClient
          .from('voting_sessions')
          .delete()
          .eq('session_code', sessionCode)

        if (deleteError) {
          return new Response(
            JSON.stringify({ error: 'Failed to delete session' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ message: 'Session deleted successfully' }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      default:
        return new Response(
          JSON.stringify({ error: 'Method not allowed' }),
          {
            status: 405,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )
    }
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})