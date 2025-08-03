// Admin Dashboard JavaScript
let currentSession = null;
let adminToken = localStorage.getItem('adminToken');
let adminInfo = JSON.parse(localStorage.getItem('adminInfo') || '{}');

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    if (!adminToken) {
        window.location.href = 'admin-login.html';
        return;
    }
    
    loadDashboard();
    setInterval(loadDashboard, 30000); // Refresh every 30 seconds
});

// Navigation functions
function showSection(section) {
    // Hide all sections
    document.getElementById('dashboard-section').style.display = 'none';
    document.getElementById('sessions-section').style.display = 'none';
    document.getElementById('candidates-section').style.display = 'none';
    document.getElementById('results-section').style.display = 'none';
    
    // Show selected section
    document.getElementById(section + '-section').style.display = 'block';
    
    // Update navigation
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    event.target.classList.add('active');
    
    // Load section data
    switch(section) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'sessions':
            loadSessions();
            break;
        case 'candidates':
            loadCandidates();
            break;
        case 'results':
            loadResults();
            break;
    }
}

// Dashboard functions
async function loadDashboard() {
    try {
        const response = await fetch('/admin/stats', {
            headers: {
                'Authorization': `Bearer ${adminToken}`
            }
        });
        
        if (response.ok) {
            const stats = await response.json();
            updateDashboardStats(stats);
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

function updateDashboardStats(stats) {
    document.getElementById('total-sessions').textContent = stats.active_sessions || 0;
    document.getElementById('total-candidates').textContent = stats.total_candidates || 0;
    document.getElementById('total-votes').textContent = stats.total_votes || 0;
    document.getElementById('unique-voters').textContent = stats.unique_voters || 0;
    document.getElementById('admin-name').textContent = adminInfo.full_name || 'Admin';
}

// Session management
function showCreateSession() {
    const modal = new bootstrap.Modal(document.getElementById('createSessionModal'));
    modal.show();
}

async function createSession() {
    const name = document.getElementById('session-name').value;
    const description = document.getElementById('session-description').value;
    
    if (!name) {
        alert('Please enter a session name');
        return;
    }
    
    try {
        const response = await fetch('/admin/sessions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                name: name,
                description: description
            })
        });
        
        if (response.ok) {
            const session = await response.json();
            bootstrap.Modal.getInstance(document.getElementById('createSessionModal')).hide();
            document.getElementById('session-name').value = '';
            document.getElementById('session-description').value = '';
            
            // Show voting ID
            showVotingID(session.code);
            
            loadSessions();
            loadDashboard();
        } else {
            alert('Error creating session');
        }
    } catch (error) {
        console.error('Error creating session:', error);
        alert('Error creating session');
    }
}

function showVotingID(votingID) {
    const modal = `
        <div class="modal fade" id="votingIDModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Voting Session Created!</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body text-center">
                        <i class="fas fa-check-circle text-success fa-3x mb-3"></i>
                        <h6>Voting ID / Pin</h6>
                        <div class="voting-id mb-3">
                            <strong>${votingID}</strong>
                        </div>
                        <p class="text-muted">Share this ID with voters to allow them to participate in the voting session.</p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-primary" data-bs-dismiss="modal">OK</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modal);
    const modalInstance = new bootstrap.Modal(document.getElementById('votingIDModal'));
    modalInstance.show();
    
    // Remove modal from DOM after it's hidden
    document.getElementById('votingIDModal').addEventListener('hidden.bs.modal', function() {
        this.remove();
    });
}

async function loadSessions() {
    try {
        const response = await fetch('/api/sessions');
        if (response.ok) {
            const sessions = await response.json();
            displaySessions(sessions);
        }
    } catch (error) {
        console.error('Error loading sessions:', error);
    }
}

function displaySessions(sessions) {
    const container = document.getElementById('sessions-list');
    
    if (sessions.length === 0) {
        container.innerHTML = `
            <div class="text-center py-5">
                <i class="fas fa-calendar-alt fa-3x text-muted mb-3"></i>
                <h5 class="text-muted">No voting sessions found</h5>
                <p class="text-muted">Create your first voting session to get started.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = sessions.map(session => `
        <div class="col-md-6 col-lg-4 mb-4">
            <div class="card session-card h-100">
                <div class="card-body">
                    <h5 class="card-title">${session.name}</h5>
                    <p class="card-text text-muted">${session.description || 'No description'}</p>
                    <div class="mb-3">
                        <strong>Voting ID:</strong>
                        <div class="voting-id mt-1">${session.code}</div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center">
                        <span class="badge ${session.is_active ? 'bg-success' : 'bg-secondary'}">
                            ${session.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <small class="text-muted">Created: ${new Date(session.created_at).toLocaleDateString()}</small>
                    </div>
                </div>
                <div class="card-footer bg-transparent">
                    <div class="btn-group w-100" role="group">
                        <button class="btn btn-outline-primary btn-sm" onclick="manageSession('${session.code}')">
                            <i class="fas fa-cog me-1"></i>Manage
                        </button>
                        <button class="btn btn-outline-success btn-sm" onclick="toggleSession('${session.code}', ${session.is_active})">
                            <i class="fas fa-${session.is_active ? 'pause' : 'play'} me-1"></i>${session.is_active ? 'Stop' : 'Start'}
                        </button>
                        <button class="btn btn-outline-info btn-sm" onclick="viewResults('${session.code}')">
                            <i class="fas fa-chart-bar me-1"></i>Results
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

async function toggleSession(sessionCode, isActive) {
    try {
        const response = await fetch(`/admin/sessions/${sessionCode}/toggle`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${adminToken}`
            }
        });
        
        if (response.ok) {
            loadSessions();
            loadDashboard();
        } else {
            alert('Error toggling session');
        }
    } catch (error) {
        console.error('Error toggling session:', error);
        alert('Error toggling session');
    }
}

function manageSession(sessionCode) {
    currentSession = sessionCode;
    showSection('candidates');
    loadCandidatesForSession(sessionCode);
}

// Candidate management
async function loadCandidates() {
    if (currentSession) {
        await loadCandidatesForSession(currentSession);
    } else {
        document.getElementById('candidates-list').innerHTML = `
            <div class="text-center py-5">
                <i class="fas fa-users fa-3x text-muted mb-3"></i>
                <h5 class="text-muted">Select a session to manage candidates</h5>
            </div>
        `;
    }
}

async function loadCandidatesForSession(sessionCode) {
    try {
        const response = await fetch(`/api/sessions/${sessionCode}/candidates`);
        if (response.ok) {
            const candidates = await response.json();
            displayCandidates(candidates, sessionCode);
        }
    } catch (error) {
        console.error('Error loading candidates:', error);
    }
}

function displayCandidates(candidates, sessionCode) {
    const container = document.getElementById('candidates-list');
    
    // Group candidates by position
    const groupedCandidates = {};
    candidates.forEach(candidate => {
        if (!groupedCandidates[candidate.position]) {
            groupedCandidates[candidate.position] = [];
        }
        groupedCandidates[candidate.position].push(candidate);
    });
    
    let html = `
        <div class="row mb-4">
            <div class="col-12 d-flex justify-content-between align-items-center">
                <h4>Session: ${sessionCode}</h4>
                <button class="btn btn-primary" onclick="showAddCandidate('${sessionCode}')">
                    <i class="fas fa-plus me-2"></i>Add Candidate
                </button>
            </div>
        </div>
    `;
    
    if (Object.keys(groupedCandidates).length === 0) {
        html += `
            <div class="text-center py-5">
                <i class="fas fa-users fa-3x text-muted mb-3"></i>
                <h5 class="text-muted">No candidates found</h5>
                <p class="text-muted">Add candidates to start the voting process.</p>
            </div>
        `;
    } else {
        Object.keys(groupedCandidates).forEach(position => {
            html += `
                <div class="card mb-4">
                    <div class="card-header">
                        <h5><i class="fas fa-user-tie me-2"></i>${position}</h5>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            ${groupedCandidates[position].map(candidate => `
                                <div class="col-md-6 col-lg-4 mb-3">
                                    <div class="card h-100">
                                        <div class="card-body text-center">
                                            <img src="${candidate.image_url || 'https://via.placeholder.com/100'}" 
                                                 class="candidate-image mb-3" alt="${candidate.name}">
                                            <h6 class="card-title">${candidate.name}</h6>
                                            <p class="card-text text-muted">${candidate.course || 'N/A'}</p>
                                            <p class="card-text small">${candidate.description || 'No description'}</p>
                                            <span class="position-badge">${candidate.position}</span>
                                        </div>
                                        <div class="card-footer bg-transparent">
                                            <button class="btn btn-outline-danger btn-sm w-100" 
                                                    onclick="deleteCandidate(${candidate.id})">
                                                <i class="fas fa-trash me-1"></i>Remove
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;
        });
    }
    
    container.innerHTML = html;
}

function showAddCandidate(sessionCode) {
    currentSession = sessionCode;
    const modal = new bootstrap.Modal(document.getElementById('addCandidateModal'));
    modal.show();
}

async function addCandidate() {
    const name = document.getElementById('candidate-name').value;
    const course = document.getElementById('candidate-course').value;
    const position = document.getElementById('candidate-position').value;
    const description = document.getElementById('candidate-description').value;
    const imageFile = document.getElementById('candidate-image').files[0];
    
    if (!name || !course || !position) {
        alert('Please fill in all required fields');
        return;
    }
    
    try {
        const formData = new FormData();
        formData.append('name', name);
        formData.append('course', course);
        formData.append('position', position);
        formData.append('description', description);
        if (imageFile) {
            formData.append('image', imageFile);
        }
        
        const response = await fetch(`/admin/sessions/${currentSession}/candidates`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${adminToken}`
            },
            body: formData
        });
        
        if (response.ok) {
            bootstrap.Modal.getInstance(document.getElementById('addCandidateModal')).hide();
            
            // Clear form
            document.getElementById('candidate-name').value = '';
            document.getElementById('candidate-course').value = '';
            document.getElementById('candidate-position').value = '';
            document.getElementById('candidate-description').value = '';
            document.getElementById('candidate-image').value = '';
            
            loadCandidatesForSession(currentSession);
            loadDashboard();
        } else {
            alert('Error adding candidate');
        }
    } catch (error) {
        console.error('Error adding candidate:', error);
        alert('Error adding candidate');
    }
}

async function deleteCandidate(candidateId) {
    if (!confirm('Are you sure you want to delete this candidate?')) {
        return;
    }
    
    try {
        const response = await fetch(`/admin/candidates/${candidateId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${adminToken}`
            }
        });
        
        if (response.ok) {
            loadCandidatesForSession(currentSession);
            loadDashboard();
        } else {
            alert('Error deleting candidate');
        }
    } catch (error) {
        console.error('Error deleting candidate:', error);
        alert('Error deleting candidate');
    }
}

// Results functions
async function loadResults() {
    try {
        const response = await fetch('/api/sessions');
        if (response.ok) {
            const sessions = await response.json();
            displayResultsSessions(sessions);
        }
    } catch (error) {
        console.error('Error loading results:', error);
    }
}

function displayResultsSessions(sessions) {
    const container = document.getElementById('results-content');
    
    if (sessions.length === 0) {
        container.innerHTML = `
            <div class="text-center py-5">
                <i class="fas fa-chart-bar fa-3x text-muted mb-3"></i>
                <h5 class="text-muted">No voting sessions found</h5>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="row">
            ${sessions.map(session => `
                <div class="col-md-6 col-lg-4 mb-4">
                    <div class="card">
                        <div class="card-body">
                            <h5 class="card-title">${session.name}</h5>
                            <p class="card-text text-muted">${session.description || 'No description'}</p>
                            <div class="mb-3">
                                <strong>Voting ID:</strong> ${session.code}
                            </div>
                            <div class="d-flex justify-content-between align-items-center">
                                <span class="badge ${session.is_active ? 'bg-success' : 'bg-secondary'}">
                                    ${session.is_active ? 'Active' : 'Inactive'}
                                </span>
                                <button class="btn btn-primary btn-sm" onclick="viewSessionResults('${session.code}')">
                                    <i class="fas fa-chart-bar me-1"></i>View Results
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function viewSessionResults(sessionCode) {
    window.open(`results.html?session=${sessionCode}`, '_blank');
}

function viewResults(sessionCode) {
    window.open(`results.html?session=${sessionCode}`, '_blank');
}

// Utility functions
function logout() {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminInfo');
    window.location.href = 'index.html';
}

// Auto-refresh dashboard
setInterval(() => {
    if (document.getElementById('dashboard-section').style.display !== 'none') {
        loadDashboard();
    }
}, 10000); // Refresh every 10 seconds 