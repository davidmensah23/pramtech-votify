# Vote Counting and Ranking System in Admin Portal

## How Vote Counting Works

### 1. Data Fetching (VoteStatsCard.tsx)
```typescript
const fetchCandidatesWithVotes = async () => {
  // Step 1: Get all candidates for the session
  const { data: candidatesData, error: candidatesError, count: candidateCount } = await supabase
    .from('candidates')
    .select('id, name, position, course, image_url, thumbnail_url', { count: 'exact' })
    .eq('session_code', sessionCode)
    .order('position')
    .range(0, 49999)

  // Step 2: Get ALL votes for the session with exact count
  const { data: allVotes, error: votesError, count: dbVoteCount } = await supabase
    .from('votes')
    .select('candidate_id, id, created_at', { count: 'exact' })
    .eq('session_code', sessionCode)
    .order('created_at', { ascending: false })
    .range(0, 49999)

  // Step 3: Manual vote counting by candidate_id
  const voteCountMap: Record<string, number> = {}
  if (allVotes) {
    for (const vote of allVotes) {
      if (voteCountMap[vote.candidate_id]) {
        voteCountMap[vote.candidate_id]++
      } else {
        voteCountMap[vote.candidate_id] = 1
      }
    }
  }

  // Step 4: Combine candidates with their vote counts
  const candidatesWithVotes: CandidateWithVotes[] = candidatesData.map(candidate => ({
    id: candidate.id,
    name: candidate.name,
    position: candidate.position,
    course: candidate.course,
    image_url: candidate.image_url,
    thumbnail_url: candidate.thumbnail_url,
    vote_count: voteCountMap[candidate.id] || 0  // Default to 0 if no votes
  }))
}
```

### 2. Grouping by Position
```typescript
// Group candidates by position
const candidatesByPosition = candidates.reduce((acc, candidate) => {
  if (!acc[candidate.position]) {
    acc[candidate.position] = []
  }
  acc[candidate.position].push(candidate)
  return acc
}, {} as Record<string, CandidateWithVotes[]>)

// Sort candidates within each position by vote count (highest first)
Object.keys(candidatesByPosition).forEach(position => {
  candidatesByPosition[position].sort((a, b) => b.vote_count - a.vote_count)
})
```

### 3. Ranking Display Logic
```typescript
{orderedPositions.map((position) => {
  const positionCandidates = candidatesByPosition[position]
  
  return (
    <div key={position}>
      <h4>{position}</h4>
      <div className="grid">
        {positionCandidates.map((candidate, index) => {
          const rank = index + 1  // 1st, 2nd, 3rd place
          const isLeading = rank === 1 && candidate.vote_count > 0
          const maxVotesInPosition = positionCandidates[0]?.vote_count || 0
          const votePercentage = maxVotesInPosition > 0 ? (candidate.vote_count / maxVotesInPosition) * 100 : 0

          return (
            <div className={isLeading ? 'leading-candidate' : 'regular-candidate'}>
              {/* Rank Badge */}
              <div className={getPositionColor(rank)}>
                {getPositionIcon(rank)}
                <span>{rank}{getRankSuffix(rank)} Place</span>
              </div>

              {/* Vote Count Display */}
              <div className="text-5xl font-bold">
                {candidate.vote_count?.toLocaleString() || '0'}
              </div>
              
              {/* Vote Description */}
              <div>
                {!candidate.vote_count || candidate.vote_count === 0 ? 'Awaiting votes' : 
                 candidate.vote_count === 1 ? '1 vote' : `${candidate.vote_count.toLocaleString()} votes`}
              </div>

              {/* Progress Bar */}
              <div className="progress-bar">
                <div style={{ width: `${votePercentage}%` }}></div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
})}
```

## Real-time Updates

### 1. Supabase Realtime Subscription
```typescript
useEffect(() => {
  // Set up real-time subscription for vote updates
  const subscription = supabase
    .channel(`vote_stats_${sessionCode}_${Date.now()}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'votes',
      filter: `session_code=eq.${sessionCode}`
    }, (payload) => {
      console.log('New vote received:', payload)
      fetchCandidatesWithVotes()  // Refresh data
    })
    .on('postgres_changes', {
      event: 'DELETE',
      schema: 'public',
      table: 'votes',
      filter: `session_code=eq.${sessionCode}`
    }, (payload) => {
      console.log('Vote deleted:', payload)
      fetchCandidatesWithVotes()  // Refresh data
    })
    .subscribe()

  // Also refresh every 5 seconds to ensure we have latest data
  const interval = setInterval(() => {
    fetchCandidatesWithVotes()
  }, 5000)

  return () => {
    subscription.unsubscribe()
    clearInterval(interval)
  }
}, [sessionCode])
```

## Ranking Logic

### 1. Position Icons and Colors
```typescript
const getPositionIcon = (rank: number) => {
  switch (rank) {
    case 1: return <Trophy className="h-4 w-4" />      // 🏆 Gold
    case 2: return <Medal className="h-4 w-4" />       // 🥈 Silver  
    case 3: return <Award className="h-4 w-4" />       // 🥉 Bronze
    default: return <Target className="h-4 w-4" />     // 🎯 Regular
  }
}

const getPositionColor = (rank: number) => {
  switch (rank) {
    case 1: return 'text-yellow-600 bg-yellow-100'     // Gold theme
    case 2: return 'text-gray-600 bg-gray-100'         // Silver theme
    case 3: return 'text-orange-600 bg-orange-100'     // Bronze theme
    default: return 'text-blue-600 bg-blue-100'        // Blue theme
  }
}
```

### 2. Leading Candidate Highlighting
```typescript
const isLeading = rank === 1 && candidate.vote_count > 0

// Special styling for leading candidates
className={isLeading
  ? 'bg-gradient-to-br from-yellow-50 to-orange-50 border-yellow-300 shadow-lg'
  : 'bg-gray-50 border-gray-200 hover:border-gray-300'
}

// Crown badge for leaders
{isLeading && (
  <div className="absolute -top-2 -right-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-2 py-1 rounded-full text-xs font-bold flex items-center space-x-1 animate-pulse">
    <span>👑</span>
    <span>Leading</span>
  </div>
)}
```

## Data Verification

### 1. Console Logging for Debugging
```typescript
console.log(`🗳️ [STATS] VOTES for ${sessionCode}:`)
console.log(`  • Database count: ${dbVoteCount}`)
console.log(`  • Fetched count: ${arrayLength}`)
console.log(`  • Count match: ${arrayLength === dbVoteCount ? '✅ PERFECT' : '❌ MISMATCH!'}`)

console.log(`👥 [STATS] CANDIDATE VOTE COUNTS for ${sessionCode}:`)
Object.entries(voteCountMap).forEach(([candidateId, count]) => {
  const candidate = candidatesData.find(c => c.id === candidateId)
  if (count > 0) {
    console.log(`  • ${candidate?.name || 'Unknown'}: ${count} votes`)
  }
})

// Special logging for high vote counts
if (votes > 100) {
  console.log(`🚨 [STATS] HIGH VOTE COUNT: ${candidate.name} = ${votes} votes`)
}
```

## Summary

The vote counting system:
1. **Fetches ALL votes** from database with `{ count: 'exact' }` and `.range(0, 49999)`
2. **Manually counts votes** by `candidate_id` to ensure accuracy
3. **Groups by position** and sorts by vote count (highest first)
4. **Assigns ranks** based on vote count within each position
5. **Updates in real-time** via Supabase subscriptions + 5-second intervals
6. **Displays with visual hierarchy** - leaders get gold styling, crown badges, etc.
7. **Verifies data integrity** with extensive console logging

This ensures that if Darko Godfred has 119 votes in the database, he shows exactly 119 votes in the admin portal! 🎯