export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Employee {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  email: string | null;
  department: string | null;
  role: string | null;
  status: "Active" | "Inactive" | "On Leave" | null;
  unavailable_days: string[];
  unavailable_times: { start: string; end: string }[];
}

export interface Shift {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  start_time: string;
  end_time: string;
  required_employees: number;
  color: string | null;
}

export interface Schedule {
  id: string;
  created_at: string;
  updated_at: string;
  name: string | null;
  week_start_date: string;
  is_active: boolean | null;
}

export interface ScheduleAssignment {
  id: string;
  created_at: string;
  schedule_id: string;
  employee_id: string;
  shift_id: string;
  day_of_week: string;
}

// Database schema creation SQL
export const createTablesSQL = `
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
`;
