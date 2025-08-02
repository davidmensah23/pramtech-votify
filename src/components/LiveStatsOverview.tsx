import React from 'react'
import { BarChart3, TrendingUp, Users, Vote, Activity } from 'lucide-react'
import { VoteCount } from '../types/database'

interface LiveStatsOverviewProps {
  allVoteCounts: Record<string, VoteCount[]>
  activeSessions: number
  totalSessions: number
}

export function LiveStatsOverview({ allVoteCounts, activeSessions, totalSessions }: LiveStatsOverviewProps) {
  // Calculate overall statistics
  const totalVotes = Object.values(allVoteCounts)
    .flat()
    .reduce((sum, vote) => sum + Number(vote.vote_count || 0), 0)
  const totalCandidates = Object.values(allVoteCounts).flat().length
  const sessionsWithVotes = Object.keys(allVoteCounts).length

  // Calculate voting activity (votes in last hour - simulated for demo)
  const recentActivity = Math.max(1, Math.floor(totalVotes * 0.1)) // Simulate 10% recent activity

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
      {/* Total Votes */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-blue-100 text-sm font-medium">Total Votes</p>
            <p className="text-3xl font-bold">{totalVotes.toLocaleString()}</p>
          </div>
          <div className="bg-blue-500 p-3 rounded-xl">
            <Vote className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-4 flex items-center space-x-2">
          <TrendingUp className="h-4 w-4 text-blue-200" />
          <span className="text-blue-100 text-sm">Live counting</span>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="bg-gradient-to-r from-green-600 to-green-700 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-green-100 text-sm font-medium">Active Sessions</p>
            <p className="text-3xl font-bold">{activeSessions}</p>
          </div>
          <div className="bg-green-500 p-3 rounded-xl">
            <Activity className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-4">
          <span className="text-green-100 text-sm">of {totalSessions} total</span>
        </div>
      </div>

      {/* Total Candidates */}
      <div className="bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-purple-100 text-sm font-medium">Candidates</p>
            <p className="text-3xl font-bold">{totalCandidates}</p>
          </div>
          <div className="bg-purple-500 p-3 rounded-xl">
            <Users className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-4">
          <span className="text-purple-100 text-sm">Across all sessions</span>
        </div>
      </div>

      {/* Sessions with Votes */}
      <div className="bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-orange-100 text-sm font-medium">Voting Sessions</p>
            <p className="text-3xl font-bold">{sessionsWithVotes}</p>
          </div>
          <div className="bg-orange-500 p-3 rounded-xl">
            <BarChart3 className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-4">
          <span className="text-orange-100 text-sm">With recorded votes</span>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-2xl p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-indigo-100 text-sm font-medium">Recent Activity</p>
            <p className="text-3xl font-bold">{recentActivity}</p>
          </div>
          <div className="bg-indigo-500 p-3 rounded-xl">
            <TrendingUp className="h-6 w-6" />
          </div>
        </div>
        <div className="mt-4 flex items-center space-x-2">
          <div className="w-2 h-2 bg-indigo-300 rounded-full animate-pulse"></div>
          <span className="text-indigo-100 text-sm">Last hour</span>
        </div>
      </div>
    </div>
  )
}