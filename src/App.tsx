import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { VotingLanding } from './pages/VotingLanding'
import { VotingInterface } from './pages/VotingInterface'
import { ThankYou } from './pages/ThankYou'
import { AdminLogin } from './pages/AdminLogin'
import { AdminDashboard } from './pages/AdminDashboard'
import { CandidateManagement } from './pages/CandidateManagement'

function App() {
  return (
    <Router>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<VotingLanding />} />
        <Route path="/vote/:sessionCode" element={<VotingInterface />} />
        <Route path="/thank-you" element={<ThankYou />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        
        {/* Protected Admin Routes */}
        <Route path="/admin" element={<Layout />}>
          <Route index element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="candidates" element={
            <ProtectedRoute>
              <CandidateManagement />
            </ProtectedRoute>
          } />
        </Route>
      </Routes>
    </Router>
  )
}

export default App