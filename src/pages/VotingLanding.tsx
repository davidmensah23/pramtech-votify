import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Vote, ArrowRight, Shield, Users, BarChart, AlertCircle, Info, Database, Settings } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export function VotingLanding() {
  const [votingId, setVotingId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [configError, setConfigError] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    // Check if Supabase is configured on component mount
    if (!isSupabaseConfigured()) {
      setConfigError(true)
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    // Check configuration first
    if (!isSupabaseConfigured()) {
      setError('Database connection not configured. Please contact your administrator.')
      setLoading(false)
      return
    }

    try {
      console.log('Validating voting ID:', votingId.toUpperCase())
      
      // Validate voting ID and check if session is active
      const { data, error: supabaseError } = await supabase
        .from('voting_sessions')
        .select('*')
        .eq('session_code', votingId.toUpperCase())
        .maybeSingle()

      console.log('Landing validation result:', { data, supabaseError })

      if (supabaseError) {
        console.error('Error validating voting ID:', supabaseError)
        if (supabaseError.message.includes('Failed to fetch') || supabaseError.message.includes('network')) {
          setError('Unable to connect to the voting system. Please check your internet connection.')
        } else {
          setError('Error validating Voting ID. Please try again.')
        }
      } else if (!data) {
        setError(`Invalid Voting ID "${votingId.toUpperCase()}". This voting session does not exist.`)
      } else if (!data.is_active) {
        setError(`Voting session "${data.session_name}" exists but is currently inactive. Please contact your administrator to start the voting session.`)
      } else {
        console.log('Session validated successfully, navigating to voting interface')
        navigate(`/vote/${votingId.toUpperCase()}`)
      }
    } catch (error) {
      console.error('Error validating voting ID:', error)
      setError('An unexpected error occurred. Please try again.')
    }
    
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center space-x-3">
              <div className="bg-blue-600 p-3 rounded-xl">
                <Vote className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">PRAMTECH VOTIFY</h1>
                <p className="text-sm text-blue-600 font-medium">TVET Voting Platform</p>
              </div>
            </div>
            
            <a
              href="/admin/login"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Admin Portal →
            </a>
          </div>
        </div>
      </header>

      {/* Configuration Warning */}
      {configError && (
        <div className="bg-orange-50 border-b border-orange-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center space-x-2 text-orange-700">
              <Database className="h-5 w-5" />
              <span className="text-sm font-medium">
                System configuration required. Please contact your administrator to set up the database connection.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 rounded-2xl w-24 h-24 mx-auto mb-8 flex items-center justify-center shadow-lg">
            <Vote className="h-12 w-12 text-white" />
          </div>
          <h1 className="text-5xl font-bold text-gray-900 mb-6">
            Welcome to Prampram Technical Institute's
            <span className="block text-blue-600">Voting Platform</span>
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Empowering Technical and Vocational Education through democratic participation. 
            Our platform ensures secure, transparent, and accessible voting for all TVET institutions across the region.
          </p>
        </div>

        {/* Call to Action */}
        <div className="text-center mb-12">
          <p className="text-2xl font-semibold text-gray-800 mb-2">
            Your voice matters.
          </p>
          <p className="text-lg text-gray-600 mb-8">
            Enter your Voting ID below to participate in the current election
          </p>
        </div>

        {/* Voting ID Form */}
        <div className="max-w-lg mx-auto mb-20">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 p-10">
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">
              Enter Voting ID
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className={`border rounded-lg p-4 flex items-center space-x-2 ${
                  configError 
                    ? 'bg-orange-50 border-orange-200 text-orange-700' 
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}>
                  {configError ? (
                    <Settings className="h-5 w-5" />
                  ) : (
                    <AlertCircle className="h-5 w-5" />
                  )}
                  <span className="text-sm">{error}</span>
                </div>
              )}
              
              <div>
                <label htmlFor="votingId" className="block text-sm font-medium text-gray-700 mb-3">
                  Voting ID
                </label>
                <div className="relative group">
                  <input
                    id="votingId"
                    type="text"
                    required
                    value={votingId}
                    onChange={(e) => setVotingId(e.target.value.toUpperCase())}
                    className="w-full px-6 py-4 border-2 border-gray-300 rounded-xl text-center text-xl font-mono tracking-wider focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200 group-hover:border-gray-400"
                    placeholder="VOTE2025"
                    maxLength={10}
                    title="Enter the voting ID generated by your school ADMIN"
                    disabled={configError}
                  />
                  <div className="absolute -top-2 left-4 bg-white px-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <div className="bg-gray-800 text-white text-xs rounded px-2 py-1 flex items-center space-x-1">
                      <Info className="h-3 w-3" />
                      <span>Enter the voting ID generated by your school ADMIN</span>
                    </div>
                  </div>
                </div>
              </div>
              
              <button
                type="submit"
                disabled={loading || !votingId.trim() || configError}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 px-6 rounded-xl flex items-center justify-center space-x-3 transition-all duration-200 transform hover:scale-105 disabled:hover:scale-100 shadow-lg"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                ) : (
                  <>
                    <span className="text-lg">
                      {configError ? 'System Configuration Required' : 'Continue to Vote'}
                    </span>
                    {!configError && <ArrowRight className="h-6 w-6" />}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
          <div className="text-center bg-white rounded-2xl p-8 shadow-lg border border-gray-100 hover:shadow-xl transition-shadow duration-300">
            <div className="bg-green-100 p-4 rounded-2xl w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <Shield className="h-10 w-10 text-green-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Secure & Anonymous</h3>
            <p className="text-gray-600 leading-relaxed">
              Military-grade encryption ensures your votes are completely secure and anonymous. 
              Your privacy is our top priority.
            </p>
          </div>
          
          <div className="text-center bg-white rounded-2xl p-8 shadow-lg border border-gray-100 hover:shadow-xl transition-shadow duration-300">
            <div className="bg-purple-100 p-4 rounded-2xl w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <Users className="h-10 w-10 text-purple-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">User-Friendly</h3>
            <p className="text-gray-600 leading-relaxed">
              Intuitive design makes voting simple for everyone. No technical knowledge required - 
              just enter your ID and vote!
            </p>
          </div>
          
          <div className="text-center bg-white rounded-2xl p-8 shadow-lg border border-gray-100 hover:shadow-xl transition-shadow duration-300">
            <div className="bg-orange-100 p-4 rounded-2xl w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <BarChart className="h-10 w-10 text-orange-600" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-4">Real-time Results</h3>
            <p className="text-gray-600 leading-relaxed">
              Instant vote counting with transparent result tracking. 
              See democracy in action with live updates.
            </p>
          </div>
        </div>

        {/* How to Vote Section */}
        <div className="bg-gradient-to-r from-gray-50 to-blue-50 rounded-3xl p-12 mb-16">
          <h3 className="text-3xl font-bold text-gray-900 mb-8 text-center">How to Vote</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4 text-lg font-bold shadow-lg">
                1
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Get Your Voting ID</h4>
              <p className="text-sm text-gray-700">Receive your unique Voting ID from your school administration</p>
            </div>
            <div className="text-center">
              <div className="bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4 text-lg font-bold shadow-lg">
                2
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Review Candidates</h4>
              <p className="text-sm text-gray-700">Carefully review all candidates and their qualifications for each position</p>
            </div>
            <div className="text-center">
              <div className="bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4 text-lg font-bold shadow-lg">
                3
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Make Your Choice</h4>
              <p className="text-sm text-gray-700">Select one candidate per position based on your preferences</p>
            </div>
            <div className="text-center">
              <div className="bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4 text-lg font-bold shadow-lg">
                4
              </div>
              <h4 className="font-semibold text-gray-900 mb-2">Submit Securely</h4>
              <p className="text-sm text-gray-700">Your votes are encrypted and submitted securely to the system</p>
            </div>
          </div>
        </div>

        {/* About TVET Section */}
        <div className="text-center bg-white rounded-3xl p-12 shadow-lg border border-gray-100">
          <h3 className="text-3xl font-bold text-gray-900 mb-6">Empowering TVET Education</h3>
          <p className="text-lg text-gray-600 max-w-4xl mx-auto leading-relaxed">
            Technical and Vocational Education and Training (TVET) is the backbone of skilled workforce development. 
            Our platform ensures that every voice in the TVET community is heard, fostering democratic participation 
            and transparent governance in educational institutions across the region.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center space-x-3 mb-6">
              <div className="bg-blue-600 p-3 rounded-xl">
                <Vote className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold">PRAMTECH VOTIFY</h3>
                <p className="text-sm text-gray-400">TVET Voting Platform</p>
              </div>
            </div>
            
            <div className="border-t border-gray-700 pt-8">
              <p className="text-gray-300 text-lg leading-relaxed">
                This platform was built by the <span className="font-semibold text-blue-400">ICT Department</span> of 
                <br />
                <span className="font-bold text-white">Prampram Technical Institute</span>
              </p>
              <p className="text-gray-400 text-sm mt-4">
                © 2025 PRAMTECH VOTIFY. Empowering democracy in TVET education.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}