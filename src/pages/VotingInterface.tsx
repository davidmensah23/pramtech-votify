import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Vote, ArrowLeft, ArrowRight, Check, Users, AlertCircle, RefreshCw, Database, Settings, CheckCircle, Clock } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { Candidate } from '../types/database'
import { getOptimizedImageUrl } from '../utils/imageUpload'

export function VotingInterface() {
  const { sessionCode } = useParams<{ sessionCode: string }>()
  const navigate = useNavigate()
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [positions, setPositions] = useState<string[]>([])
  const [currentPositionIndex, setCurrentPositionIndex] = useState(0)
  const [selectedVotes, setSelectedVotes] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [sessionName, setSessionName] = useState('')
  const [sessionActive, setSessionActive] = useState(true)
  const [error, setError] = useState('')
  const [configError, setConfigError] = useState(false)
  const [showSuccessMessage, setShowSuccessMessage] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [retryCount, setRetryCount] = useState(0)
  const MAX_RETRIES = 3

  useEffect(() => {
    // Check if Supabase is configured
    if (!isSupabaseConfigured()) {
      setConfigError(true)
      setError('Database connection not configured. Please contact your administrator.')
      setLoading(false)
      return
    }

    if (sessionCode) {
      validateSessionAndFetchCandidates()
      const cleanup = setupRealtimeSessionMonitoring()
      return cleanup
    }
  }, [sessionCode])

  const fetchCandidatesDirectly = async (sessionCode: string) => {
    try {
      console.log(`🔄 Fetching candidates for session: ${sessionCode}`)
      
      // Fetch candidates with exact count
      const { data, error, count } = await supabase
        .from('candidates')
        .select('*', { count: 'exact' })
        .eq('session_code', sessionCode)
        .order('position')
        .range(0, 49999) // Support up to 50,000 candidates

      console.log(`📊 Candidates: DB count=${count}, fetched=${data?.length || 0}`)
      return { data, error }
    } catch (error) {
      console.error('Error in fetchCandidatesDirectly:', error)
      return { data: null, error }
    }
  }

  const setupRealtimeSessionMonitoring = () => {
    if (!sessionCode) return

    // Set up real-time subscription to monitor session status
    const sessionSubscription = supabase
      .channel(`session_${sessionCode}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'voting_sessions',
        filter: `session_code=eq.${sessionCode}`
      }, (payload) => {
        console.log('Session status changed:', payload)
        const newSession = payload.new as any
        
        if (!newSession.is_active) {
          setSessionActive(false)
          setError('This voting session has been ended by the administrator.')
        } else {
          setSessionActive(true)
          setError('')
        }
      })
      .subscribe((status) => {
        console.log('Session monitoring subscription status:', status)
      })

    // Cleanup subscription on unmount
    return () => {
      sessionSubscription.unsubscribe()
    }
  }

  const validateSessionAndFetchCandidates = async () => {
    if (!sessionCode) return

    setRetryCount(prev => prev + 1)
    try {
      console.log('Validating session:', sessionCode)
      
      // Check if session exists and is active
      const { data: session, error: sessionError } = await supabase
        .from('voting_sessions')
        .select('*')
        .eq('session_code', sessionCode)
        .maybeSingle()

      console.log('Session query result:', { session, sessionError })

      if (sessionError) {
        console.error('Session error:', sessionError)
        if (sessionError.message.includes('Failed to fetch') || 
            sessionError.message.includes('network') || 
            sessionError.message.includes('timeout')) {
          setError('Unable to connect to the voting system. Please check your internet connection.')
          // Retry logic for network errors
          if (retryCount < MAX_RETRIES) {
            setTimeout(() => {
              console.log(`🔄 Retrying session validation (attempt ${retryCount + 1}/${MAX_RETRIES})`)
              validateSessionAndFetchCandidates()
            }, 2000 * retryCount) // Exponential backoff
            return
          }
        } else {
          setError('Error checking voting session. Please try again.')
        }
        setLoading(false)
        return
      }

      if (!session) {
        setError(`Invalid Voting ID "${sessionCode}". This voting session does not exist.`)
        setLoading(false)
        return
      }

      console.log('Session found:', session)
      console.log('Session is_active:', session.is_active)

      if (!session.is_active) {
        setSessionActive(false)
        setError(`Voting session "${session.session_name}" is currently inactive. Please contact your administrator to start the voting session.`)
        setLoading(false)
        return
      }

      setSessionName(session.session_name)
      setSessionActive(true)

      // Fetch candidates
      // Fetch candidates using direct database query
      const { data: candidatesData, error: candidatesError } = await fetchCandidatesDirectly(sessionCode)

      if (candidatesError) {
        console.error('Candidates error:', candidatesError)
        if (candidatesError.message?.includes('Failed to fetch') || 
            candidatesError.message?.includes('network') || 
            candidatesError.message?.includes('timeout')) {
          setError('Unable to load candidates. Please check your internet connection.')
          // Retry logic for network errors
          if (retryCount < MAX_RETRIES) {
            setTimeout(() => {
              console.log(`🔄 Retrying candidates fetch (attempt ${retryCount + 1}/${MAX_RETRIES})`)
              validateSessionAndFetchCandidates()
            }, 2000 * retryCount)
            return
          }
        } else {
          setError('Error loading candidates. Please try again.')
        }
        setLoading(false)
        return
      }

      if (!candidatesData || candidatesData.length === 0) {
        setError(`The voting session "${session.session_name}" is active but has no candidates yet. Please contact your administrator to add candidates before voting can begin.`)
        setLoading(false)
        return
      }

      setCandidates(candidatesData)
      
      // Get unique positions
      // Define the official position order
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
      
      // Get unique positions from candidates and sort them according to official order
      const candidatePositions = [...new Set(candidatesData.map(c => c.position))]
      const uniquePositions = officialPositions.filter(pos => candidatePositions.includes(pos))
      setPositions(uniquePositions)
      
      setLoading(false)
      setRetryCount(0) // Reset retry count on success
    } catch (error) {
      console.error('Error validating session:', error)
      if (retryCount < MAX_RETRIES) {
        setTimeout(() => {
          console.log(`🔄 Retrying due to unexpected error (attempt ${retryCount + 1}/${MAX_RETRIES})`)
          validateSessionAndFetchCandidates()
        }, 2000 * retryCount)
        return
      }
      setError(`An unexpected error occurred after ${MAX_RETRIES} attempts. Please refresh the page.`)
      setLoading(false)
    }
  }

  const resetVotingInterface = () => {
    // Reset all voting state for the next voter
    setCurrentPositionIndex(0)
    setSelectedVotes({})
    setSubmitting(false)
    setError('')
    setShowSuccessMessage(false)
    setCountdown(0)
  }

  const getCurrentPositionCandidates = () => {
    const currentPosition = positions[currentPositionIndex]
    return candidates.filter(c => c.position === currentPosition)
  }

  const handleVoteSelection = (candidateId: string) => {
    if (!sessionActive) {
      setError('Voting session has been ended. You cannot vote at this time.')
      return
    }
    
    const currentPosition = positions[currentPositionIndex]
    setSelectedVotes(prev => ({
      ...prev,
      [currentPosition]: candidateId
    }))
  }

  const goToNextPosition = () => {
    if (!sessionActive) {
      setError('Voting session has been ended. You cannot proceed.')
      return
    }
    
    if (currentPositionIndex < positions.length - 1) {
      setCurrentPositionIndex(prev => prev + 1)
    }
  }

  const goToPreviousPosition = () => {
    if (currentPositionIndex > 0) {
      setCurrentPositionIndex(prev => prev - 1)
    }
  }

  const submitVotes = async () => {
    if (!sessionCode || !sessionActive) {
      setError('Voting session has been ended. You cannot submit votes at this time.')
      return
    }
    
    setSubmitting(true)
    setError('')

    try {
      // Double-check session is still active before submitting
      const { data: sessionCheck, error: checkError } = await supabase
        .from('voting_sessions')
        .select('is_active')
        .eq('session_code', sessionCode)
        .single()

      if (checkError || !sessionCheck?.is_active) {
        setError('Voting session has been ended. Your votes cannot be submitted.')
        setSubmitting(false)
        return
      }

      // Prepare votes data
      const votesData = Object.entries(selectedVotes).map(([position, candidateId]) => ({
        session_code: sessionCode,
        candidate_id: candidateId,
        position: position
      }))

      // Submit votes
      const { error: submitError } = await supabase
        .from('votes')
        .insert(votesData)

      if (submitError) {
        console.error('Error submitting votes:', submitError)
        
        // Provide more specific error messages
        if (submitError.message.includes('Failed to fetch') || submitError.message.includes('network')) {
          setError('Unable to submit votes due to connection issues. Please check your internet connection and try again.')
        } else if (submitError.message.includes('duplicate') || submitError.code === '23505') {
          setError('It appears you have already voted. Each person can only vote once.')
        } else if (submitError.message.includes('foreign key') || submitError.code === '23503') {
          setError('Invalid candidate selection. Please refresh and try again.')
        } else if (submitError.message.includes('permission') || submitError.code === '42501') {
          setError('Voting session may have ended or you do not have permission to vote.')
        } else {
          setError('Error submitting votes. Please try again or contact support.')
        }
        setSubmitting(false)
      } else {
        // Show success message and prepare for next voter
        setSubmitting(false)
        setShowSuccessMessage(true)
        setCountdown(5)
        
        // Start countdown for next voter
        const countdownInterval = setInterval(() => {
          setCountdown(prev => {
            if (prev <= 1) {
              clearInterval(countdownInterval)
              resetVotingInterface()
              return 0
            }
            return prev - 1
          })
        }, 1000)
      }
    } catch (error) {
      console.error('Error submitting votes:', error)
      setError('An unexpected error occurred while submitting votes. Please try again.')
      setSubmitting(false)
    }
  }

  const handleNextVoter = () => {
    resetVotingInterface()
  }

  const currentPosition = positions[currentPositionIndex]
  const currentCandidates = getCurrentPositionCandidates()
  const selectedCandidate = selectedVotes[currentPosition]
  const isLastPosition = currentPositionIndex === positions.length - 1
  const hasVotedForCurrentPosition = selectedCandidate !== undefined

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading voting session...</p>
        </div>
      </div>
    )
  }

  // Session ended screen
  if (!sessionActive) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="bg-orange-100 p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
            <Clock className="h-10 w-10 text-orange-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Voting Session Ended
          </h2>
          <p className="text-gray-600 mb-6">
            This voting session has been ended by the administrator. No more votes can be submitted.
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left mb-6">
            <div className="flex items-start space-x-2">
              <Vote className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-700">
                <p className="font-medium mb-1">Session Information:</p>
                <p><strong>Session:</strong> {sessionName}</p>
                <p className="mt-2 text-xs">Thank you for your participation in the democratic process.</p>
              </div>
            </div>
          </div>
          
          <button
            onClick={() => navigate('/')}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors"
          >
            Return to Home
          </button>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className={`p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center ${
            configError ? 'bg-orange-100' : 'bg-red-100'
          }`}>
            {configError ? (
              <Database className="h-10 w-10 text-orange-600" />
            ) : (
              <AlertCircle className="h-10 w-10 text-red-600" />
            )}
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            {configError ? 'System Configuration Required' : 'Unable to Load Voting Session'}
          </h2>
          <p className="text-gray-600 mb-6">{error}</p>
          
          {configError ? (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                <div className="flex items-start space-x-2">
                  <Settings className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-700">
                    <p className="font-medium mb-1">Administrator Setup Required:</p>
                    <p>This voting system needs to be connected to a database.</p>
                    <p className="mt-2 text-xs">Contact your system administrator to configure the Supabase connection.</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => navigate('/')}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors"
              >
                Return to Home
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                onClick={validateSessionAndFetchCandidates}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors flex items-center justify-center space-x-2"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Retry</span>
              </button>
              <button
                onClick={() => navigate('/')}
                className="w-full bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg transition-colors"
              >
                Return to Home
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (positions.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto px-4">
          <div className="bg-orange-100 p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
            <Users className="h-10 w-10 text-orange-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            No Candidates Available
          </h2>
          <p className="text-gray-600 mb-6">
            The voting session "{sessionName}" is active but has no candidates yet. 
            Please contact your administrator to add candidates before voting can begin.
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left mb-6">
            <div className="flex items-start space-x-2">
              <Vote className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-700">
                <p className="font-medium mb-1">What needs to happen:</p>
                <p>1. Administrator needs to add candidates</p>
                <p>2. Candidates must be assigned to positions</p>
                <p>3. Then voting can begin</p>
              </div>
            </div>
          </div>
          
          <div className="space-y-3">
            <button
              onClick={validateSessionAndFetchCandidates}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors flex items-center justify-center space-x-2"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Check Again</span>
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg transition-colors"
            >
              Return to Home
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Success message overlay
  if (showSuccessMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center px-4">
        <div className="max-w-lg w-full text-center">
          <div className="bg-white rounded-3xl shadow-2xl p-10 space-y-8">
            {/* Success Icon */}
            <div className="flex justify-center">
              <div className="bg-gradient-to-r from-green-500 to-green-600 p-6 rounded-full shadow-lg">
                <CheckCircle className="h-20 w-20 text-white" />
              </div>
            </div>
            
            {/* Success Message */}
            <div className="space-y-4">
              <h1 className="text-3xl font-bold text-gray-900">
                Vote Successfully Recorded!
              </h1>
              <p className="text-lg text-gray-600 leading-relaxed">
                Thank you for participating in the democratic process.
              </p>
            </div>
            
            {/* Vote Confirmation */}
            <div className="bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-200 rounded-2xl p-6">
              <div className="flex items-center justify-center space-x-3 text-green-700 mb-3">
                <Vote className="h-6 w-6" />
                <span className="font-bold text-lg">Votes Securely Stored</span>
              </div>
              <p className="text-green-600 font-medium">
                Your choices have been encrypted and saved
              </p>
            </div>
            
            {/* Next Voter Notice */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6">
              <div className="flex items-center justify-center space-x-3 text-blue-700 mb-4">
                <Users className="h-6 w-6" />
                <h3 className="text-lg font-semibold">Next Voter Ready?</h3>
              </div>
              <p className="text-blue-700 mb-4">
                Preparing voting interface for the next student...
              </p>
              
              {/* Countdown Display */}
              <div className="flex items-center justify-center space-x-3">
                <div className="bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center text-xl font-bold shadow-lg animate-pulse">
                  {countdown}
                </div>
                <span className="text-blue-600 font-medium">seconds remaining</span>
              </div>
            </div>
            
            {/* Manual Continue Button */}
            <div className="space-y-4">
              <button
                onClick={handleNextVoter}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-4 px-6 rounded-2xl transition-all duration-200 transform hover:scale-105 shadow-lg flex items-center justify-center space-x-3"
              >
                <Users className="h-5 w-5" />
                <span>Continue to Next Voter</span>
              </button>
              
              <p className="text-sm text-gray-500">
                Or wait {countdown} seconds for automatic continue
              </p>
            </div>

            {/* Session Info */}
            {sessionCode && (
              <div className="border-t border-gray-200 pt-6">
                <div className="flex items-center justify-center space-x-2 text-blue-600 mb-2">
                  <Vote className="h-5 w-5" />
                  <span className="font-bold">PRAMTECH VOTIFY</span>
                </div>
                <p className="text-xs text-gray-500">
                  Queue Voting Active
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center space-x-4">
              <div className="bg-blue-600 p-3 rounded-xl">
                <Vote className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">PRAMTECH VOTIFY</h1>
                <p className="text-sm text-blue-600">{sessionName}</p>
              </div>
            </div>
            
            <div className="text-sm text-gray-600 text-right">
              <div className="font-medium">Position {currentPositionIndex + 1} of {positions.length}</div>
              <div className="text-xs text-gray-500">{currentPosition}</div>
              <div className="flex items-center space-x-1 text-xs text-green-600 mt-1">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>Live Session</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-blue-600">Progress</span>
            <span className="text-sm text-gray-600">
              {Object.keys(selectedVotes).length} of {positions.length} positions voted
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-gradient-to-r from-blue-600 to-indigo-600 h-3 rounded-full transition-all duration-500"
              style={{
                width: `${((currentPositionIndex + (hasVotedForCurrentPosition ? 1 : 0)) / positions.length) * 100}%`
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">
            Vote for {currentPosition}
          </h2>
          <p className="text-gray-600">
            Select one candidate for this position
          </p>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-center space-x-2 text-red-700">
            <AlertCircle className="h-5 w-5" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {/* Candidates Grid - Enhanced with larger images */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8 mb-8">
          {currentCandidates.map((candidate) => {
            const imageUrl = getOptimizedImageUrl(candidate, false) || getOptimizedImageUrl(candidate, true) // Try full size first, then thumbnail
            
            return (
              <div
                key={candidate.id}
                className={`bg-white rounded-3xl shadow-xl border-3 transition-all duration-300 cursor-pointer transform hover:scale-105 ${
                  selectedCandidate === candidate.id
                    ? 'border-blue-500 ring-4 ring-blue-200 bg-blue-50 scale-105'
                    : 'border-gray-200 hover:border-gray-300 hover:shadow-2xl'
                } ${!sessionActive ? 'opacity-50 cursor-not-allowed' : ''}`}
                onClick={() => handleVoteSelection(candidate.id)}
              >
                <div className="p-8">
                  <div className="flex items-center justify-center mb-6">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={candidate.name}
                        className="h-40 w-40 rounded-2xl object-cover border-4 border-gray-200 shadow-lg"
                      />
                    ) : (
                      <div className="h-40 w-40 bg-gray-300 rounded-2xl flex items-center justify-center border-4 border-gray-200 shadow-lg">
                        <Users className="h-20 w-20 text-gray-600" />
                      </div>
                    )}
                  </div>
                  
                  <div className="text-center">
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                      {candidate.name}
                    </h3>
                    <p className="text-lg text-gray-600 mb-6">
                      {candidate.course}
                    </p>
                    
                    {selectedCandidate === candidate.id && (
                      <div className="flex items-center justify-center space-x-2 text-blue-600 bg-blue-100 rounded-full py-3 px-6">
                        <Check className="h-6 w-6" />
                        <span className="font-bold text-lg">Selected</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Navigation */}
        <div className="flex justify-between items-center">
          <button
            onClick={goToPreviousPosition}
            disabled={currentPositionIndex === 0}
            className="flex items-center space-x-2 px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Previous</span>
          </button>

          {isLastPosition ? (
            <button
              onClick={submitVotes}
              disabled={!hasVotedForCurrentPosition || submitting || !sessionActive}
              className="flex items-center space-x-2 px-8 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-colors shadow-lg"
            >
              {submitting ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <>
                  <Check className="h-5 w-5" />
                  <span>Submit Votes</span>
                </>
              )}
            </button>
          ) : (
            <button
              onClick={goToNextPosition}
              disabled={!hasVotedForCurrentPosition || !sessionActive}
              className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-colors shadow-lg"
            >
              <span>Next</span>
              <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Vote Summary (show when not on first position) */}
        {currentPositionIndex > 0 && (
          <div className="mt-8 bg-white rounded-2xl shadow-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Votes So Far</h3>
            <div className="space-y-2">
              {Object.entries(selectedVotes).map(([position, candidateId]) => {
                const candidate = candidates.find(c => c.id === candidateId)
                return (
                  <div key={position} className="flex justify-between items-center text-sm bg-gray-50 rounded-lg p-3">
                    <span className="text-gray-600 font-medium">{position}:</span>
                    <span className="font-semibold text-gray-900">{candidate?.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}