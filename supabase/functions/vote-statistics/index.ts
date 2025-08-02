const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Use built-in Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase environment variables')
    }

    // Create client using fetch API instead of SDK
    const url = new URL(req.url)
    const sessionCode = url.searchParams.get('session_code')

    if (!sessionCode) {
      return new Response(
        JSON.stringify({ error: 'session_code parameter is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Use direct REST API calls instead of SDK
    const apiUrl = `${supabaseUrl}/rest/v1/vote_statistics?session_code=eq.${sessionCode}&order=position,vote_count.desc`
    
    const response = await fetch(apiUrl, {
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'count=exact'
      }
    })

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`)
    }

    const stats = await response.json()
    const contentRange = response.headers.get('content-range')
    const totalCount = contentRange ? parseInt(contentRange.split('/')[1]) : stats.length

    console.log(`🔍 [FUNCTION] Vote statistics for ${sessionCode}:`)
    console.log(`  • API response count: ${stats?.length || 0}`)
    console.log(`  • Content-Range total: ${totalCount}`)
    console.log(`  • Count match: ${stats?.length === totalCount ? '✅ PERFECT' : '❌ MISMATCH'}`)

    // Group statistics by position
    const groupedStats: Record<string, any[]> = {}
    stats?.forEach((stat: any) => {
      if (!groupedStats[stat.position]) {
        groupedStats[stat.position] = []
      }
      groupedStats[stat.position].push(stat)
      
      // Log high vote counts
      if (stat.vote_count > 100) {
        console.log(`🚨 [FUNCTION] HIGH VOTE COUNT: ${stat.candidate_name} = ${stat.vote_count} votes`)
      }
    })

    return new Response(
      JSON.stringify({
        session_code: sessionCode,
        statistics: groupedStats,
        total_votes: stats?.reduce((sum: number, stat: any) => sum + stat.vote_count, 0) || 0,
        last_updated: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

interface VoteStatistic {
  session_code: string
  position: string
  candidate_id: string
  candidate_name: string
  course: string
  image_url: string | null
  thumbnail_url: string | null
  vote_count: number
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

    if (!sessionCode) {
      return new Response(
        JSON.stringify({ error: 'session_code parameter is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Get vote statistics for the session
    const { data: stats, error, count: statsCount } = await supabaseClient
      .from('vote_statistics') 
      .select('*', { count: 'exact' })
      .eq('session_code', sessionCode)
      .order('position')
      .order('vote_count', { ascending: false })
      .range(0, 49999)

    if (error) {
      console.error('Error fetching vote statistics:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch vote statistics' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    console.log(`🔍 [FUNCTION] Vote statistics for ${sessionCode}:`)
    console.log(`  • Database count: ${statsCount}`)
    console.log(`  • Fetched count: ${stats?.length || 0}`)
    console.log(`  • Count match: ${statsCount === (stats?.length || 0) ? '✅ PERFECT' : '❌ MISMATCH'}`)

    // Group statistics by position
    const groupedStats: Record<string, VoteStatistic[]> = {}
    stats?.forEach((stat: VoteStatistic) => {
      if (!groupedStats[stat.position]) {
        groupedStats[stat.position] = []
      }
      groupedStats[stat.position].push(stat)
      
      // Log high vote counts
      if (stat.vote_count > 100) {
        console.log(`🚨 [FUNCTION] HIGH VOTE COUNT: ${stat.candidate_name} = ${stat.vote_count} votes`)
      }
    })

    return new Response(
      JSON.stringify({
        session_code: sessionCode,
        statistics: groupedStats,
        total_votes: stats?.reduce((sum: number, stat: VoteStatistic) => sum + stat.vote_count, 0) || 0,
        last_updated: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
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