import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

interface AdminUser {
  email: string
  id: string
}

export function useAuth() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    
    // Get initial session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!mounted) return
      
      if (error) {
        // Handle invalid refresh token or other auth errors
        console.warn('Auth session error:', error.message)
        if (error.message.includes('refresh_token_not_found') || 
            error.message.includes('invalid_grant')) {
          // Clear any stored auth data and redirect to login
          localStorage.removeItem('supabase.auth.token')
        }
        setUser(null)
      } else if (session?.user) {
        setUser({
          email: session.user.email || '',
          id: session.user.id
        })
      } else {
        setUser(null)
      }
      setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return
      
      if (session?.user) {
        setUser({
          email: session.user.email || '',
          id: session.user.id
        })
      } else {
        setUser(null)
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    try {
      console.log('🔄 Attempting sign in...')
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (error) {
        console.error('Sign in error:', error)
        if (error.message.includes('Invalid login credentials')) {
          return { data, error: { ...error, message: 'Invalid email or password. Please check your credentials.' } }
        } else if (error.message.includes('network') || error.message.includes('timeout')) {
          return { data, error: { ...error, message: 'Network error. Please check your connection and try again.' } }
        }
      } else {
        console.log('✅ Sign in successful')
      }
      
      return { data, error }
    } catch (error) {
      console.error('Unexpected sign in error:', error)
      return { data: null, error: { message: 'An unexpected error occurred during sign in.' } }
    }
  }

  const signOut = async () => {
    try {
      console.log('🔄 Signing out...')
      const { error } = await supabase.auth.signOut()
      if (error) {
        console.error('Sign out error:', error)
      } else {
        console.log('✅ Sign out successful')
        // Clear any local storage
        localStorage.removeItem('supabase.auth.token')
      }
      return { error }
    } catch (error) {
      console.error('Unexpected sign out error:', error)
      return { error: { message: 'An unexpected error occurred during sign out.' } }
    }
  }

  const signUp = async (email: string, password: string) => {
    try {
      console.log('🔄 Attempting sign up...')
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      })
      
      if (error) {
        console.error('Sign up error:', error)
        if (error.message.includes('already registered')) {
          return { data, error: { ...error, message: 'An account with this email already exists.' } }
        } else if (error.message.includes('network') || error.message.includes('timeout')) {
          return { data, error: { ...error, message: 'Network error. Please check your connection and try again.' } }
        }
      } else {
        console.log('✅ Sign up successful')
      }
      
      return { data, error }
    } catch (error) {
      console.error('Unexpected sign up error:', error)
      return { data: null, error: { message: 'An unexpected error occurred during sign up.' } }
    }
  }

  return {
    user,
    loading,
    signIn,
    signOut,
    signUp,
  }
}