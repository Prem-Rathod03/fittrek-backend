// Fittrek Pro Backend Server
// Node.js + Express + PostgreSQL

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Test database connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Database connection error:', err.stack);
  } else {
    console.log('✅ Database connected successfully');
    release();
  }
});

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// ===================================
// AUTH MIDDLEWARE
// ===================================
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// ===================================
// AUTH ROUTES
// ===================================

// Sign Up
app.post('/api/auth/signup', async (req, res) => {
  const { email, password, name } = req.body;

  try {
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    // Check if user exists
    const userExists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userExists.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create user
    const result = await pool.query(
      'INSERT INTO users (email, password_hash, name, created_at) VALUES ($1, $2, $3, NOW()) RETURNING id, email, name, created_at',
      [email, passwordHash, name]
    );

    const user = result.rows[0];

    // Generate JWT
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error during signup' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const result = await pool.query(
      'SELECT id, email, name, password_hash, created_at FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT
    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// ===================================
// USER ROUTES
// ===================================

// Get current user profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, name, weight, height, goals, experience_level, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update user profile
app.put('/api/user/profile', authenticateToken, async (req, res) => {
  const { name, weight, height, goals, experience_level } = req.body;

  try {
    const result = await pool.query(
      'UPDATE users SET name = COALESCE($1, name), weight = COALESCE($2, weight), height = COALESCE($3, height), goals = COALESCE($4, goals), experience_level = COALESCE($5, experience_level) WHERE id = $6 RETURNING id, email, name, weight, height, goals, experience_level',
      [name, weight, height, goals, experience_level, req.user.id]
    );

    res.json({ message: 'Profile updated', user: result.rows[0] });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user stats
app.get('/api/user/stats', authenticateToken, async (req, res) => {
  try {
    const totalWorkouts = await pool.query(
      'SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = $1 AND completed = true',
      [req.user.id]
    );

    const thisWeekWorkouts = await pool.query(
      'SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = $1 AND completed = true AND completed_at >= NOW() - INTERVAL \'7 days\'',
      [req.user.id]
    );

    res.json({
      totalWorkouts: parseInt(totalWorkouts.rows[0].count),
      thisWeekWorkouts: parseInt(thisWeekWorkouts.rows[0].count),
      streak: 7 // Simplified for now
    });
  } catch (error) {
    console.error('Stats fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===================================
// WORKOUT ROUTES
// ===================================

// Get all workouts for user
app.get('/api/workouts', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, program_id, workout_name, duration_minutes, completed, completed_at, exercises, created_at FROM workout_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );

    res.json({ workouts: result.rows });
  } catch (error) {
    console.error('Workouts fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create workout session
app.post('/api/workouts', authenticateToken, async (req, res) => {
  const { workout_name, program_id, exercises, duration_minutes } = req.body;

  try {
    const result = await pool.query(
      'INSERT INTO workout_sessions (user_id, program_id, workout_name, exercises, duration_minutes, created_at) VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *',
      [req.user.id, program_id || null, workout_name, JSON.stringify(exercises || []), duration_minutes || 0]
    );

    res.status(201).json({ message: 'Workout created', workout: result.rows[0] });
  } catch (error) {
    console.error('Workout creation error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update workout (mark as completed)
app.put('/api/workouts/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { completed, exercises, duration_minutes } = req.body;

  try {
    const result = await pool.query(
      'UPDATE workout_sessions SET completed = COALESCE($1, completed), completed_at = CASE WHEN $1 = true THEN NOW() ELSE completed_at END, exercises = COALESCE($2, exercises), duration_minutes = COALESCE($3, duration_minutes) WHERE id = $4 AND user_id = $5 RETURNING *',
      [completed, exercises ? JSON.stringify(exercises) : null, duration_minutes, id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Workout not found' });
    }

    res.json({ message: 'Workout updated', workout: result.rows[0] });
  } catch (error) {
    console.error('Workout update error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete workout
app.delete('/api/workouts/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM workout_sessions WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Workout not found' });
    }

    res.json({ message: 'Workout deleted', id: result.rows[0].id });
  } catch (error) {
    console.error('Workout deletion error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===================================
// PROGRAMS ROUTES
// ===================================

// Get all programs
app.get('/api/programs', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, description, difficulty, equipment, duration_weeks, total_workouts, image_emoji, created_at FROM programs ORDER BY difficulty, name'
    );

    res.json({ programs: result.rows });
  } catch (error) {
    console.error('Programs fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single program
app.get('/api/programs/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('SELECT * FROM programs WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Program not found' });
    }

    res.json({ program: result.rows[0] });
  } catch (error) {
    console.error('Program fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Subscribe to program
app.post('/api/programs/:id/subscribe', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await pool.query(
      'SELECT id FROM user_programs WHERE user_id = $1 AND program_id = $2 AND active = true',
      [req.user.id, id]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Already subscribed to this program' });
    }

    const result = await pool.query(
      'INSERT INTO user_programs (user_id, program_id, started_at, active) VALUES ($1, $2, NOW(), true) RETURNING *',
      [req.user.id, id]
    );

    res.status(201).json({ message: 'Subscribed to program', subscription: result.rows[0] });
  } catch (error) {
    console.error('Program subscription error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's programs
app.get('/api/user/programs', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT up.id, up.started_at, up.active, p.* 
       FROM user_programs up 
       JOIN programs p ON up.program_id = p.id 
       WHERE up.user_id = $1 AND up.active = true
       ORDER BY up.started_at DESC`,
      [req.user.id]
    );

    res.json({ programs: result.rows });
  } catch (error) {
    console.error('User programs fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// ===================================
// HEALTH CHECK
// ===================================
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({ 
    message: 'Fittrek Pro API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth/signup, /api/auth/login',
      user: '/api/user/profile, /api/user/stats',
      workouts: '/api/workouts',
      programs: '/api/programs'
    }
  });
});

// ===================================
// ERROR HANDLING
// ===================================
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ===================================
// START SERVER
// ===================================
app.listen(PORT, () => {
  console.log(`🚀 Fittrek Pro Backend running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔒 JWT authentication enabled`);
  console.log(`💾 Database pool size: 20 connections`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  pool.end(() => {
    console.log('Database pool closed');
    process.exit(0);
  });
});