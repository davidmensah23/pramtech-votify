import React, { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CheckCircle, Vote, Users } from 'lucide-react'

export function ThankYou() {
  const navigate = useNavigate()
  const location = useLocation()
  const [countdown, setCountdown] = useState(5)
  
  // Get the session code from the state passed during navigation
  const sessionCode = location.state?.sessionCode

  useEffect(() => {
    // If no session code, redirect to landing page
    if (!sessionCode) {
      navigate('/')
      return
    }

    // Countdown timer
    const countdownInterval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownInterval)
          // Redirect back to the voting interface for the same session
          navigate(`/vote/${sessionCode}`)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(countdownInterval)
  }, [navigate, sessionCode])

  const handleNextVoter = () => {
    if (sessionCode) {
      navigate(`/vote/${sessionCode}`)
    } else {
      navigate('/')
    }
  }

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
                Session: {sessionCode} • Queue Voting Active
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}