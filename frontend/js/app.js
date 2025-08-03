/**
 * PramtechVotify - Main JavaScript Application
 * Handles all frontend functionality for the voting system
 */

// Global variables
let currentSession = null;
let selectedCandidate = null;
let adminToken = null;
let resultsChart = null;

// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';
const JAVA_API_BASE_URL = 'http://localhost:8080/api/v2';

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    console.log('PramtechVotify initialized');
    
    // Set up event listeners
    setupEventListeners();
    
    // Check for stored admin token
    checkAdminAuth();
    
    // Show home page by default
    showHome();
});

/**
 * Set up all event listeners
 */
function setupEventListeners() {
    // Admin login form
    const adminLoginForm = document.getElementById('adminLoginForm');
    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', handleAdminLogin);
    }
    
    // Create session form
    const createSessionForm = document.getElementById('createSessionForm');
    if (createSessionForm) {
        createSessionForm.addEventListener('submit', handleCreateSession);
    }
    
    // Add candidate form
    const addCandidateForm = document.getElementById('addCandidateForm');
    if (addCandidateForm) {
        addCandidateForm.addEventListener('submit', handleAddCandidate);
    }
    
    // Session code input
    const sessionCodeInput = document.getElementById('sessionCode');
    if (sessionCodeInput) {
        sessionCodeInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                validateSession();
            }
        });
    }
}

/**
 * Navigation functions
 */
function showHome() {
    hideAllPages();
    document.getElementById('homePage').style.display = 'block';
    updateActiveNav('home');
}

function showVote() {
    hideAllPages();
    document.getElementById('votingPage').style.display = 'block';
    updateActiveNav('vote');
    resetVotingForm();
}

function showResults() {
    hideAllPages();
    document.getElementById('resultsPage').style.display = 'block';
    updateActiveNav('results');
    loadSessionsForResults();
}

function showAdminLogin() {
    hideAllPages();
    document.getElementById('adminLoginPage').style.display = 'block';
    updateActiveNav('admin');
}

function showAdminDashboard() {
    hideAllPages();
    document.getElementById('adminDashboard').style.display = 'block';
    updateActiveNav('admin');
    loadAdminStats();
    loadSessionsForAdmin();
}

function hideAllPages() {
    const pages = ['homePage', 'votingPage', 'resultsPage', 'adminLoginPage', 'adminDashboard'];
    pages.forEach(pageId => {
        const page = document.getElementById(pageId);
        if (page) page.style.display = 'none';
    });
}

function updateActiveNav(activePage) {
    // Remove active class from all nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Add active class to current page
    const activeLink = document.querySelector(`[onclick="show${activePage.charAt(0).toUpperCase() + activePage.slice(1)}()"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
}

/**
 * Voting functionality
 */
function validateSession() {
    const sessionCode = document.getElementById('sessionCode').value.trim();
    
    if (!sessionCode) {
        showToast('Please enter a session code', 'error');
        return;
    }
    
    showLoading(true);
    
    fetch(`${API_BASE_URL}/sessions/${sessionCode}`)
        .then(response => response.json())
        .then(data => {
            showLoading(false);
            
            if (data.error) {
                showToast(data.error, 'error');
                return;
            }
            
            currentSession = data;
            loadCandidates(sessionCode);
        })
        .catch(error => {
            showLoading(false);
            console.error('Error validating session:', error);
            showToast('Failed to validate session. Please try again.', 'error');
        });
}

function loadCandidates(sessionCode) {
    showLoading(true);
    
    fetch(`${API_BASE_URL}/sessions/${sessionCode}/candidates`)
        .then(response => response.json())
        .then(candidates => {
            showLoading(false);
            
            if (candidates.error) {
                showToast(candidates.error, 'error');
                return;
            }
            
            displayCandidates(candidates);
            showCandidatesSection();
        })
        .catch(error => {
            showLoading(false);
            console.error('Error loading candidates:', error);
            showToast('Failed to load candidates. Please try again.', 'error');
        });
}

function displayCandidates(candidates) {
    const candidatesList = document.getElementById('candidatesList');
    const sessionName = document.getElementById('sessionName');
    const sessionDescription = document.getElementById('sessionDescription');
    
    // Update session info
    sessionName.textContent = currentSession.session_name;
    sessionDescription.textContent = currentSession.description || 'Select your preferred candidate below.';
    
    // Group candidates by position
    const candidatesByPosition = {};
    candidates.forEach(candidate => {
        if (!candidatesByPosition[candidate.position]) {
            candidatesByPosition[candidate.position] = [];
        }
        candidatesByPosition[candidate.position].push(candidate);
    });
    
    // Generate HTML for each position
    let html = '';
    Object.keys(candidatesByPosition).forEach(position => {
        html += `<div class="col-12 mb-4">
            <h5 class="text-primary mb-3">${position}</h5>
            <div class="row g-3">`;
        
        candidatesByPosition[position].forEach(candidate => {
            html += `
                <div class="col-md-6 col-lg-4">
                    <div class="card candidate-card" onclick="selectCandidate(${candidate.id})" data-candidate-id="${candidate.id}">
                        <div class="card-body text-center">
                            <img src="${candidate.image_url || '/images/default-avatar.jpg'}" 
                                 alt="${candidate.name}" 
                                 class="candidate-image mb-3"
                                 onerror="this.src='/images/default-avatar.jpg'">
                            <div class="candidate-info">
                                <div class="candidate-name">${candidate.name}</div>
                                <div class="candidate-position">${candidate.position}</div>
                                <div class="candidate-course">${candidate.course || ''}</div>
                            </div>
                        </div>
                    </div>
                </div>`;
        });
        
        html += `</div></div>`;
    });
    
    candidatesList.innerHTML = html;
}

function selectCandidate(candidateId) {
    // Remove previous selection
    document.querySelectorAll('.candidate-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    // Add selection to clicked card
    const selectedCard = document.querySelector(`[data-candidate-id="${candidateId}"]`);
    if (selectedCard) {
        selectedCard.classList.add('selected');
    }
    
    selectedCandidate = candidateId;
    document.getElementById('submitVoteBtn').disabled = false;
}

function submitVote() {
    if (!selectedCandidate || !currentSession) {
        showToast('Please select a candidate first', 'error');
        return;
    }
    
    const submitBtn = document.getElementById('submitVoteBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Submitting...';
    
    fetch(`${API_BASE_URL}/sessions/${currentSession.session_code}/vote`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            candidate_id: selectedCandidate
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showToast(data.error, 'error');
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-paper-plane me-2"></i>Submit Vote';
            return;
        }
        
        showToast('Vote submitted successfully!', 'success');
        setTimeout(() => {
            showHome();
        }, 2000);
    })
    .catch(error => {
        console.error('Error submitting vote:', error);
        showToast('Failed to submit vote. Please try again.', 'error');
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-paper-plane me-2"></i>Submit Vote';
    });
}

function resetVotingForm() {
    currentSession = null;
    selectedCandidate = null;
    document.getElementById('sessionCode').value = '';
    document.getElementById('submitVoteBtn').disabled = true;
    document.getElementById('sessionCodeSection').style.display = 'block';
    document.getElementById('candidatesSection').style.display = 'none';
}

function showCandidatesSection() {
    document.getElementById('sessionCodeSection').style.display = 'none';
    document.getElementById('candidatesSection').style.display = 'block';
}

function showLoading(show) {
    const loadingSection = document.getElementById('loadingSection');
    const sessionCodeSection = document.getElementById('sessionCodeSection');
    const candidatesSection = document.getElementById('candidatesSection');
    
    if (show) {
        loadingSection.style.display = 'block';
        sessionCodeSection.style.display = 'none';
        candidatesSection.style.display = 'none';
    } else {
        loadingSection.style.display = 'none';
    }
}

/**
 * Results functionality
 */
function loadSessionsForResults() {
    fetch(`${API_BASE_URL}/sessions`)
        .then(response => response.json())
        .then(sessions => {
            const select = document.getElementById('resultsSessionCode');
            select.innerHTML = '<option value="">Choose a session...</option>';
            
            sessions.forEach(session => {
                const option = document.createElement('option');
                option.value = session.session_code;
                option.textContent = session.session_name;
                select.appendChild(option);
            });
        })
        .catch(error => {
            console.error('Error loading sessions:', error);
            showToast('Failed to load sessions', 'error');
        });
}

function loadAllResults() {
    const sessionCode = document.getElementById('resultsSessionCode').value;
    
    if (!sessionCode) {
        // Hide all displays
        document.getElementById('resultsDisplay').style.display = 'none';
        document.getElementById('noResultsMessage').style.display = 'block';
        document.getElementById('positionResultsDisplay').style.display = 'none';
        document.getElementById('noPositionResultsMessage').style.display = 'block';
        document.getElementById('voterAnalyticsDisplay').style.display = 'none';
        return;
    }
    
    // Load overview results
    loadResults();
    
    // Load position-based results
    loadPositionResults();
    
    // Load voter analytics
    loadVoterAnalytics();
}

function loadResults() {
    const sessionCode = document.getElementById('resultsSessionCode').value;
    
    if (!sessionCode) {
        document.getElementById('resultsDisplay').style.display = 'none';
        document.getElementById('noResultsMessage').style.display = 'block';
        return;
    }
    
    fetch(`${API_BASE_URL}/sessions/${sessionCode}/results`)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, 'error');
                return;
            }
            
            displayResults(data);
        })
        .catch(error => {
            console.error('Error loading results:', error);
            showToast('Failed to load results', 'error');
        });
}

function displayResults(data) {
    const resultsDisplay = document.getElementById('resultsDisplay');
    const noResultsMessage = document.getElementById('noResultsMessage');
    const resultsList = document.getElementById('resultsList');
    
    if (!data.results || data.results.length === 0) {
        resultsDisplay.style.display = 'none';
        noResultsMessage.style.display = 'block';
        return;
    }
    
    resultsDisplay.style.display = 'block';
    noResultsMessage.style.display = 'none';
    
    // Update results list
    let resultsHtml = '<h5 class="mb-3">Vote Counts</h5>';
    data.results.forEach(result => {
        resultsHtml += `
            <div class="card mb-2">
                <div class="card-body p-3">
                    <div class="d-flex justify-content-between align-items-center">
                        <div>
                            <h6 class="mb-1">${result.name}</h6>
                            <small class="text-muted">${result.position}</small>
                        </div>
                        <span class="badge bg-primary">${result.vote_count}</span>
                    </div>
                </div>
            </div>`;
    });
    resultsList.innerHTML = resultsHtml;
    
    // Update chart
    updateResultsChart(data.results);
}

// New function to load position-based results
function loadPositionResults() {
    const sessionCode = document.getElementById('resultsSessionCode').value;
    
    if (!sessionCode) {
        document.getElementById('positionResultsDisplay').style.display = 'none';
        document.getElementById('noPositionResultsMessage').style.display = 'block';
        return;
    }
    
    fetch(`${API_BASE_URL}/results/${sessionCode}/positions`)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, 'error');
                return;
            }
            
            displayPositionResults(data);
        })
        .catch(error => {
            console.error('Error loading position results:', error);
            showToast('Failed to load position results', 'error');
        });
}

function displayPositionResults(data) {
    const positionResultsDisplay = document.getElementById('positionResultsDisplay');
    const noPositionResultsMessage = document.getElementById('noPositionResultsMessage');
    const positionResultsList = document.getElementById('positionResultsList');
    
    if (!data.positions || Object.keys(data.positions).length === 0) {
        positionResultsDisplay.style.display = 'none';
        noPositionResultsMessage.style.display = 'block';
        return;
    }
    
    positionResultsDisplay.style.display = 'block';
    noPositionResultsMessage.style.display = 'none';
    
    let resultsHtml = '<h5 class="mb-3">Position-Based Rankings</h5>';
    
    // Group by position and show rankings
    Object.entries(data.positions).forEach(([position, positionData]) => {
        resultsHtml += `
            <div class="card mb-4">
                <div class="card-header">
                    <h6 class="mb-0">
                        <i class="fas fa-trophy me-2"></i>
                        ${position} (${positionData.total_votes} total votes)
                    </h6>
                </div>
                <div class="card-body">
                    <div class="row">
                        ${positionData.candidates.map((candidate, index) => {
                            const rankClass = candidate.rank === 1 ? 'text-warning' : 
                                            candidate.rank === 2 ? 'text-secondary' : 
                                            candidate.rank === 3 ? 'text-bronze' : 'text-muted';
                            const rankIcon = candidate.rank === 1 ? '🥇' : 
                                           candidate.rank === 2 ? '🥈' : 
                                           candidate.rank === 3 ? '🥉' : `#${candidate.rank}`;
                            
                            return `
                                <div class="col-md-6 col-lg-4 mb-3">
                                    <div class="card h-100 ${candidate.rank === 1 ? 'border-warning' : ''}">
                                        <div class="card-body text-center">
                                            <div class="mb-2">
                                                <span class="badge ${rankClass} fs-6">${rankIcon}</span>
                                            </div>
                                            <h6 class="card-title">${candidate.candidate_name}</h6>
                                            <p class="card-text text-muted small">${candidate.description || 'No description'}</p>
                                            <div class="d-flex justify-content-between align-items-center">
                                                <span class="badge bg-primary">${candidate.vote_count} votes</span>
                                                <button class="btn btn-sm btn-outline-info" onclick="showCandidateDetails('${data.session.session_code}', ${candidate.candidate_id})">
                                                    <i class="fas fa-chart-line"></i> Details
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>
        `;
    });
    
    positionResultsList.innerHTML = resultsHtml;
}

// New function to show candidate details
function showCandidateDetails(sessionCode, candidateId) {
    fetch(`${API_BASE_URL}/results/${sessionCode}/candidates/${candidateId}`)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, 'error');
                return;
            }
            
            displayCandidateDetails(data);
        })
        .catch(error => {
            console.error('Error loading candidate details:', error);
            showToast('Failed to load candidate details', 'error');
        });
}

function displayCandidateDetails(data) {
    const modal = document.getElementById('candidateDetailsModal');
    const modalTitle = document.getElementById('candidateDetailsModalTitle');
    const modalBody = document.getElementById('candidateDetailsModalBody');
    
    modalTitle.textContent = `${data.candidate.name} - ${data.candidate.position}`;
    
    const voteStats = data.vote_stats;
    const percentage = voteStats.percentage_of_position_votes;
    
    modalBody.innerHTML = `
        <div class="row">
            <div class="col-md-6">
                <div class="card">
                    <div class="card-header">
                        <h6 class="mb-0">Vote Statistics</h6>
                    </div>
                    <div class="card-body">
                        <div class="row text-center">
                            <div class="col-4">
                                <div class="display-6 text-primary">${voteStats.vote_count}</div>
                                <small class="text-muted">Total Votes</small>
                            </div>
                            <div class="col-4">
                                <div class="display-6 text-success">#${voteStats.rank}</div>
                                <small class="text-muted">Rank</small>
                            </div>
                            <div class="col-4">
                                <div class="display-6 text-info">${percentage}%</div>
                                <small class="text-muted">Share</small>
                            </div>
                        </div>
                        <div class="mt-3">
                            <div class="progress">
                                <div class="progress-bar" role="progressbar" style="width: ${percentage}%" 
                                     aria-valuenow="${percentage}" aria-valuemin="0" aria-valuemax="100">
                                    ${percentage}%
                                </div>
                            </div>
                            <small class="text-muted">Percentage of position votes</small>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-6">
                <div class="card">
                    <div class="card-header">
                        <h6 class="mb-0">Recent Votes</h6>
                    </div>
                    <div class="card-body" style="max-height: 200px; overflow-y: auto;">
                        ${data.recent_votes.map(vote => `
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <div>
                                    <small class="text-muted">${new Date(vote.created_at).toLocaleString()}</small>
                                    <br>
                                    <small class="text-muted">${vote.voter_ip}</small>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>
        <div class="row mt-3">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <h6 class="mb-0">Vote Trend (Last 24 Hours)</h6>
                    </div>
                    <div class="card-body">
                        <canvas id="candidateTrendChart" width="400" height="200"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Show modal
    const bootstrapModal = new bootstrap.Modal(modal);
    bootstrapModal.show();
    
    // Create trend chart
    setTimeout(() => {
        createCandidateTrendChart(data.vote_trend);
    }, 100);
}

function createCandidateTrendChart(trendData) {
    const ctx = document.getElementById('candidateTrendChart').getContext('2d');
    
    const labels = trendData.map(d => d.hour);
    const data = trendData.map(d => d.vote_count);
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Votes',
                data: data,
                borderColor: 'rgb(75, 192, 192)',
                backgroundColor: 'rgba(75, 192, 192, 0.2)',
                tension: 0.1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// New function to load voter analytics
function loadVoterAnalytics() {
    const sessionCode = document.getElementById('resultsSessionCode').value;
    
    if (!sessionCode) {
        document.getElementById('voterAnalyticsDisplay').style.display = 'none';
        return;
    }
    
    fetch(`${API_BASE_URL}/results/${sessionCode}/voters`)
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                showToast(data.error, 'error');
                return;
            }
            
            displayVoterAnalytics(data);
        })
        .catch(error => {
            console.error('Error loading voter analytics:', error);
            showToast('Failed to load voter analytics', 'error');
        });
}

function displayVoterAnalytics(data) {
    const voterAnalyticsDisplay = document.getElementById('voterAnalyticsDisplay');
    const voterStatsList = document.getElementById('voterStatsList');
    
    voterAnalyticsDisplay.style.display = 'block';
    
    const stats = data.voter_stats;
    
    voterStatsList.innerHTML = `
        <div class="row">
            <div class="col-md-4">
                <div class="card text-center">
                    <div class="card-body">
                        <div class="display-6 text-primary">${stats.unique_voters}</div>
                        <small class="text-muted">Unique Voters</small>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card text-center">
                    <div class="card-body">
                        <div class="display-6 text-success">${stats.total_votes}</div>
                        <small class="text-muted">Total Votes</small>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card text-center">
                    <div class="card-body">
                        <div class="display-6 text-info">${stats.average_votes_per_voter}</div>
                        <small class="text-muted">Avg Votes/Voter</small>
                    </div>
                </div>
            </div>
        </div>
        <div class="row mt-3">
            <div class="col-12">
                <div class="card">
                    <div class="card-header">
                        <h6 class="mb-0">Voting Activity (Last 24 Hours)</h6>
                    </div>
                    <div class="card-body">
                        <canvas id="voterActivityChart" width="400" height="200"></canvas>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Create activity chart
    setTimeout(() => {
        createVoterActivityChart(data.hourly_votes);
    }, 100);
}

function createVoterActivityChart(hourlyData) {
    const ctx = document.getElementById('voterActivityChart').getContext('2d');
    
    const labels = hourlyData.map(d => d.hour);
    const data = hourlyData.map(d => d.vote_count);
    
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Votes',
                data: data,
                backgroundColor: 'rgba(54, 162, 235, 0.8)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

/**
 * Admin functionality
 */
function handleAdminLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('adminUsername').value;
    const password = document.getElementById('adminPassword').value;
    
    if (!username || !password) {
        showToast('Please enter both username and password', 'error');
        return;
    }
    
    fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            username: username,
            password: password
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showToast(data.error, 'error');
            return;
        }
        
        adminToken = data.access_token;
        localStorage.setItem('adminToken', adminToken);
        showToast('Login successful!', 'success');
        showAdminDashboard();
    })
    .catch(error => {
        console.error('Error during login:', error);
        showToast('Login failed. Please try again.', 'error');
    });
}

function checkAdminAuth() {
    const token = localStorage.getItem('adminToken');
    if (token) {
        adminToken = token;
        // Could validate token here if needed
    }
}

function adminLogout() {
    adminToken = null;
    localStorage.removeItem('adminToken');
    showToast('Logged out successfully', 'success');
    showHome();
}

function loadAdminStats() {
    if (!adminToken) return;
    
    fetch(`${API_BASE_URL}/admin/stats`, {
        headers: {
            'Authorization': `Bearer ${adminToken}`
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showToast(data.error, 'error');
            return;
        }
        
        document.getElementById('totalSessions').textContent = data.total_sessions;
        document.getElementById('activeSessions').textContent = data.active_sessions;
        document.getElementById('totalCandidates').textContent = data.total_candidates;
        document.getElementById('totalVotes').textContent = data.total_votes;
    })
    .catch(error => {
        console.error('Error loading admin stats:', error);
        showToast('Failed to load admin statistics', 'error');
    });
}

function loadSessionsForAdmin() {
    fetch(`${API_BASE_URL}/sessions`)
        .then(response => response.json())
        .then(sessions => {
            const select = document.getElementById('candidateSessionCode');
            select.innerHTML = '<option value="">Select session...</option>';
            
            sessions.forEach(session => {
                const option = document.createElement('option');
                option.value = session.session_code;
                option.textContent = session.session_name;
                select.appendChild(option);
            });
        })
        .catch(error => {
            console.error('Error loading sessions for admin:', error);
        });
}

function handleCreateSession(event) {
    event.preventDefault();
    
    if (!adminToken) {
        showToast('Please login as admin first', 'error');
        return;
    }
    
    const sessionCode = document.getElementById('newSessionCode').value.trim();
    const sessionName = document.getElementById('newSessionName').value.trim();
    const description = document.getElementById('newSessionDescription').value.trim();
    
    if (!sessionCode || !sessionName) {
        showToast('Please fill in all required fields', 'error');
        return;
    }
    
    fetch(`${API_BASE_URL}/admin/sessions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({
            session_code: sessionCode,
            session_name: sessionName,
            description: description
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showToast(data.error, 'error');
            return;
        }
        
        showToast('Session created successfully!', 'success');
        document.getElementById('createSessionForm').reset();
        loadAdminStats();
        loadSessionsForAdmin();
    })
    .catch(error => {
        console.error('Error creating session:', error);
        showToast('Failed to create session', 'error');
    });
}

function handleAddCandidate(event) {
    event.preventDefault();
    
    if (!adminToken) {
        showToast('Please login as admin first', 'error');
        return;
    }
    
    const sessionCode = document.getElementById('candidateSessionCode').value;
    const name = document.getElementById('candidateName').value.trim();
    const position = document.getElementById('candidatePosition').value.trim();
    const course = document.getElementById('candidateCourse').value.trim();
    
    if (!sessionCode || !name || !position) {
        showToast('Please fill in all required fields', 'error');
        return;
    }
    
    fetch(`${API_BASE_URL}/admin/candidates`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({
            session_code: sessionCode,
            name: name,
            position: position,
            course: course
        })
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showToast(data.error, 'error');
            return;
        }
        
        showToast('Candidate added successfully!', 'success');
        document.getElementById('addCandidateForm').reset();
        loadAdminStats();
    })
    .catch(error => {
        console.error('Error adding candidate:', error);
        showToast('Failed to add candidate', 'error');
    });
}

/**
 * Utility functions
 */
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');
    
    // Set title and message
    toastTitle.textContent = type.charAt(0).toUpperCase() + type.slice(1);
    toastMessage.textContent = message;
    
    // Set toast type
    toast.className = `toast ${type === 'error' ? 'bg-danger text-white' : type === 'success' ? 'bg-success text-white' : ''}`;
    
    // Show toast
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
}

// Export functions for global access
window.showHome = showHome;
window.showVote = showVote;
window.showResults = showResults;
window.showAdminLogin = showAdminLogin;
window.validateSession = validateSession;
window.selectCandidate = selectCandidate;
window.submitVote = submitVote;
window.loadResults = loadResults;
window.adminLogout = adminLogout; 