export interface VotingSession {
  id: string
  session_code: string
  session_name: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Candidate {
  id: string
  name: string
  position: string
  course: string
  image_url: string | null
  thumbnail_url?: string | null
  created_at: string
}

export interface CandidateSession {
  id: string
  candidate_id: string
  session_code: string
  created_at: string
}

export interface CandidateWithSessions extends Candidate {
  sessions: string[]
}

export interface Vote {
  id: string
  session_code: string
  candidate_id: string
  position: string
  created_at: string
}

export interface VoteCount {
  candidate_id: string
  candidate_name: string
  position: string
  course: string
  image_url: string | null
  vote_count: number
}