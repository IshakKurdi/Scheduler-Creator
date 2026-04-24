-- Employee Scheduler Database Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Employees table
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT NOT NULL,
  email TEXT,
  department TEXT,
  role TEXT,
  status TEXT CHECK (status IN ('Active', 'Inactive', 'On Leave')),
  unavailable_days TEXT[] DEFAULT '{}',
  unavailable_times JSONB DEFAULT '[]'
);

-- Shifts table
CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  required_employees INTEGER NOT NULL DEFAULT 1,
  color TEXT
);

-- Schedules table (represents a weekly schedule)
CREATE TABLE IF NOT EXISTS schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  name TEXT,
  week_start_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT false
);

-- Schedule assignments table (links employees to shifts on specific days)
CREATE TABLE IF NOT EXISTS schedule_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  schedule_id UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  day_of_week TEXT NOT NULL,
  UNIQUE(schedule_id, employee_id, shift_id, day_of_week)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_schedule_assignments_schedule_id ON schedule_assignments(schedule_id);
CREATE INDEX IF NOT EXISTS idx_schedule_assignments_employee_id ON schedule_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_schedule_assignments_shift_id ON schedule_assignments(shift_id);
CREATE INDEX IF NOT EXISTS idx_schedules_week_start ON schedules(week_start_date);
CREATE INDEX IF NOT EXISTS idx_schedules_is_active ON schedules(is_active);

-- Updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shifts_updated_at BEFORE UPDATE ON shifts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_schedules_updated_at BEFORE UPDATE ON schedules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS)
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedule_assignments ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (adjust for your auth needs)
CREATE POLICY "Allow public access to employees" ON employees FOR ALL USING (true);
CREATE POLICY "Allow public access to shifts" ON shifts FOR ALL USING (true);
CREATE POLICY "Allow public access to schedules" ON schedules FOR ALL USING (true);
CREATE POLICY "Allow public access to schedule assignments" ON schedule_assignments FOR ALL USING (true);
