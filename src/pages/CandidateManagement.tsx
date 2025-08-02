import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Plus, Edit, Trash2, Users, ArrowLeft, Save, X, Upload, Image as ImageIcon, Copy, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Candidate } from '../types/database'
import { ImageUpload } from '../components/ImageUpload'
import { uploadCandidateImage, getOptimizedImageUrl } from '../utils/imageUpload'

const POSITIONS = [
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

interface CandidateForm {
  name: string
  position: string
  course: string
  image_url?: string
  thumbnail_url?: string
}

export function CandidateManagement() {
  const { sessionCode: paramSessionCode } = useParams<{ sessionCode: string }>()
  const navigate = useNavigate()
  const [sessionCode, setSessionCode] = useState<string>('')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [allCandidates, setAllCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sessionName, setSessionName] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [showReuseForm, setShowReuseForm] = useState(false)
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null)
  const [formData, setFormData] = useState<CandidateForm>({
    name: '',
    position: '',
    course: ''
  })
  const [submitting, setSubmitting] = useState(false)
  const [fetchRetries, setFetchRetries] = useState(0)
  const MAX_FETCH_RETRIES = 3

  useEffect(() => {
    // Get session code from URL params or query string
    const urlParams = new URLSearchParams(window.location.search)
    const querySessionCode = urlParams.get('session')
    const finalSessionCode = paramSessionCode || querySessionCode
    
    if (finalSessionCode) {
      setSessionCode(finalSessionCode)
      fetchSessionAndCandidates()
    }
  }, [paramSessionCode])

  useEffect(() => {
    if (sessionCode) {
      fetchSessionAndCandidates()
      fetchAllCandidates()
    }
  }, [sessionCode])

  const fetchSessionAndCandidates = async () => {
    if (!sessionCode) return

    setFetchRetries(prev => prev + 1)
    try {
      console.log(`🔄 Fetching session and candidates for: ${sessionCode}`)
      
      // Fetch session info
      const { data: session, error: sessionError } = await supabase
        .from('voting_sessions')
        .select('*')
        .eq('session_code', sessionCode)
        .single()

      if (sessionError) {
        console.error('Session fetch error:', sessionError)
        if (sessionError.code === 'PGRST116') {
          setError(`Session "${sessionCode}" not found. Please check the session code.`)
        } else if (sessionError.message.includes('network') || sessionError.message.includes('timeout')) {
          if (fetchRetries < MAX_FETCH_RETRIES) {
            setTimeout(() => {
              console.log(`🔄 Retrying session fetch (attempt ${fetchRetries + 1}/${MAX_FETCH_RETRIES})`)
              fetchSessionAndCandidates()
            }, 2000 * fetchRetries)
            return
          }
          setError('Network error loading session. Please check your connection and try again.')
        } else {
          setError('Error loading session information: ' + sessionError.message)
        }
        setLoading(false)
        return
      }

      setSessionName(session.session_name)

      // Fetch candidates
      const { data: candidatesData, error: candidatesError } = await supabase
        .from('candidates')
        .select('*')
        .eq('session_code', sessionCode)
        .order('position', { ascending: true })
        .limit(500) // Support up to 500 candidates

      if (candidatesError) {
        console.error('Candidates fetch error:', candidatesError)
        if (candidatesError.message.includes('network') || candidatesError.message.includes('timeout')) {
          if (fetchRetries < MAX_FETCH_RETRIES) {
            setTimeout(() => {
              console.log(`🔄 Retrying candidates fetch (attempt ${fetchRetries + 1}/${MAX_FETCH_RETRIES})`)
              fetchSessionAndCandidates()
            }, 2000 * fetchRetries)
            return
          }
          setError('Network error loading candidates. Please check your connection and try again.')
        } else {
          setError('Error loading candidates: ' + candidatesError.message)
        }
        setLoading(false)
        return
      }

      console.log(`✅ Loaded session "${session.session_name}" with ${candidatesData?.length || 0} candidates`)
      setCandidates(candidatesData || [])
      setFetchRetries(0) // Reset on success
      setLoading(false)
    } catch (error) {
      console.error('Error fetching data:', error)
      if (fetchRetries < MAX_FETCH_RETRIES) {
        setTimeout(() => {
          console.log(`🔄 Retrying due to unexpected error (attempt ${fetchRetries + 1}/${MAX_FETCH_RETRIES})`)
          fetchSessionAndCandidates()
        }, 2000 * fetchRetries)
        return
      }
      setError(`An unexpected error occurred after ${MAX_FETCH_RETRIES} attempts. Please refresh the page.`)
      setLoading(false)
    }
  }

  const fetchAllCandidates = async () => {
    try {
      console.log('🔄 Fetching all candidates for reuse...')
      
      // Fetch all candidates from other sessions for reuse
      const { data: allCandidatesData, error } = await supabase
        .from('candidates')
        .select('*')
        .neq('session_code', sessionCode)
        .order('name', { ascending: true })
        .limit(1000) // Support up to 1000 candidates for reuse

      if (error) {
        console.error('Error fetching all candidates:', error)
        // Don't show error to user, just log it
        return
      }

      console.log(`✅ Loaded ${allCandidatesData?.length || 0} candidates for reuse`)
      setAllCandidates(allCandidatesData || [])
    } catch (error) {
      console.error('Error fetching all candidates:', error)
      // Don't show error to user, just continue without reuse functionality
    }
  }

  const handleAddCandidate = () => {
    setFormData({
      name: '',
      position: '',
      course: ''
    })
    setShowAddForm(true)
    setShowReuseForm(false)
    setEditingCandidate(null)
  }

  const handleReuseCandidate = () => {
    setShowReuseForm(true)
    setShowAddForm(false)
    setEditingCandidate(null)
  }

  const reuseCandidateInSession = async (originalCandidate: Candidate, newPosition: string) => {
    if (!sessionCode) return

    setSubmitting(true)
    setError('')

    try {
      const candidateData = {
        name: originalCandidate.name,
        position: newPosition,
        course: originalCandidate.course,
        session_code: sessionCode,
        image_url: originalCandidate.image_url,
        thumbnail_url: originalCandidate.thumbnail_url
      }

      const { data, error } = await supabase
        .from('candidates')
        .insert([candidateData])
        .select()
        .single()

      if (error) {
        setError('Error reusing candidate')
        setSubmitting(false)
        return
      }

      setCandidates(prev => [...prev, data])
      setShowReuseForm(false)
    } catch (error) {
      console.error('Error reusing candidate:', error)
      setError('An unexpected error occurred')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditCandidate = (candidate: Candidate) => {
    setFormData({
      name: candidate.name,
      position: candidate.position,
      course: candidate.course,
      image_url: candidate.image_url || undefined,
      thumbnail_url: candidate.thumbnail_url || undefined
    })
    setEditingCandidate(candidate)
    setShowAddForm(true)
    setShowReuseForm(false)
  }

  const handleDeleteCandidate = async (candidateId: string) => {
    if (!confirm('Are you sure you want to delete this candidate?')) return

    try {
      const { error } = await supabase
        .from('candidates')
        .delete()
        .eq('id', candidateId)

      if (error) {
        setError('Error deleting candidate')
        return
      }

      setCandidates(prev => prev.filter(c => c.id !== candidateId))
    } catch (error) {
      console.error('Error deleting candidate:', error)
      setError('An unexpected error occurred')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessionCode) return

    setSubmitting(true)
    setError('')

    try {
      const candidateData = {
        name: formData.name.trim(),
        position: formData.position,
        course: formData.course.trim(),
        session_code: sessionCode,
        image_url: formData.image_url || null,
        thumbnail_url: formData.thumbnail_url || null
      }

      if (editingCandidate) {
        // Update existing candidate
        const { error } = await supabase
          .from('candidates')
          .update(candidateData)
          .eq('id', editingCandidate.id)

        if (error) {
          setError('Error updating candidate')
          setSubmitting(false)
          return
        }

        setCandidates(prev => prev.map(c => 
          c.id === editingCandidate.id 
            ? { ...c, ...candidateData }
            : c
        ))
      } else {
        // Add new candidate
        const { data, error } = await supabase
          .from('candidates')
          .insert([candidateData])
          .select()
          .single()

        if (error) {
          setError('Error adding candidate')
          setSubmitting(false)
          return
        }

        setCandidates(prev => [...prev, data])
      }

      setShowAddForm(false)
      setEditingCandidate(null)
      setFormData({ name: '', position: '', course: '' })
    } catch (error) {
      console.error('Error submitting candidate:', error)
      setError('An unexpected error occurred')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    setShowAddForm(false)
    setShowReuseForm(false)
    setEditingCandidate(null)
    setFormData({ name: '', position: '', course: '' })
    setError('')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading candidates...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/admin')}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>Back to Dashboard</span>
              </button>
            </div>
            <div className="text-center">
              <h1 className="text-xl font-bold text-gray-900">Candidate Management</h1>
              <p className="text-sm text-blue-600">{sessionName}</p>
            </div>
            <div className="w-32"></div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Add Candidate Button */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            Candidates ({candidates.length})
          </h2>
          <div className="flex space-x-3">
            <button
              onClick={handleReuseCandidate}
              className="flex items-center space-x-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              <Copy className="h-5 w-5" />
              <span>Reuse Existing</span>
            </button>
            <button
              onClick={handleAddCandidate}
              className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
            >
              <Plus className="h-5 w-5" />
              <span>Add New</span>
            </button>
          </div>
        </div>

        {/* Reuse Candidate Form */}
        {showReuseForm && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Reuse Existing Candidates
            </h3>
            
            {allCandidates.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No existing candidates found from other sessions</p>
                <button
                  onClick={handleAddCandidate}
                  className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
                >
                  Create New Candidate Instead
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Select candidates from other sessions to reuse in this session. You can assign them to different positions.
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                  {allCandidates.map((candidate) => {
                    const imageUrl = getOptimizedImageUrl(candidate, true) || getOptimizedImageUrl(candidate, false)
                    const isAlreadyAdded = candidates.some(c => 
                      c.name === candidate.name && 
                      c.course === candidate.course && 
                      c.position === candidate.position
                    )
                    
                    return (
                      <div key={candidate.id} className={`border rounded-lg p-4 ${
                        isAlreadyAdded ? 'border-gray-300 bg-gray-50 opacity-60' : 'border-gray-200 hover:border-blue-300 hover:shadow-md'
                      } transition-all duration-200`}>
                        <div className="flex items-center space-x-3 mb-3">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={candidate.name}
                              className="h-12 w-12 rounded-lg object-cover border border-gray-300"
                            />
                          ) : (
                            <div className="h-12 w-12 bg-gray-300 rounded-lg flex items-center justify-center">
                              <Users className="h-6 w-6 text-gray-600" />
                            </div>
                          )}
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{candidate.name}</h4>
                            <p className="text-sm text-gray-600">{candidate.course}</p>
                            <p className="text-xs text-blue-600">{candidate.position}</p>
                          </div>
                        </div>
                        
                        <div className="mt-3">
                          {isAlreadyAdded ? (
                            <div className="flex items-center justify-center space-x-2 text-gray-500 text-sm">
                              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                              <span>Already Added</span>
                            </div>
                          ) : (
                            <button
                              onClick={() => reuseCandidateInSession(candidate, candidate.position)}
                              disabled={submitting}
                              className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center space-x-2"
                            >
                              {submitting ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                              ) : (
                                <>
                                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                  </svg>
                                  <span>Add to Session</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                
                <div className="flex justify-end pt-4">
                  <button
                    onClick={handleCancel}
                    className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    <X className="h-4 w-4" />
                    <span>Cancel</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Add/Edit Form */}
        {showAddForm && !showReuseForm && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {editingCandidate ? 'Edit Candidate' : 'Add New Candidate'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Position *
                  </label>
                  <select
                    value={formData.position}
                    onChange={(e) => setFormData(prev => ({ ...prev, position: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select Position</option>
                    {POSITIONS.map(position => (
                      <option key={position} value={position}>{position}</option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Course *
                  </label>
                  <input
                    type="text"
                    value={formData.course}
                    onChange={(e) => setFormData(prev => ({ ...prev, course: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  />
                </div>

                <div className="md:col-span-2">
                  <ImageUpload
                    onImageChange={(imageUrl, thumbnailUrl) => {
                      setFormData(prev => ({
                        ...prev,
                        image_url: imageUrl,
                        thumbnail_url: thumbnailUrl
                      }))
                    }}
                    currentImageUrl={formData.image_url}
                    currentThumbnailUrl={formData.thumbnail_url}
                    sessionCode={sessionCode}
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  <X className="h-4 w-4" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg transition-colors"
                >
                  {submitting ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>{editingCandidate ? 'Update' : 'Add'} Candidate</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Candidates List */}
        {candidates.length === 0 ? (
          <div className="text-center py-12">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No candidates yet</h3>
            <p className="text-gray-600">Add your first candidate to get started.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {(() => {
              // Group candidates by position
              const candidatesByPosition = candidates.reduce((acc, candidate) => {
                if (!acc[candidate.position]) {
                  acc[candidate.position] = []
                }
                acc[candidate.position].push(candidate)
                return acc
              }, {} as Record<string, Candidate[]>)

              // Sort positions according to official order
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

              const sortedPositions = officialPositions.filter(position => 
                candidatesByPosition[position]
              )

              return sortedPositions.map((position) => {
                const positionCandidates = candidatesByPosition[position]
                
                return (
                  <div key={position} className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
                    {/* Position Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="bg-blue-500 p-2 rounded-lg">
                            <Users className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold">{position}</h3>
                            <p className="text-blue-100 text-sm">
                              {positionCandidates.length} candidate{positionCandidates.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                        <div className="bg-blue-500 px-3 py-1 rounded-full">
                          <span className="text-sm font-medium">{positionCandidates.length}</span>
                        </div>
                      </div>
                    </div>

                    {/* Candidates Grid */}
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {positionCandidates.map((candidate) => {
                          const imageUrl = getOptimizedImageUrl(candidate, true) || getOptimizedImageUrl(candidate, false)
                          
                          return (
                            <div key={candidate.id} className="bg-gray-50 rounded-xl p-6 hover:shadow-md transition-shadow duration-200">
                              <div className="flex items-center justify-center mb-4">
                                {imageUrl ? (
                                  <img
                                    src={imageUrl}
                                    alt={candidate.name}
                                    className="h-20 w-20 rounded-full object-cover border-4 border-white shadow-lg"
                                  />
                                ) : (
                                  <div className="h-20 w-20 bg-gray-300 rounded-full flex items-center justify-center border-4 border-white shadow-lg">
                                    <Users className="h-10 w-10 text-gray-600" />
                                  </div>
                                )}
                              </div>
                              
                              <div className="text-center mb-4">
                                <h4 className="text-lg font-semibold text-gray-900 mb-1">
                                  {candidate.name}
                                </h4>
                                <p className="text-sm text-gray-600">
                                  {candidate.course}
                                </p>
                              </div>
                              
                              <div className="flex justify-center space-x-2">
                                <button
                                  onClick={() => handleEditCandidate(candidate)}
                                  className="flex items-center space-x-1 px-3 py-2 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                                >
                                  <Edit className="h-4 w-4" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => handleDeleteCandidate(candidate.id)}
                                  className="flex items-center space-x-1 px-3 py-2 text-sm bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )
              })
            })()}
          </div>
        )}
      </main>
    </div>
  )
}