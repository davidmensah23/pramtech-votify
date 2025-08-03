# PramTech Voting System

A complete digital voting system with admin dashboard, candidate management, and real-time voting interface.

## Features

### Admin Features
- **Secure Admin Login**: Username/password authentication
- **Session Management**: Create, manage, and control voting sessions
- **Candidate Management**: Add candidates with photos, course info, and positions
- **Real-time Statistics**: Live dashboard with voting statistics
- **Session Control**: Start/stop voting sessions remotely
- **Results Viewing**: View real-time voting results and rankings

### Voter Features
- **Voting ID Entry**: Simple voting ID/pin entry system
- **Position-based Voting**: Vote for candidates by position (President, Vice President, etc.)
- **Step-by-step Process**: Guided voting through each position
- **Visual Feedback**: Clear candidate selection with images and details
- **Auto-refresh**: 5-second countdown after voting for next voter

### Technical Features
- **SQLite Database**: Lightweight, file-based database
- **RESTful API**: Complete API for all operations
- **Real-time Updates**: Live statistics and results
- **File Upload**: Candidate photo upload support
- **Responsive Design**: Works on desktop and mobile devices

## Quick Start

### 1. Install Dependencies
```bash
pip install flask flask-cors requests
```

### 2. Run the System
```bash
python run-complete-system.py
```

### 3. Access the System
- Open your browser and go to `http://localhost:5000`
- Click "Admin Login" to access the admin panel
- Login with: `username=admin`, `password=admin123`

## System Workflow

### Admin Workflow
1. **Login**: Access admin panel with credentials
2. **Create Session**: Create a new voting session with name and description
3. **Get Voting ID**: System generates a unique 6-character voting ID
4. **Add Candidates**: Upload candidate photos, add names, courses, and positions
5. **Start Voting**: Activate the session to allow voting
6. **Monitor Results**: View real-time statistics and results
7. **Stop Voting**: Deactivate session when voting is complete

### Voter Workflow
1. **Enter Voting ID**: Input the voting ID provided by admin
2. **Select Candidates**: Vote for candidates position by position
3. **Submit Votes**: Complete voting for all positions
4. **Confirmation**: See thank you message with 5-second countdown
5. **Auto-refresh**: System resets for next voter

## File Structure

```
pramtech-voting-system/
├── complete-voting-api.py      # Main Flask API server
├── run-complete-system.py      # System runner and tester
├── index.html                  # Landing page
├── admin-login.html           # Admin login page
├── admin-dashboard.html       # Admin dashboard interface
├── admin-dashboard.js         # Admin dashboard JavaScript
├── voting-interface.html      # Voter interface
├── voting-interface.js        # Voter interface JavaScript
├── voting_system.db           # SQLite database (created automatically)
├── uploads/                   # Candidate photo uploads
└── README.md                  # This file
```

## API Endpoints

### Authentication
- `POST /auth/login` - Admin login

### Sessions
- `GET /api/sessions` - Get all sessions
- `GET /api/sessions/<code>` - Get specific session
- `POST /admin/sessions` - Create new session
- `POST /admin/sessions/<code>/toggle` - Toggle session status

### Candidates
- `GET /api/sessions/<code>/candidates` - Get session candidates
- `POST /admin/sessions/<code>/candidates` - Add candidate
- `DELETE /admin/candidates/<id>` - Delete candidate

### Voting
- `POST /api/sessions/<code>/vote` - Cast a vote

### Results
- `GET /api/sessions/<code>/results` - Get voting results
- `GET /api/sessions/<code>/positions` - Get position-based results

### Admin
- `GET /admin/stats` - Get admin statistics

## Database Schema

### Admins Table
- `id` - Primary key
- `username` - Admin username
- `password_hash` - Hashed password
- `email` - Admin email
- `full_name` - Admin full name
- `is_active` - Account status
- `created_at` - Creation timestamp

### Sessions Table
- `id` - Primary key
- `code` - Unique 6-character voting ID
- `name` - Session name
- `description` - Session description
- `is_active` - Session status
- `created_at` - Creation timestamp

### Candidates Table
- `id` - Primary key
- `session_id` - Foreign key to sessions
- `name` - Candidate name
- `course` - Course of study
- `position` - Position running for
- `description` - Candidate description
- `image_url` - Profile photo URL
- `is_active` - Candidate status
- `created_at` - Creation timestamp

### Votes Table
- `id` - Primary key
- `session_id` - Foreign key to sessions
- `candidate_id` - Foreign key to candidates
- `voter_ip` - Voter IP address
- `voter_user_agent` - Voter browser info
- `created_at` - Vote timestamp

## Security Features

- **Password Hashing**: Secure password storage using PBKDF2
- **Session Validation**: Voting sessions must be active
- **Input Validation**: All inputs are validated and sanitized
- **File Upload Security**: Secure file upload with UUID naming
- **Admin Authentication**: Token-based admin authentication

## Deployment

### Local Development
1. Run `python run-complete-system.py`
2. Access at `http://localhost:5000`

### Production Deployment
1. Install production dependencies:
   ```bash
   pip install gunicorn
   ```

2. Run with Gunicorn:
   ```bash
   gunicorn -w 4 -b 0.0.0.0:5000 complete-voting-api:app
   ```

3. Set up reverse proxy (Nginx recommended) for static files

## Troubleshooting

### Common Issues

1. **Port 5000 already in use**
   - Change port in `complete-voting-api.py`
   - Or kill existing process: `lsof -ti:5000 | xargs kill`

2. **Database errors**
   - Delete `voting_system.db` and restart
   - System will recreate database automatically

3. **File upload issues**
   - Ensure `uploads/` directory exists
   - Check file permissions

4. **CORS errors**
   - Ensure Flask-CORS is installed
   - Check browser console for specific errors

### Logs
- Check console output for error messages
- API server runs in debug mode for detailed logs

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review console logs for error messages
3. Ensure all dependencies are installed
4. Verify database file permissions

## License

This project is for educational and internal use purposes.
