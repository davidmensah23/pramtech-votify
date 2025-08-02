import React, { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { Vote, Mail, Lock, AlertCircle, Info, UserPlus } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export function AdminLogin() {
  const { user, signIn, signUp } = useAuth()
  const [email, setEmail] = useState('admin@pramtech.com')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)

  useEffect(() => {
    // Pre-fill the admin credentials
    setEmail('admin@pramtech.com')
    setPassword('admin123')
  }, [])

  if (user) {
    return <Navigate to="/admin" replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      let result
      if (isSignUp) {
        result = await signUp(email, password)
        if (!result.error) {
          // After successful signup, try to sign in
          result = await signIn(email, password)
        }
      } else {
        result = await signIn(email, password)
        
        // If sign in fails with user not found, try to create the account
        if (result.error && result.error.message.includes('Invalid login credentials')) {
          setError('Admin account not found. Creating admin account...')
          const signUpResult = await signUp(email, password)
          if (!signUpResult.error) {
            // Try to sign in again after creating account
            result = await signIn(email, password)
          } else {
            result = signUpResult
          }
        }
      }
      
      if (result.error) {
        setError(result.error.message)
      }
    } catch (err) {
      setError('An unexpected error occurred')
    }
    
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-blue-600 p-4 rounded-2xl shadow-lg">
              <Vote className="h-12 w-12 text-white" />
            </div>
          </div>
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-gray-900">PRAMTECH VOTIFY</h1>
            <p className="text-blue-600 font-medium">Admin Portal</p>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Welcome Back
          </h2>
          <p className="text-gray-600">
            Sign in to manage voting sessions and candidates
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="bg-white p-8 rounded-2xl shadow-xl space-y-6">
            {/* Admin Credentials Info */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-start space-x-2">
                <Info className="h-5 w-5 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-700">
                  <p className="font-medium mb-1">Admin Credentials:</p>
                  <p>Email: admin@pramtech.com</p>
                  <p>Password: admin123</p>
                  <p className="text-xs mt-1 text-blue-600">
                    Account will be created automatically if it doesn't exist
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center space-x-2 text-red-700">
                <AlertCircle className="h-5 w-5" />
                <span className="text-sm">{error}</span>
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="admin@pramtech.com"
                  />
                </div>
              </div>
              
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="admin123"
                  />
                </div>
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <div className="flex items-center space-x-2">
                  {isSignUp ? <UserPlus className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                  <span>{isSignUp ? 'Create Admin Account' : 'Sign In to Admin Portal'}</span>
                </div>
              )}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-sm text-blue-600 hover:text-blue-700 transition-colors"
              >
                {isSignUp ? 'Already have an account? Sign in' : 'Need to create admin account?'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}