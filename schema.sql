-- Fittrek Pro Database Schema
-- PostgreSQL 14+

-- ===================================
-- USERS TABLE
-- ===================================
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL,
  
  weight DECIMAL(5,2),
  height DECIMAL(5,2),
  goals TEXT,
  experience_level VARCHAR(50) CHECK (experience_level IN ('beginner', 'intermediate', 'advanced')),
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_login_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ===================================
-- PROGRAMS TABLE
-- ===================================
CREATE TABLE IF NOT EXISTS programs (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  difficulty VARCHAR(50) CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')) NOT NULL,
  equipment VARCHAR(255),
  duration_weeks INTEGER NOT NULL,
  total_workouts INTEGER NOT NULL,
  image_emoji VARCHAR(10),
  workouts_json JSONB,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ===================================
-- USER_PROGRAMS (Subscriptions)
-- ===================================
CREATE TABLE IF NOT EXISTS user_programs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  program_id INTEGER REFERENCES programs(id) ON DELETE CASCADE,
  
  started_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP,
  active BOOLEAN DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_user_programs_user_id ON user_programs(user_id);

-- ===================================
-- WORKOUT_SESSIONS TABLE
-- ===================================
CREATE TABLE IF NOT EXISTS workout_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  program_id INTEGER REFERENCES programs(id) ON DELETE SET NULL,
  
  workout_name VARCHAR(255) NOT NULL,
  exercises JSONB NOT NULL,
  duration_minutes INTEGER DEFAULT 0,
  
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMP,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_id ON workout_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_sessions_completed ON workout_sessions(completed);

-- ===================================
-- EXERCISES LIBRARY TABLE
-- ===================================
CREATE TABLE IF NOT EXISTS exercises (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  muscle_groups TEXT[],
  equipment VARCHAR(255),
  difficulty VARCHAR(50) CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  video_url TEXT,
  image_url TEXT,
  instructions TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- ===================================
-- SEED DATA: PROGRAMS
-- ===================================
INSERT INTO programs (name, description, difficulty, equipment, duration_weeks, total_workouts, image_emoji) VALUES
('Full Body Strength', 'Build total body strength with compound movements and progressive overload', 'Intermediate', 'Dumbbells', 4, 12, '💪'),
('HIIT Cardio Blast', 'High-intensity interval training to burn fat and improve cardiovascular fitness', 'Advanced', 'None', 3, 9, '🔥'),
('Beginner Foundation', 'Perfect starting point for fitness newcomers. Build habits and learn proper form', 'Beginner', 'Bodyweight', 6, 18, '🌟'),
('Core Crusher', 'Strengthen your core with targeted ab and oblique exercises', 'Intermediate', 'Mat', 2, 6, '⚡'),
('Upper Body Focus', 'Intense upper body development program focusing on chest, back, and arms', 'Advanced', 'Dumbbells, Bar', 4, 12, '🏋️'),
('Yoga Flow', 'Flexibility and mindfulness through flowing yoga sequences', 'Beginner', 'Mat', 4, 12, '🧘')
ON CONFLICT DO NOTHING;

-- ===================================
-- SEED DATA: EXERCISES
-- ===================================
INSERT INTO exercises (name, category, muscle_groups, equipment, difficulty, description) VALUES
('Push-ups', 'strength', ARRAY['chest', 'triceps', 'shoulders'], 'Bodyweight', 'Beginner', 'Classic upper body exercise'),
('Squats', 'strength', ARRAY['quads', 'glutes', 'hamstrings'], 'Bodyweight', 'Beginner', 'Fundamental lower body movement'),
('Plank', 'core', ARRAY['abs', 'core'], 'Bodyweight', 'Beginner', 'Isometric core strengthening'),
('Lunges', 'strength', ARRAY['quads', 'glutes'], 'Bodyweight', 'Beginner', 'Unilateral leg exercise'),
('Burpees', 'cardio', ARRAY['full body'], 'Bodyweight', 'Intermediate', 'Full body cardio exercise'),
('Pull-ups', 'strength', ARRAY['back', 'biceps'], 'Bar', 'Advanced', 'Upper body pulling exercise'),
('Deadlift', 'strength', ARRAY['back', 'glutes', 'hamstrings'], 'Barbell', 'Advanced', 'King of compound movements'),
('Bench Press', 'strength', ARRAY['chest', 'triceps', 'shoulders'], 'Barbell', 'Intermediate', 'Classic chest builder')
ON CONFLICT DO NOTHING;
