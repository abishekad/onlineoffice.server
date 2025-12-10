import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { JSONFilePreset } from 'lowdb/node';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 4000;

app.use(cors({
  origin: true, // Allow all origins for now, restrict after deployment
  credentials: true
}));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '../public')));

// Setup LowDB
const defaultData = { users: [], attendance: [] };
const db = await JSONFilePreset(path.join(__dirname, 'db.json'), defaultData);

// Helper to find user
const findUserByEmail = (email) => db.data.users.find((u) => u.email === email);
const findUserById = (id) => db.data.users.find((u) => u.id == id);

// --- Auth Routes ---

app.post('/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;

  if (findUserByEmail(email)) {
    return res.status(400).json({ message: 'User already exists' });
  }

  // First user is automatically approved and HR (for bootstrapping)
  const isFirstUser = db.data.users.length === 0;
  const approved = isFirstUser ? true : false;
  const userRole = isFirstUser ? 'hr' : (role || 'employee');

  const newUser = {
    id: uuidv4(),
    name,
    email,
    password, // In a real app, hash this!
    role: userRole,
    approved: isFirstUser, // Only first user is auto-approved
    createdAt: new Date().toISOString(),
  };

  await db.update(({ users }) => users.push(newUser));

  if (!approved) {
    return res.status(200).json({ message: 'Registration successful. Please wait for HR approval.' });
  }

  res.status(201).json({ message: 'Registered successfully', user: newUser });
});

app.post('/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = findUserByEmail(email);

  if (!user || user.password !== password) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  if (!user.approved) {
    return res.status(403).json({ message: 'Your account is pending HR approval.' });
  }

  // Simple token (just user ID for now)
  const token = user.id;
  console.log('Login success for:', email, 'Token:', token);
  res.json({ token, user });
});

// --- Middleware for Auth ---
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'No token provided' });

  const token = authHeader.split(' ')[1];
  const user = findUserById(token);

  if (!user) return res.status(401).json({ message: 'Invalid token' });
  req.user = user;
  next();
};

// Alternative auth for sendBeacon (which can't set custom headers)
const authenticateFlexible = (req, res, next) => {
  // Try Authorization header first
  let token = null;
  const authHeader = req.headers.authorization;

  if (authHeader) {
    token = authHeader.split(' ')[1];
  } else {
    // Fallback: try to get token from body (for sendBeacon)
    token = req.body?.token;
  }

  if (!token) {
    // Last resort: check localStorage via cookie or query param
    return res.status(401).json({ message: 'No token provided' });
  }

  const user = findUserById(token);
  if (!user) return res.status(401).json({ message: 'Invalid token' });

  req.user = user;
  next();
};

// --- Attendance Routes ---

app.post('/attendance/check-in', authenticate, async (req, res) => {
  const userId = req.user.id;

  // Get today's date in YYYY-MM-DD format (user's local timezone)
  const now = new Date();
  const todayDate = now.toISOString().split('T')[0];

  // Check if user already has a check-in for today (regardless of checkout status)
  const todayEntry = db.data.attendance.find((a) => {
    if (a.userId !== userId) return false;
    const entryDate = a.clockIn.split('T')[0];
    return entryDate === todayDate;
  });

  if (todayEntry) {
    return res.status(400).json({
      message: 'You have already checked in today. Only one check-in per day is allowed.'
    });
  }

  const newEntry = {
    id: uuidv4(),
    userId,
    userName: req.user.name,
    clockIn: now.toISOString(),
    clockOut: null,
    status: 'approved', // Auto-approved for employees
    hours: 0
  };

  await db.update(({ attendance }) => attendance.push(newEntry));
  res.json(newEntry);
});

app.post('/attendance/check-out', authenticateFlexible, async (req, res) => {
  const userId = req.user.id;

  const activeEntry = db.data.attendance.find(
    (a) => a.userId === userId && !a.clockOut
  );

  if (!activeEntry) {
    return res.status(400).json({ message: 'You are not checked in.' });
  }

  const clockOutTime = new Date().toISOString();
  const clockInTime = new Date(activeEntry.clockIn);
  const durationMs = new Date(clockOutTime) - clockInTime;
  const hours = durationMs / (1000 * 60 * 60);

  await db.update(({ attendance }) => {
    const entry = attendance.find(a => a.id === activeEntry.id);
    entry.clockOut = clockOutTime;
    entry.hours = hours;
  });

  res.json({ message: 'Checked out successfully', hours });
});

app.get('/attendance/summary', authenticate, (req, res) => {
  if (req.user.role === 'hr') {
    // HR sees all
    res.json(db.data.attendance);
  } else {
    // Employee sees their own
    const myAttendance = db.data.attendance.filter(a => a.userId === req.user.id);
    res.json(myAttendance);
  }
});

// --- HR Routes ---

const authorizeRole = (role) => (req, res, next) => {
  if (req.user.role !== role) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};

app.get('/users', authenticate, authorizeRole('hr'), (req, res) => {
  res.json(db.data.users);
});

app.patch('/users/:id/approve', authenticate, authorizeRole('hr'), async (req, res) => {
  const { id } = req.params;
  const user = findUserById(id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  await db.update(({ users }) => {
    const u = users.find(u => u.id == id);
    if (u) u.approved = true;
  });
  res.json({ message: 'User approved' });
});

app.patch('/attendance/:id/status', authenticate, authorizeRole('hr'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // approved, rejected

  await db.update(({ attendance }) => {
    const entry = attendance.find(a => a.id === id);
    if (entry) {
      // We can still keep status if we want to manually flag things, but it's not required for the flow.
      // For now, I'll leave it as is for the admin update, but check-in won't set it.
      entry.status = status;
    }
  });

  res.json({ message: 'Status updated' });
});

app.patch('/attendance/admin/update', authenticate, async (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ message: 'Forbidden' });

  const { id, clockIn, clockOut, status } = req.body;

  await db.update(({ attendance }) => {
    const entry = attendance.find(a => a.id === id);
    if (entry) {
      entry.clockIn = clockIn;
      entry.clockOut = clockOut;
      entry.status = status;

      if (clockIn && clockOut) {
        const durationMs = new Date(clockOut) - new Date(clockIn);
        entry.hours = durationMs / (1000 * 60 * 60);
      } else {
        entry.hours = 0;
      }
    }
  });

  res.json({ message: 'Record updated' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
