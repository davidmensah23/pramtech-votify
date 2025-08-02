import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
}

const VALID_POSITIONS = [
  "Girls' Prefect",
  "Boys' Prefect", 
  "Boys' Compound Overseer",
  "Girls' Compound Overseer",
  "Boys' Entertainment Prefect",
  "Girls' Entertainment Prefect",
  "Boys' Dormitory Prefect",
  "Girls' Dormitory Prefect",
  "Boys' Dining Prefect",
  "Girls' Dining Prefect",
  "Boys' Sports Prefect",
  "Girls' Sports Prefect",
  "Boys' Prep Prefect",
  "Girls' Prep Prefect",
  "President",
  "Vice President",
  "Secretary",
  "Treasurer",
  "Auditor",
  "Public Relations Officer",
  "Student Representative"
]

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
    const candidateId = url.searchParams.get('candidate_id')

    switch (req.method) {
      case 'GET':
        // Get candidates for a session
        if (!sessionCode) {
          return new Response(
            JSON.stringify({ error: 'session_code parameter is required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        const { data: candidates, error: fetchError } = await supabaseClient
          .from('candidates')
          .select('*', { count: 'exact' })
          .eq('session_code', sessionCode)
          .order('position')
          .order('name')
          .range(0, 49999)

        if (fetchError) {
          console.error('Error fetching candidates:', fetchError)
          return new Response(
            JSON.stringify({ error: 'Failed to fetch candidates' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        console.log(`📊 [CANDIDATE-MGMT] Candidates for ${sessionCode}: ${candidates?.length || 0}`)

        return new Response(
          JSON.stringify({ candidates }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      case 'POST':
        // Create new candidate
        const createData = await req.json()
        const { name, position, course, session_code, image_url, thumbnail_url } = createData

        if (!name || !position || !course || !session_code) {
          return new Response(
            JSON.stringify({ error: 'name, position, course, and session_code are required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        if (!VALID_POSITIONS.includes(position)) {
          return new Response(
            JSON.stringify({ error: 'Invalid position' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        // Verify session exists
        const { data: session, error: sessionError } = await supabaseClient
          .from('voting_sessions')
          .select('id')
          .eq('session_code', session_code)
          .single()

        if (sessionError || !session) {
          return new Response(
            JSON.stringify({ error: 'Session not found' }),
            {
              status: 404,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        const { data: newCandidate, error: createError } = await supabaseClient
          .from('candidates')
          .insert([{
            name: name.trim(),
            position,
            course: course.trim(),
            session_code,
            image_url: image_url || null,
            thumbnail_url: thumbnail_url || null
          }])
          .select()
          .single()

        if (createError) {
          return new Response(
            JSON.stringify({ error: 'Failed to create candidate' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ candidate: newCandidate }),
          {
            status: 201,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      case 'PUT':
        // Update candidate
        if (!candidateId) {
          return new Response(
            JSON.stringify({ error: 'candidate_id parameter is required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        const updateData = await req.json()
        const updateFields: any = {}

        if (updateData.name !== undefined) updateFields.name = updateData.name.trim()
        if (updateData.position !== undefined) {
          if (!VALID_POSITIONS.includes(updateData.position)) {
            return new Response(
              JSON.stringify({ error: 'Invalid position' }),
              {
                status: 400,
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              }
            )
          }
          updateFields.position = updateData.position
        }
        if (updateData.course !== undefined) updateFields.course = updateData.course.trim()
        if (updateData.image_url !== undefined) updateFields.image_url = updateData.image_url || null
        if (updateData.thumbnail_url !== undefined) updateFields.thumbnail_url = updateData.thumbnail_url || null

        const { data: updatedCandidate, error: updateError } = await supabaseClient
          .from('candidates')
          .update(updateFields)
          .eq('id', candidateId)
          .select()
          .single()

        if (updateError) {
          return new Response(
            JSON.stringify({ error: 'Failed to update candidate' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ candidate: updatedCandidate }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        )

      case 'DELETE':
        // Delete candidate
        if (!candidateId) {
          return new Response(
            JSON.stringify({ error: 'candidate_id parameter is required' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        // Delete candidate (trigger will handle image cleanup)
        const { error: deleteError } = await supabaseClient
          .from('candidates')
          .delete()
          .eq('id', candidateId)

        if (deleteError) {
          return new Response(
            JSON.stringify({ error: 'Failed to delete candidate' }),
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }

        return new Response(
          JSON.stringify({ message: 'Candidate deleted successfully' }),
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