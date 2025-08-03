#!/bin/bash

# PramTech Voting System - Local Test Script
# Tests everything locally before pushing to EC2 server

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if port is available
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1; then
        print_warning "Port $1 is already in use"
        return 1
    else
        print_success "Port $1 is available"
        return 0
    fi
}

# Function to wait for service to be ready
wait_for_service() {
    local service=$1
    local url=$2
    local max_attempts=30
    local attempt=1
    
    print_status "Waiting for $service to be ready..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$url" >/dev/null 2>&1; then
            print_success "$service is ready!"
            return 0
        fi
        
        print_status "Attempt $attempt/$max_attempts - $service not ready yet..."
        sleep 10
        attempt=$((attempt + 1))
    done
    
    print_error "$service failed to start within expected time"
    return 1
}

# Function to test API endpoints
test_api_endpoints() {
    print_status "Testing API endpoints..."
    
    # Test Python API health
    if curl -f -s "http://localhost:5000/health" >/dev/null 2>&1; then
        print_success "Python API health check: OK"
    else
        print_error "Python API health check: FAILED"
        return 1
    fi
    
    # Test Java Services health
    if curl -f -s "http://localhost:8081/api/v2/actuator/health" >/dev/null 2>&1; then
        print_success "Java Services health check: OK"
    else
        print_error "Java Services health check: FAILED"
        return 1
    fi
    
    # Test Nginx health
    if curl -f -s "http://localhost/health" >/dev/null 2>&1; then
        print_success "Nginx health check: OK"
    else
        print_error "Nginx health check: FAILED"
        return 1
    fi
    
    return 0
}

# Function to test database connection
test_database() {
    print_status "Testing database connection..."
    
    # Test MySQL connection
    if docker-compose exec mysql mysql -u votify_user -pSecurePassword123! -e "SELECT 1;" >/dev/null 2>&1; then
        print_success "MySQL connection: OK"
    else
        print_error "MySQL connection: FAILED"
        return 1
    fi
    
    # Test Redis connection
    if docker-compose exec redis redis-cli ping >/dev/null 2>&1; then
        print_success "Redis connection: OK"
    else
        print_error "Redis connection: FAILED"
        return 1
    fi
    
    return 0
}

# Function to test frontend
test_frontend() {
    print_status "Testing frontend..."
    
    # Test if frontend is accessible
    if curl -f -s "http://localhost" >/dev/null 2>&1; then
        print_success "Frontend (Nginx): OK"
    else
        print_error "Frontend (Nginx): FAILED"
        return 1
    fi
    
    # Test if frontend dev server is accessible (if running)
    if curl -f -s "http://localhost:3000" >/dev/null 2>&1; then
        print_success "Frontend Dev Server: OK"
    else
        print_warning "Frontend Dev Server: Not running (this is optional)"
    fi
    
    return 0
}

# Function to run integration tests
run_integration_tests() {
    print_status "Running integration tests..."
    
    # Test creating a session
    print_status "Testing session creation..."
    SESSION_RESPONSE=$(curl -s -X POST "http://localhost:5000/sessions" \
        -H "Content-Type: application/json" \
        -d '{"name": "Test Session", "description": "Test session for local testing"}')
    
    if echo "$SESSION_RESPONSE" | grep -q "session_code"; then
        SESSION_CODE=$(echo "$SESSION_RESPONSE" | grep -o '"session_code":"[^"]*"' | cut -d'"' -f4)
        print_success "Session created: $SESSION_CODE"
    else
        print_error "Failed to create session"
        return 1
    fi
    
    # Test adding a candidate
    print_status "Testing candidate addition..."
    CANDIDATE_RESPONSE=$(curl -s -X POST "http://localhost:5000/sessions/$SESSION_CODE/candidates" \
        -H "Content-Type: application/json" \
        -d '{"name": "Test Candidate", "position": "President", "description": "Test candidate"}')
    
    if echo "$CANDIDATE_RESPONSE" | grep -q "id"; then
        CANDIDATE_ID=$(echo "$CANDIDATE_RESPONSE" | grep -o '"id":[0-9]*' | cut -d':' -f2)
        print_success "Candidate added: ID $CANDIDATE_ID"
    else
        print_error "Failed to add candidate"
        return 1
    fi
    
    # Test voting
    print_status "Testing voting functionality..."
    VOTE_RESPONSE=$(curl -s -X POST "http://localhost:5000/sessions/$SESSION_CODE/vote" \
        -H "Content-Type: application/json" \
        -d "{\"candidate_id\": $CANDIDATE_ID, \"voter_ip\": \"127.0.0.1\"}")
    
    if echo "$VOTE_RESPONSE" | grep -q "success"; then
        print_success "Vote recorded successfully"
    else
        print_error "Failed to record vote"
        return 1
    fi
    
    # Test getting results
    print_status "Testing results retrieval..."
    RESULTS_RESPONSE=$(curl -s "http://localhost:5000/results/$SESSION_CODE")
    
    if echo "$RESULTS_RESPONSE" | grep -q "candidates"; then
        print_success "Results retrieved successfully"
    else
        print_error "Failed to retrieve results"
        return 1
    fi
    
    # Test position-based results
    print_status "Testing position-based results..."
    POSITION_RESPONSE=$(curl -s "http://localhost:5000/results/$SESSION_CODE/positions")
    
    if echo "$POSITION_RESPONSE" | grep -q "positions"; then
        print_success "Position-based results retrieved successfully"
    else
        print_error "Failed to retrieve position-based results"
        return 1
    fi
    
    # Test voter analytics
    print_status "Testing voter analytics..."
    ANALYTICS_RESPONSE=$(curl -s "http://localhost:5000/results/$SESSION_CODE/voters")
    
    if echo "$ANALYTICS_RESPONSE" | grep -q "unique_voters"; then
        print_success "Voter analytics retrieved successfully"
    else
        print_error "Failed to retrieve voter analytics"
        return 1
    fi
    
    return 0
}

# Main test function
main() {
    print_status "Starting PramTech Voting System Local Test..."
    echo "=================================================="
    
    # Check prerequisites
    print_status "Checking prerequisites..."
    
    if ! command_exists docker; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command_exists docker-compose; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    if ! command_exists curl; then
        print_error "curl is not installed. Please install curl first."
        exit 1
    fi
    
    print_success "All prerequisites are installed"
    
    # Check Docker daemon
    if ! docker info >/dev/null 2>&1; then
        print_error "Docker daemon is not running. Please start Docker first."
        exit 1
    fi
    
    print_success "Docker daemon is running"
    
    # Check required ports
    print_status "Checking required ports..."
    check_port 80
    check_port 443
    check_port 5000
    check_port 8081
    check_port 3306
    check_port 6379
    
    # Stop any existing containers
    print_status "Stopping any existing containers..."
    docker-compose -f docker-compose-mysql.yml down --remove-orphans 2>/dev/null || true
    
    # Create necessary directories
    print_status "Creating necessary directories..."
    mkdir -p logs nginx/ssl database/backups
    
    # Create .env file for local testing
    print_status "Creating .env file for local testing..."
    cat > .env << EOF
# PramTech Voting System - Local Test Environment
DATABASE_URL=mysql+pymysql://votify_user:SecurePassword123!@localhost:3306/pramtechvotify
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=votify_redis_password
SECRET_KEY=test-secret-key-for-local-testing
JWT_SECRET_KEY=test-jwt-secret-key-for-local-testing
FLASK_ENV=development
FLASK_DEBUG=true
APP_JWT_SECRET=test-jwt-secret-key-for-local-testing
APP_SECURITY_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8080,http://localhost
NGINX_HOST=localhost
NGINX_PORT=80
EOF
    
    print_success "Environment configuration created"
    
    # Build and start services
    print_status "Building and starting services..."
    docker-compose -f docker-compose-mysql.yml build --no-cache
    
    if [ $? -ne 0 ]; then
        print_error "Failed to build Docker images"
        exit 1
    fi
    
    print_success "Docker images built successfully"
    
    # Start services
    print_status "Starting services..."
    docker-compose -f docker-compose-mysql.yml up -d
    
    if [ $? -ne 0 ]; then
        print_error "Failed to start services"
        exit 1
    fi
    
    print_success "Services started successfully"
    
    # Wait for services to be ready
    print_status "Waiting for services to be ready..."
    sleep 30
    
    # Test database connection
    if ! test_database; then
        print_error "Database tests failed"
        docker-compose -f docker-compose-mysql.yml logs
        exit 1
    fi
    
    # Wait for API services
    print_status "Waiting for API services..."
    sleep 30
    
    # Test API endpoints
    if ! test_api_endpoints; then
        print_error "API endpoint tests failed"
        docker-compose -f docker-compose-mysql.yml logs
        exit 1
    fi
    
    # Test frontend
    if ! test_frontend; then
        print_error "Frontend tests failed"
        docker-compose -f docker-compose-mysql.yml logs
        exit 1
    fi
    
    # Run integration tests
    print_status "Running integration tests..."
    sleep 10
    
    if ! run_integration_tests; then
        print_error "Integration tests failed"
        docker-compose -f docker-compose-mysql.yml logs
        exit 1
    fi
    
    # Display test results
    echo
    echo "=================================================="
    print_success "ALL TESTS PASSED! 🎉"
    echo "=================================================="
    echo
    print_status "Local test completed successfully!"
    echo
    print_status "Access Information:"
    echo "  Frontend: http://localhost"
    echo "  Frontend Dev: http://localhost:3000"
    echo "  Python API: http://localhost:5000"
    echo "  Java Services: http://localhost:8081/api/v2"
    echo "  Admin Panel: http://localhost/admin"
    echo
    print_status "Test Data:"
    echo "  Session Code: $SESSION_CODE"
    echo "  Candidate ID: $CANDIDATE_ID"
    echo
    print_status "Management Commands:"
    echo "  View logs: docker-compose -f docker-compose-mysql.yml logs -f"
    echo "  Stop services: docker-compose -f docker-compose-mysql.yml down"
    echo "  Restart services: docker-compose -f docker-compose-mysql.yml restart"
    echo
    print_success "Ready to deploy to EC2! 🚀"
    echo
    print_status "Next steps:"
    echo "  1. Fix EC2 security group to allow SSH (port 22)"
    echo "  2. Run: ./aws-deploy-mysql.sh"
    echo "  3. Install Cursor Server on EC2"
    echo
}

# Run main function
main "$@" 