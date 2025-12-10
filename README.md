# XPool Online Office - Attendance System

A modern attendance tracking system with employee check-in/out functionality and HR management dashboard.

## Features
- ✅ Employee registration with HR approval
- ✅ Daily check-in/out (one per day)
- ✅ Auto checkout on tab close
- ✅ HR dashboard for attendance management
- ✅ CSV export functionality
- ✅ Real-time attendance tracking

## Tech Stack
- **Frontend**: HTML, CSS, Vanilla JavaScript
- **Backend**: Node.js, Express.js
- **Database**: LowDB (JSON-based)
- **Authentication**: Simple token-based auth

## Local Development

### Prerequisites
- Node.js 14+ installed

### Setup
```bash
# Install backend dependencies
cd server
npm install

# Start backend server
npm start
# Server runs on http://localhost:4000
```

Open `http://localhost:4000` in your browser.

## Deployment

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed instructions on deploying to:
- **Frontend**: Vercel (Free Tier)
- **Backend**: Render (Free Tier)

## Project Structure
```
onlineoffice/
├── public/              # Frontend files
│   ├── index.html      # Login/Register page
│   ├── dashboard.html  # Employee/HR dashboard
│   ├── app.js          # Main application logic
│   ├── api.js          # API client
│   └── styles.css      # Styling
├── server/             # Backend files
│   ├── index.js        # Express server
│   ├── db.json         # Database (auto-generated)
│   └── package.json    # Dependencies
└── vercel.json         # Vercel configuration
```

## Usage

### First Time Setup
1. Register first user with role "HR" (auto-approved)
2. Login with HR credentials
3. Approve employee registrations

### Employee Flow
1. Register account (wait for HR approval)
2. Login after approval
3. Check in once per day
4. Check out when done
5. View attendance history

### HR Flow
1. Login as HR
2. Approve pending employee registrations
3. View all employee attendance
4. Export attendance reports to CSV
5. Edit attendance records if needed

## License
MIT
