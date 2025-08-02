import React, { useState, useEffect } from 'react'
import { Trophy, Medal, Award, Target, Users, Vote, Crown, TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { getOptimizedImageUrl } from '../utils/imageUpload'

interface VoteStatsCardProps {
  sessionCode: string
  sessionName: string
  voteCounts: Record<string, Record<string, number>>
  isActive: boolean
}

interface CandidateWithVotes {
  id: string
  name: string
  position: string
  course: string
  image_url: string | null
  thumbnail_url: string | null
  vote_count: number
}

export function VoteStatsCard({ sessionCode, sessionName, voteCounts, isActive }: VoteStatsCardProps) {
  const [candidates, setCandidates] = useState<CandidateWithVotes[]>([])
  const [loading, setLoading] = useState(true)
  const [totalVotes, setTotalVotes] = useState(0)
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date())

  useEffect(() => {
    fetchCandidatesWithVotes()
    
    // Set up real-time subscription for vote updates (always active)
    const subscription = supabase
      .channel(`vote_stats_${sessionCode}_${Date.now()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'votes',
        filter: `session_code=eq.${sessionCode}`
      }, (payload) => {
        console.log('New vote received:', payload)
        fetchCandidatesWithVotes()
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'votes',
        filter: `session_code=eq.${sessionCode}`
      }, (payload) => {
        console.log('Vote deleted:', payload)
        fetchCandidatesWithVotes()
      })
      .subscribe()

    // Also refresh every 5 seconds to ensure we have latest data
    const interval = setInterval(() => {
      fetchCandidatesWithVotes()
    }, 5000)

    return () => {
      subscription.unsubscribe()
      clearInterval(interval)
    }
  }, [sessionCode])

  const fetchCandidatesWithVotes = async () => {
    try {
      console.log(`🔄 [STATS] ${new Date().toLocaleTimeString()} - Session: ${sessionCode}`)
      
      // Add error boundary for fetch operations
      if (!supabase) {
        console.error('❌ [STATS] Supabase client not initialized')
        setLoading(false)
        return
      }
      
      // Get candidates for this session with count
      const { data: candidatesData, error: candidatesError, count: candidateCount } = await supabase
        .from('candidates')
        .select('id, name, position, course, image_url, thumbnail_url', { count: 'exact' })
        .eq('session_code', sessionCode)
        .order('position')
        .range(0, 49999)

      if (candidatesError) {
        console.error('Error fetching candidates:', candidatesError)
        console.error('❌ [STATS] Candidates fetch failed:', candidatesError.message)
        setLoading(false)
        return
      }

      if (!candidatesData || candidatesData.length === 0) {
        console.log(`[STATS] No candidates found for session: ${sessionCode}`)
        setCandidates([])
        setTotalVotes(0)
        setLoading(false)
        return
      }

      console.log(`📊 [STATS] CANDIDATES: DB count=${candidateCount}, fetched=${candidatesData?.length || 0}`)

      // Get ALL votes with exact count and full range
      const { data: allVotes, error: votesError, count: dbVoteCount } = await supabase
        .from('votes')
        .select('candidate_id, id, created_at', { count: 'exact' })
        .eq('session_code', sessionCode)
        .order('created_at', { ascending: false })
        .range(0, 49999)

      if (votesError) {
        console.error('Error fetching votes:', votesError)
        console.error('❌ [STATS] Votes fetch failed:', votesError.message)
        setLoading(false)
        return
      }

      // Verify we got all the data
      const arrayLength = allVotes?.length || 0
      console.log(`🗳️ [STATS] VOTES for ${sessionCode}:`)
      console.log(`  • Database count: ${dbVoteCount}`)
      console.log(`  • Fetched count: ${arrayLength}`)
      console.log(`  • Count match: ${arrayLength === dbVoteCount ? '✅ PERFECT' : '❌ MISMATCH!'}`)
      
      // Manual vote counting
      const voteCountMap: Record<string, number> = {}
      if (allVotes) {
        for (const vote of allVotes) {
          if (voteCountMap[vote.candidate_id]) {
            voteCountMap[vote.candidate_id]++
          } else {
            voteCountMap[vote.candidate_id] = 1
          }
        }
      }
      
      // Verify manual count
      const totalCounted = Object.values(voteCountMap).reduce((sum, count) => sum + count, 0)
      console.log(`🔍 [STATS] VERIFICATION for ${sessionCode}:`)
      console.log(`  • DB count: ${dbVoteCount}`)
      console.log(`  • Fetched: ${arrayLength}`)
      console.log(`  • Counted: ${totalCounted}`)
      console.log(`  • All match: ${dbVoteCount === arrayLength && arrayLength === totalCounted ? '✅ PERFECT' : '❌ ERROR!'}`)
      
      console.log(`👥 [STATS] CANDIDATE VOTE COUNTS for ${sessionCode}:`)
      Object.entries(voteCountMap).forEach(([candidateId, count]) => {
        const candidate = candidatesData.find(c => c.id === candidateId)
        if (count > 0) {
          console.log(`  • ${candidate?.name || 'Unknown'}: ${count} votes`)
        }
      })
      
      // Combine candidates with their vote counts
      const candidatesWithVotes: CandidateWithVotes[] = candidatesData.map(candidate => {
        const votes = voteCountMap[candidate.id] || 0
        if (votes > 100) {
          console.log(`🚨 [STATS] HIGH VOTE COUNT: ${candidate.name} = ${votes} votes`)
        }
        return {
          id: candidate.id,
          name: candidate.name,
          position: candidate.position,
          course: candidate.course,
          image_url: candidate.image_url,
          thumbnail_url: candidate.thumbnail_url,
          vote_count: votes
        }
      })

      setCandidates(candidatesWithVotes)
      setTotalVotes(arrayLength)
      setLastUpdate(new Date())
      setLoading(false)
      
      console.log(`✅ [STATS] UI UPDATE for ${sessionCode}:`)
      console.log(`  • Total votes: ${arrayLength}`)
      const highVoteCandidates = candidatesWithVotes.filter(c => c.vote_count > 100)
      if (highVoteCandidates.length > 0) {
        console.log(`  🚨 HIGH VOTE CANDIDATES:`, highVoteCandidates.map(c => `${c.name}: ${c.vote_count}`))
      }
      
    } catch (error) {
      console.error('❌ [STATS] Vote fetch error:', error)
      setLoading(false)
    }
  }

  const getPositionIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="h-4 w-4" />
      case 2:
        return <Medal className="h-4 w-4" />
      case 3:
        return <Award className="h-4 w-4" />
      default:
        return <Target className="h-4 w-4" />
    }
  }

  const getPositionColor = (rank: number) => {
    switch (rank) {
      case 1:
        return 'text-yellow-600 bg-yellow-100'
      case 2:
        return 'text-gray-600 bg-gray-100'
      case 3:
        return 'text-orange-600 bg-orange-100'
      default:
        return 'text-blue-600 bg-blue-100'
    }
  }

  const getRankSuffix = (rank: number) => {
    if (rank >= 11 && rank <= 13) return 'th'
    switch (rank % 10) {
      case 1: return 'st'
      case 2: return 'nd'
      case 3: return 'rd'
      default: return 'th'
    }
  }

  // Group candidates by position and sort by vote count
  const candidatesByPosition = candidates.reduce((acc, candidate) => {
    if (!acc[candidate.position]) {
      acc[candidate.position] = []
    }
    acc[candidate.position].push(candidate)
    return acc
  }, {} as Record<string, CandidateWithVotes[]>)

  // Sort candidates within each position by vote count (highest first)
  Object.keys(candidatesByPosition).forEach(position => {
    candidatesByPosition[position].sort((a, b) => b.vote_count - a.vote_count)
  })

  // Define the official position order for consistent display
  const officialPositions = [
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

  // Get positions in official order, only including those with candidates
  const orderedPositions = officialPositions.filter(position => 
    candidatesByPosition[position] && candidatesByPosition[position].length > 0
  )

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Vote className="h-6 w-6" />
            <div>
              <h3 className="text-xl font-bold">{sessionName}</h3>
              <p className="text-blue-100">Live Vote Statistics</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{totalVotes}</div>
            <div className="text-sm text-blue-100">Total Votes</div>
            <div className="text-xs text-blue-200">
              Updated: {lastUpdate.toLocaleTimeString()}
            </div>
            {isActive && (
              <div className="flex items-center space-x-1 text-xs mt-1">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>Recording</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {Object.keys(candidatesByPosition).length === 0 ? (
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No candidates available</p>
          </div>
        ) : (
          <div className="space-y-8">
            {orderedPositions.map((position) => {
              const positionCandidates = candidatesByPosition[position]
              
              return (
                <div key={position} className="space-y-4">
                  {/* Position Header */}
                  <div className="mb-6">
                    <h4 className="text-xl font-bold text-gray-900 mb-4">{position}</h4>
                  </div>

                  {/* Candidates Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    {positionCandidates.map((candidate, index) => {
                      const rank = index + 1
                      const isLeading = rank === 1 && candidate.vote_count > 0
                      const imageUrl = getOptimizedImageUrl(candidate, true) || getOptimizedImageUrl(candidate, false)
                      const maxVotesInPosition = positionCandidates[0]?.vote_count || 0
                      const votePercentage = maxVotesInPosition > 0 ? (candidate.vote_count / maxVotesInPosition) * 100 : 0

                      return (
                        <div
                          key={candidate.id}
                          className={`relative rounded-xl border-2 p-6 transition-all duration-300 ${
                            isLeading
                              ? 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-300 shadow-lg'
                              : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          {/* Leading Badge */}
                          {isLeading && (
                            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-2 py-1 rounded-full text-xs font-bold flex items-center space-x-1 animate-pulse">
                              <span>👑</span>
                              <span>Leading</span>
                            </div>
                          )}

                          {/* Position Badge */}
                          <div className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium mb-3 ${getPositionColor(rank)}`}>
                            {getPositionIcon(rank)}
                            <span>{rank}{getRankSuffix(rank)} Place</span>
                          </div>

                          {/* Candidate Info */}
                          <div className="flex items-center space-x-3 mb-6">
                            {imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={candidate.name}
                                className={`h-16 w-16 rounded-lg object-cover ${
                                  isLeading ? 'border-2 border-yellow-400' : 'border border-gray-300'
                                }`}
                              />
                            ) : (
                              <div className={`h-16 w-16 rounded-lg flex items-center justify-center ${
                                isLeading ? 'bg-yellow-200 border-2 border-yellow-400' : 'bg-gray-300'
                              }`}>
                                <Users className="h-8 w-8 text-gray-600" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <h5 className="font-bold text-gray-900 text-lg">{candidate.name}</h5>
                              <p className="text-sm text-gray-600">{candidate.course}</p>
                            </div>
                          </div>

                          {/* Vote Count */}
                          <div className="text-center">
                            <div className={`text-5xl font-bold mb-2 break-all ${isLeading ? 'text-yellow-700' : 'text-gray-900'}`}>
                              {candidate.vote_count?.toLocaleString() || '0'}
                            </div>
                            <div className="text-sm text-gray-600 mb-4 min-h-[20px]">
                              {!candidate.vote_count || candidate.vote_count === 0 ? 'Awaiting votes' : 
                               candidate.vote_count === 1 ? '1 vote' : `${candidate.vote_count.toLocaleString()} votes`}
                            </div>

                            {/* Progress Bar */}
                            <div className="w-full bg-gray-200 rounded-full h-3 mb-3">
                              <div
                                className={`h-3 rounded-full transition-all duration-500 ${
                                  isLeading ? 'bg-gradient-to-r from-yellow-500 to-orange-500' : 'bg-blue-500'
                                }`}
                                style={{ width: `${votePercentage}%` }}
                              ></div>
                            </div>
                            
                            {/* Live Indicator */}
                            {isActive && (
                              <div className="flex items-center justify-center space-x-1 text-xs text-green-600">
                                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                                <span>Live</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}