#!/usr/bin/env python3
"""
Test Complete Voting System Workflow
Tests the entire system from admin login to voting
"""

import requests
import json
import time

BASE_URL = "http://localhost:5000"

def print_status(message):
    print(f"\033[94m[INFO]\033[0m {message}")

def print_success(message):
    print(f"\033[92m[SUCCESS]\033[0m {message}")

def print_error(message):
    print(f"\033[91m[ERROR]\033[0m {message}")

def test_admin_login():
    """Test admin login"""
    print_status("Testing admin login...")
    
    response = requests.post(f"{BASE_URL}/auth/login", json={
        "username": "admin",
        "password": "admin123"
    })
    
    if response.status_code == 200:
        data = response.json()
        token = data.get('access_token')
        admin_info = data.get('admin')
        print_success(f"Admin login successful: {admin_info['username']}")
        return token
    else:
        print_error("Admin login failed")
        return None

def test_create_session(token):
    """Test creating a voting session"""
    print_status("Testing session creation...")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.post(f"{BASE_URL}/admin/sessions", 
                           headers=headers,
                           json={
                               "name": "Test Election 2025",
                               "description": "A test voting session"
                           })
    
    if response.status_code == 200:
        session = response.json()
        session_code = session.get('code')
        print_success(f"Session created: {session_code}")
        return session_code
    else:
        print_error("Session creation failed")
        return None

def test_add_candidates(token, session_code):
    """Test adding candidates"""
    print_status("Testing candidate addition...")
    
    headers = {"Authorization": f"Bearer {token}"}
    
    candidates = [
        {
            "name": "John Doe",
            "course": "Computer Science",
            "position": "President",
            "description": "Experienced leader with 5 years in tech"
        },
        {
            "name": "Jane Smith",
            "course": "Information Technology",
            "position": "President",
            "description": "Innovative thinker with fresh ideas"
        },
        {
            "name": "Bob Johnson",
            "course": "Software Engineering",
            "position": "Vice President",
            "description": "Strong technical background"
        },
        {
            "name": "Alice Brown",
            "course": "Data Science",
            "position": "Vice President",
            "description": "Excellent communication skills"
        }
    ]
    
    for candidate in candidates:
        response = requests.post(f"{BASE_URL}/admin/sessions/{session_code}/candidates",
                               headers=headers,
                               data=candidate)
        
        if response.status_code == 200:
            candidate_data = response.json()
            print_success(f"Added candidate: {candidate_data['name']} for {candidate_data['position']}")
        else:
            print_error(f"Failed to add candidate: {candidate['name']}")
            return False
    
    return True

def test_get_candidates(session_code):
    """Test getting candidates"""
    print_status("Testing candidate retrieval...")
    
    response = requests.get(f"{BASE_URL}/api/sessions/{session_code}/candidates")
    
    if response.status_code == 200:
        candidates = response.json()
        print_success(f"Retrieved {len(candidates)} candidates")
        
        # Group by position
        by_position = {}
        for candidate in candidates:
            position = candidate['position']
            if position not in by_position:
                by_position[position] = []
            by_position[position].append(candidate)
        
        for position, candidates_list in by_position.items():
            print_success(f"  {position}: {len(candidates_list)} candidates")
        
        return candidates
    else:
        print_error("Failed to retrieve candidates")
        return []

def test_cast_votes(session_code, candidates):
    """Test casting votes"""
    print_status("Testing vote casting...")
    
    # Cast votes for each position
    for candidate in candidates:
        response = requests.post(f"{BASE_URL}/api/sessions/{session_code}/vote",
                               json={"candidate_id": candidate['id']})
        
        if response.status_code == 200:
            print_success(f"Vote cast for {candidate['name']}")
        else:
            print_error(f"Failed to cast vote for {candidate['name']}")
            return False
    
    return True

def test_get_results(session_code):
    """Test getting results"""
    print_status("Testing results retrieval...")
    
    response = requests.get(f"{BASE_URL}/api/sessions/{session_code}/results")
    
    if response.status_code == 200:
        results = response.json()
        print_success(f"Retrieved results for {len(results)} candidates")
        
        # Show rankings
        by_position = {}
        for result in results:
            position = result['position']
            if position not in by_position:
                by_position[position] = []
            by_position[position].append(result)
        
        for position, results_list in by_position.items():
            print_success(f"\n{position} Results:")
            for result in sorted(results_list, key=lambda x: x['rank']):
                print_success(f"  #{result['rank']}: {result['candidate_name']} - {result['vote_count']} votes")
        
        return results
    else:
        print_error("Failed to retrieve results")
        return []

def test_admin_stats(token):
    """Test admin statistics"""
    print_status("Testing admin statistics...")
    
    headers = {"Authorization": f"Bearer {token}"}
    response = requests.get(f"{BASE_URL}/admin/stats", headers=headers)
    
    if response.status_code == 200:
        stats = response.json()
        print_success("Admin statistics retrieved:")
        print_success(f"  Total votes: {stats['total_votes']}")
        print_success(f"  Unique voters: {stats['unique_voters']}")
        print_success(f"  Active sessions: {stats['active_sessions']}")
        print_success(f"  Total candidates: {stats['total_candidates']}")
        return stats
    else:
        print_error("Failed to retrieve admin statistics")
        return None

def main():
    """Run complete workflow test"""
    print("=" * 60)
    print("Complete Voting System Workflow Test")
    print("=" * 60)
    
    # Test admin login
    token = test_admin_login()
    if not token:
        return
    
    # Test session creation
    session_code = test_create_session(token)
    if not session_code:
        return
    
    # Test adding candidates
    if not test_add_candidates(token, session_code):
        return
    
    # Test getting candidates
    candidates = test_get_candidates(session_code)
    if not candidates:
        return
    
    # Test casting votes
    if not test_cast_votes(session_code, candidates):
        return
    
    # Test getting results
    results = test_get_results(session_code)
    if not results:
        return
    
    # Test admin statistics
    stats = test_admin_stats(token)
    if not stats:
        return
    
    print("\n" + "=" * 60)
    print_success("ALL TESTS PASSED! 🎉")
    print_success("The complete voting system is working correctly!")
    print_status(f"Session Code: {session_code}")
    print_status("You can now:")
    print_status("1. Open http://localhost:5000 in your browser")
    print_status("2. Use the admin panel to manage the system")
    print_status("3. Share the voting ID with voters")
    print_status("4. Voters can cast votes using the voting interface")
    print("=" * 60)

if __name__ == "__main__":
    main() 