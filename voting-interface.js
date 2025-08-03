// Voting Interface JavaScript
let currentSession = null;
let sessionData = null;
let candidatesByPosition = {};
let positions = [];
let currentPositionIndex = 0;
let selectedCandidates = {};

// Initialize voting interface
document.addEventListener('DOMContentLoaded', function() {
    // Check if there's a voting ID in URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const votingId = urlParams.get('voting_id');
    
    if (votingId) {
        document.getElementById('voting-id').value = votingId;
        startVoting();
    }
    
    // Handle voting ID form submission
    document.getElementById('voting-id-form').addEventListener('submit', function(e) {
        e.preventDefault();
        startVoting();
    });
});

async function startVoting() {
    const votingId = document.getElementById('voting-id').value.trim();
    
    if (!votingId) {
        showError('Please enter a voting ID');
        return;
    }
    
    try {
        // Validate voting session
        const sessionResponse = await fetch(`/api/sessions/${votingId}`);
        if (!sessionResponse.ok) {
            showError('Invalid voting ID. Please check and try again.');
            return;
        }
        
        sessionData = await sessionResponse.json();
        
        if (!sessionData.is_active) {
            showError('This voting session is not active. Please contact the administrator.');
            return;
        }
        
        // Load candidates
        const candidatesResponse = await fetch(`/api/sessions/${votingId}/candidates`);
        if (!candidatesResponse.ok) {
            showError('Error loading candidates. Please try again.');
            return;
        }
        
        const candidates = await candidatesResponse.json();
        
        if (candidates.length === 0) {
            showError('No candidates found for this voting session.');
            return;
        }
        
        // Group candidates by position
        candidatesByPosition = {};
        candidates.forEach(candidate => {
            if (!candidatesByPosition[candidate.position]) {
                candidatesByPosition[candidate.position] = [];
            }
            candidatesByPosition[candidate.position].push(candidate);
        });
        
        positions = Object.keys(candidatesByPosition);
        currentPositionIndex = 0;
        selectedCandidates = {};
        
        // Show voting interface
        showVotingInterface();
        loadCurrentPosition();
        
    } catch (error) {
        console.error('Error starting voting:', error);
        showError('Network error. Please check your connection and try again.');
    }
}

function showVotingInterface() {
    document.getElementById('voting-id-screen').style.display = 'none';
    document.getElementById('voting-interface').style.display = 'block';
    document.getElementById('error-screen').style.display = 'none';
    document.getElementById('thank-you-screen').style.display = 'none';
    
    // Update session info
    document.getElementById('session-name').textContent = sessionData.name;
    document.getElementById('current-voting-id').textContent = sessionData.code;
}

function loadCurrentPosition() {
    if (currentPositionIndex >= positions.length) {
        // All positions completed, submit votes
        submitVotes();
        return;
    }
    
    const currentPosition = positions[currentPositionIndex];
    const candidates = candidatesByPosition[currentPosition];
    
    // Update UI
    document.getElementById('current-position').textContent = currentPosition;
    document.getElementById('current-step').textContent = currentPositionIndex + 1;
    document.getElementById('total-steps').textContent = positions.length;
    
    // Update progress bar
    const progress = ((currentPositionIndex + 1) / positions.length) * 100;
    document.getElementById('voting-progress').style.width = progress + '%';
    
    // Show/hide navigation buttons
    document.getElementById('prev-btn').style.display = currentPositionIndex > 0 ? 'block' : 'none';
    
    const nextBtn = document.getElementById('next-btn');
    if (currentPositionIndex === positions.length - 1) {
        nextBtn.innerHTML = '<i class="fas fa-check me-2"></i>Submit Vote';
    } else {
        nextBtn.innerHTML = 'Next<i class="fas fa-arrow-right ms-2"></i>';
    }
    
    // Display candidates
    displayCandidates(candidates, currentPosition);
}

function displayCandidates(candidates, position) {
    const grid = document.getElementById('candidates-grid');
    
    grid.innerHTML = candidates.map(candidate => `
        <div class="col-md-6 col-lg-4 mb-3">
            <div class="card candidate-card ${selectedCandidates[position] === candidate.id ? 'selected' : ''}" 
                 onclick="selectCandidate(${candidate.id}, '${position}')">
                <div class="card-body text-center">
                    <img src="${candidate.image_url || 'https://via.placeholder.com/120'}" 
                         class="candidate-image mb-3" alt="${candidate.name}">
                    <h5 class="card-title">${candidate.name}</h5>
                    <p class="card-text text-muted">${candidate.course || 'N/A'}</p>
                    <p class="card-text small">${candidate.description || 'No description available'}</p>
                    ${selectedCandidates[position] === candidate.id ? 
                        '<div class="mt-2"><i class="fas fa-check-circle text-success fa-2x"></i></div>' : ''}
                </div>
            </div>
        </div>
    `).join('');
}

function selectCandidate(candidateId, position) {
    selectedCandidates[position] = candidateId;
    loadCurrentPosition(); // Refresh to show selection
}

function previousPosition() {
    if (currentPositionIndex > 0) {
        currentPositionIndex--;
        loadCurrentPosition();
    }
}

function nextPosition() {
    const currentPosition = positions[currentPositionIndex];
    
    // Check if a candidate is selected for current position
    if (!selectedCandidates[currentPosition]) {
        alert('Please select a candidate for ' + currentPosition + ' before proceeding.');
        return;
    }
    
    if (currentPositionIndex < positions.length - 1) {
        currentPositionIndex++;
        loadCurrentPosition();
    } else {
        // Last position, submit votes
        submitVotes();
    }
}

async function submitVotes() {
    try {
        // Submit each vote
        const votePromises = Object.entries(selectedCandidates).map(([position, candidateId]) => {
            return fetch(`/api/sessions/${sessionData.code}/vote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    candidate_id: candidateId
                })
            });
        });
        
        const responses = await Promise.all(votePromises);
        const allSuccessful = responses.every(response => response.ok);
        
        if (allSuccessful) {
            showThankYou();
        } else {
            showError('Error submitting votes. Please try again.');
        }
        
    } catch (error) {
        console.error('Error submitting votes:', error);
        showError('Network error while submitting votes. Please try again.');
    }
}

function showThankYou() {
    document.getElementById('voting-interface').style.display = 'none';
    document.getElementById('thank-you-screen').style.display = 'block';
    
    // Start countdown
    let countdown = 5;
    const countdownElement = document.getElementById('countdown');
    
    const timer = setInterval(() => {
        countdown--;
        countdownElement.textContent = countdown;
        
        if (countdown <= 0) {
            clearInterval(timer);
            resetVoting();
        }
    }, 1000);
}

function showError(message) {
    document.getElementById('voting-id-screen').style.display = 'none';
    document.getElementById('voting-interface').style.display = 'none';
    document.getElementById('thank-you-screen').style.display = 'none';
    document.getElementById('error-screen').style.display = 'block';
    
    document.getElementById('error-message').textContent = message;
}

function resetVoting() {
    // Reset all variables
    currentSession = null;
    sessionData = null;
    candidatesByPosition = {};
    positions = [];
    currentPositionIndex = 0;
    selectedCandidates = {};
    
    // Clear form
    document.getElementById('voting-id').value = '';
    
    // Show voting ID screen
    document.getElementById('voting-id-screen').style.display = 'block';
    document.getElementById('voting-interface').style.display = 'none';
    document.getElementById('error-screen').style.display = 'none';
    document.getElementById('thank-you-screen').style.display = 'none';
    
    // Focus on voting ID input
    document.getElementById('voting-id').focus();
}

// Keyboard navigation
document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        const activeElement = document.activeElement;
        if (activeElement.id === 'voting-id') {
            startVoting();
        }
    }
});

// Prevent form submission on Enter in voting ID input
document.getElementById('voting-id').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        startVoting();
    }
}); 