import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { 
  Plus, 
  Play, 
  Pause, 
  Trash2, 
  Users, 
  Vote, 
  BarChart3, 
  Settings, 
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  CheckCircle,
  Clock,
  Eye
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { VotingSession, VoteCount } from '../types/database'
import { VoteStatsCard } from '../components/VoteStatsCard'
import { LiveStatsOverview } from '../components/LiveStatsOverview'

export function AdminDashboard() {
  const [sessions, setSessions] = useState<VotingSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newSessionCode, setNewSessionCode] = useState('')
  const [newSessionName, setNewSessionName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [generatingCode, setGeneratingCode] = useState(false)
  const [allVoteCounts, setAllVoteCounts] = useState<Record<string, VoteCount[]>>({})
  const [resettingSession, setResettingSession] = useState<string | null>(null)
  const [fetchError, setFetchError] = useState('')
  const [lastFetchTime, setLastFetchTime] = useState<Date>(new Date())

  useEffect(() => {
    fetchSessions()
    fetchAllVoteCounts()
    
    // Set up real-time subscription for session changes
    const sessionSubscription = supabase
      .channel('admin_sessions')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'voting_sessions'
      }, () => {
        fetchSessions()
      })
      .subscribe()

    // Set up real-time subscription for vote changes
    const voteSubscription = supabase
      .channel('admin_votes')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'votes'
      }, () => {
        fetchAllVoteCounts()
      })
      .subscribe()

    return () => {
      sessionSubscription.unsubscribe()
      voteSubscription.unsubscribe()
    }
  }, [])

  const fetchSessions = async () => {
    setFetchError('')
    try {
      console.log('🔄 Fetching all sessions from database...')
      
      const { data, error } = await supabase
        .from('voting_sessions')
        .select('*')
        .order('created_at', { ascending: false })
        .range(0, 99) // Support up to 100 sessions

      if (error) {
        console.error('Error fetching sessions:', error)
        setFetchError('Failed to load voting sessions: ' + error.message)
        // Don't stop loading, show partial data
      } else {
        console.log(`✅ Loaded ${data?.length || 0} sessions successfully`)
        setSessions(data || [])
      }
    } catch (error) {
      console.error('Error fetching sessions:', error)
      setFetchError('An unexpected error occurred while loading sessions')
    } finally {
      setLoading(false)
      setLastFetchTime(new Date())
    }
  }

  const fetchAllVoteCounts = async () => {
    setFetchError('')
    try {
      // Add error boundary
      if (!supabase) {
        console.error('❌ [ADMIN] Supabase client not initialized')
        setFetchError('Database connection not available')
        return
      }
      
      console.log('🔄 [ADMIN] Fetching ALL votes with count=exact and full range...')
      
      // Get ALL votes with exact count and full range
      const { data: allVotes, error: votesError, count: dbVoteCount } = await supabase
        .from('votes')
        .select('candidate_id, session_code, position, created_at', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(0, 49999) // Get up to 50,000 votes to ensure we get everything
      
      if (votesError) {
        console.error('Error fetching all votes:', votesError)
        setFetchError('Failed to load votes: ' + votesError.message)
        return
      }

      console.log(`🎯 [ADMIN] DATABASE VOTE COUNT: ${dbVoteCount}`)
      console.log(`🎯 VOTES FETCHED: ${allVotes?.length || 0}`)
      console.log(`🎯 COUNT MATCH: ${dbVoteCount === (allVotes?.length || 0) ? '✅ PERFECT' : '❌ MISMATCH'}`)
      
      // Get ALL candidates with full range
      const { data: allCandidates, error: candidatesError } = await supabase
        .from('candidates')
        .select('id, name, position, course, image_url, thumbnail_url, session_code', { count: 'exact' })
        .order('name')
        .range(0, 49999) // Get up to 50,000 candidates
      
      if (candidatesError) {
        console.error('Error fetching candidates:', candidatesError)
        setFetchError('Failed to load candidates: ' + candidatesError.message)
        return
      }

      console.log(`🎯 [ADMIN] CANDIDATES FETCHED: ${allCandidates?.length || 0}`)

      // Manual vote counting with EXACT database data
      const voteCountMap: Record<string, Record<string, number>> = {}
      
      if (allVotes) {
        allVotes.forEach(vote => {
          if (!voteCountMap[vote.session_code]) {
            voteCountMap[vote.session_code] = {}
          }
          if (!voteCountMap[vote.session_code][vote.candidate_id]) {
            voteCountMap[vote.session_code][vote.candidate_id] = 0
          }
          voteCountMap[vote.session_code][vote.candidate_id]++
        })
      }

      // Create the final grouped counts structure
      const groupedCounts: Record<string, VoteCount[]> = {}
      
      if (allCandidates) {
        allCandidates.forEach(candidate => {
          if (!groupedCounts[candidate.session_code]) {
            groupedCounts[candidate.session_code] = []
          }
          
          const voteCount = voteCountMap[candidate.session_code]?.[candidate.id] || 0
          
          // Special logging for Darko Godfred
          if (voteCount > 100) {
            console.log(`🚨 [ADMIN] HIGH VOTE COUNT: ${candidate.name} = ${voteCount} votes`)
          }
          
          groupedCounts[candidate.session_code].push({
            candidate_id: candidate.id,
            candidate_name: candidate.name,
            position: candidate.position,
            course: candidate.course,
            image_url: candidate.image_url,
            vote_count: voteCount
          })
        })
      }

      // Verify total count
      const totalCountedVotes = Object.values(voteCountMap)
        .flatMap(sessionVotes => Object.values(sessionVotes))
        .reduce((sum, count) => sum + count, 0)
      
      console.log(`🔍 [ADMIN] VERIFICATION:`)
      console.log(`  Database count: ${dbVoteCount}`)
      console.log(`  Fetched count: ${allVotes?.length || 0}`)
      console.log(`  Counted votes: ${totalCountedVotes}`)
      console.log(`  Data integrity: ${dbVoteCount === totalCountedVotes ? '✅ PERFECT' : '❌ MISMATCH'}`)

      console.log('✅ [ADMIN] Final grouped counts updated')
      setAllVoteCounts(groupedCounts)
      setLastFetchTime(new Date())

    } catch (error) {
      console.error('Error fetching vote counts:', error)
      setFetchError('Failed to load vote statistics')
    }
  }

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('voting_sessions')
        .insert([{
          session_code: newSessionCode.toUpperCase(),
          session_name: newSessionName,
          is_active: false
        }])
        .select()
        .single()

      if (error) {
        if (error.code === '23505') {
          setError('A session with this code already exists')
        } else {
          setError('Failed to create session')
        }
      } else {
        setSessions(prev => [data, ...prev])
        setShowCreateForm(false)
        setNewSessionCode('')
        setNewSessionName('')
      }
    } catch (error) {
      console.error('Error creating session:', error)
      setError('An unexpected error occurred')
    } finally {
      setSubmitting(false)
    }
  }

  const toggleSessionStatus = async (sessionCode: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('voting_sessions')
        .update({ is_active: !currentStatus })
        .eq('session_code', sessionCode)

      if (error) {
        setError('Failed to update session status')
      } else {
        setSessions(prev => prev.map(session => 
          session.session_code === sessionCode 
            ? { ...session, is_active: !currentStatus }
            : session
        ))
      }
    } catch (error) {
      console.error('Error updating session:', error)
      setError('An unexpected error occurred')
    }
  }

  const deleteSession = async (sessionCode: string) => {
    if (!confirm(`Are you sure you want to delete session "${sessionCode}"? This will permanently delete all candidates and votes for this session.`)) {
      return
    }

    try {
      const { error } = await supabase
        .from('voting_sessions')
        .delete()
        .eq('session_code', sessionCode)

      if (error) {
        setError('Failed to delete session')
      } else {
        setSessions(prev => prev.filter(session => session.session_code !== sessionCode))
        setAllVoteCounts(prev => {
          const updated = { ...prev }
          delete updated[sessionCode]
          return updated
        })
      }
    } catch (error) {
      console.error('Error deleting session:', error)
      setError('An unexpected error occurred')
    }
  }

  const generateSessionCode = async () => {
    setGeneratingCode(true)
    
    // Generate a random 6-character code
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let result = ''
    
    // Keep generating until we find a unique code
    let isUnique = false
    let attempts = 0
    const maxAttempts = 10
    
    while (!isUnique && attempts < maxAttempts) {
      result = ''
      for (let i = 0; i < 6; i++) {
        result += characters.charAt(Math.floor(Math.random() * characters.length))
      }
      
      // Check if this code already exists
      const { data, error } = await supabase
        .from('voting_sessions')
        .select('id')
        .eq('session_code', result)
        .maybeSingle()
      
      if (error) {
        console.error('Error checking code uniqueness:', error)
        break
      }
      
      isUnique = !data
      attempts++
    }
    
    if (isUnique) {
      setNewSessionCode(result)
    } else {
      setError('Failed to generate unique code. Please try again.')
    }
    
    setGeneratingCode(false)
  }

  const resetVotes = async (sessionCode: string, sessionName: string) => {
    const voteCount = allVoteCounts[sessionCode]?.reduce((sum, vote) => sum + vote.vote_count, 0) || 0
    
    if (!confirm(
      `⚠️ RESET VOTES FOR "${sessionName.toUpperCase()}"?\n\n` +
      `This will permanently delete:\n` +
      `• ${voteCount} votes\n\n` +
      `This will NOT delete:\n` +
      `• Candidates\n` +
      `• Session settings\n\n` +
      `This action cannot be undone. Continue?`
    )) {
      return
    }

    setResettingSession(sessionCode)
    setError('')

    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/vote-reset`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session_code: sessionCode
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to reset votes')
      }

      // Refresh vote counts
      await fetchAllVoteCounts()
      
      alert(`✅ Votes reset successfully!\n\n${result.votes_deleted} votes were deleted for session "${sessionName}".`)
    } catch (error) {
      console.error('Error resetting votes:', error)
      setError(`Failed to reset votes: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setResettingSession(null)
    }
  }

  const activeSessions = sessions.filter(s => s.is_active).length
  const totalSessions = sessions.length

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admin dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-gray-600 mt-1">Manage voting sessions and monitor results</p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          <Plus className="h-5 w-5" />
          <span>New Session</span>
        </button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center space-x-2 text-red-700">
          <AlertTriangle className="h-5 w-5" />
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            className="ml-auto text-red-500 hover:text-red-700"
          >
            ×
          </button>
        </div>
      )}

      {/* Live Stats Overview */}
      <LiveStatsOverview 
        allVoteCounts={allVoteCounts}
        activeSessions={activeSessions}
        totalSessions={totalSessions}
      />

      {/* Create Session Form */}
      {showCreateForm && (
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Create New Voting Session</h2>
          <form onSubmit={handleCreateSession} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Session Name *
                </label>
                <input
                  type="text"
                  value={newSessionName}
                  onChange={(e) => setNewSessionName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., Student Council Elections 2025"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Voting ID
                </label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newSessionCode}
                    onChange={(e) => setNewSessionCode(e.target.value.toUpperCase())}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-center"
                    placeholder="Auto-generated"
                    maxLength={6}
                    readOnly={!newSessionCode}
                  />
                  <button
                    type="button"
                    onClick={generateSessionCode}
                    disabled={generatingCode}
                    className="flex items-center space-x-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 disabled:opacity-50 transition-colors"
                  >
                    {generatingCode ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    ) : (
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    )}
                    <span>Generate</span>
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  A unique 6-character code will be generated automatically
                </p>
              </div>
            </div>
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false)
                  setNewSessionCode('')
                  setNewSessionName('')
                  setError('')
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !newSessionCode}
                className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg transition-colors"
              >
                {submitting ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>Generate Code & Create</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sessions List */}
      {sessions.length === 0 ? (
        <div className="text-center py-12">
          <Vote className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No voting sessions yet</h3>
          <p className="text-gray-600">Create your first voting session to get started.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sessions.map((session) => {
            const voteCounts = allVoteCounts[session.session_code] || []
            const totalVotes = voteCounts.reduce((sum, vote) => sum + vote.vote_count, 0)
            const candidateCount = voteCounts.length
            const isResetting = resettingSession === session.session_code

            return (
              <div key={session.id} className="space-y-4">
                {/* Session Card */}
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-4">
                        <button
                          onClick={() => toggleSessionStatus(session.session_code, session.is_active)}
                          className={`p-3 rounded-xl transition-all duration-200 hover:scale-105 ${
                            session.is_active 
                              ? 'bg-green-100 hover:bg-green-200 text-green-600' 
                              : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                          }`}
                          title={session.is_active ? 'Click to stop voting session' : 'Click to start voting session'}
                        >
                          {session.is_active ? (
                            <Pause className="h-6 w-6" />
                          ) : (
                            <Play className="h-6 w-6" />
                          )}
                        </button>
                        <div>
                          <h3 className="text-xl font-bold text-gray-900">{session.session_name}</h3>
                          <div className="flex items-center space-x-4 text-sm text-gray-600">
                            <span className="font-mono bg-gray-100 px-2 py-1 rounded">
                              {session.session_code}
                            </span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(session.session_code)
                                  .then(() => {
                                    // Could add a toast notification here
                                    console.log('Session code copied to clipboard')
                                  })
                                  .catch(err => {
                                    console.error('Failed to copy session code:', err)
                                  })
                              }}
                              className="ml-2 p-1 text-gray-400 hover:text-gray-600 transition-colors"
                              title="Copy session code"
                            >
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                            <span className={`flex items-center space-x-1 ${session.is_active ? 'text-green-600' : 'text-gray-500'}`}>
                              <div className={`w-2 h-2 rounded-full ${session.is_active ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
                              <span>{session.is_active ? 'Active' : 'Inactive'}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        {/* Reset Votes Button */}
                        <button
                          onClick={() => resetVotes(session.session_code, session.session_name)}
                          disabled={isResetting || totalVotes === 0}
                          className="flex items-center space-x-2 px-3 py-2 bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title={totalVotes === 0 ? 'No votes to reset' : 'Reset all votes for this session'}
                        >
                          {isResetting ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-orange-600"></div>
                          ) : (
                            <RotateCcw className="h-4 w-4" />
                          )}
                          <span>Reset Votes</span>
                        </button>

                        {/* Manage Candidates Button */}
                        <Link
                          to={`/admin/candidates?session=${session.session_code}`}
                          className="flex items-center space-x-2 px-3 py-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 transition-colors"
                        >
                          <Users className="h-4 w-4" />
                          <span>Candidates</span>
                        </Link>

                        {/* Toggle Status Button */}
                        <button
                          onClick={() => toggleSessionStatus(session.session_code, session.is_active)}
                          className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${
                            session.is_active
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >
                          {session.is_active ? (
                            <>
                              <Pause className="h-4 w-4" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4" />
                              <span>Start</span>
                            </>
                          )}
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => deleteSession(session.session_code)}
                          className="flex items-center space-x-2 px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Vote Statistics */}
                {voteCounts.length > 0 && (
                  <VoteStatsCard
                    sessionCode={session.session_code}
                    sessionName={session.session_name}
                    voteCounts={voteCounts.reduce((acc, vote) => {
                      if (!acc[vote.position]) {
                        acc[vote.position] = {}
                      }
                      acc[vote.position][vote.candidate_id] = vote.vote_count
                      return acc
                    }, {} as Record<string, Record<string, number>>)}
                    isActive={session.is_active}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}