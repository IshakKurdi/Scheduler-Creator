import { supabase, isSupabaseConfigured } from "./supabase";
import type { Employee, Shift, Schedule, ScheduleAssignment } from "./database.types";
import type { WeeklySchedule, Assignment } from "./scheduler";

// Local storage keys
const LS_EMPLOYEES = "scheduler_employees";
const LS_SHIFTS = "scheduler_shifts";
const LS_SCHEDULES = "scheduler_schedules";
const LS_ASSIGNMENTS = "scheduler_assignments";

// Helper to generate UUID-like IDs
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Local storage fallbacks
function getFromLS<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

function saveToLS<T>(key: string, data: T[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, JSON.stringify(data));
}

/**
 * Save a weekly schedule to the database.
 */
export async function saveSchedule(
  schedule: WeeklySchedule,
  weekStartDate: string,
  name?: string
): Promise<{ success: boolean; scheduleId?: string; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    // Fallback to local storage
    const schedules = getFromLS<Schedule>(LS_SCHEDULES);
    const newSchedule: Schedule = {
      id: generateId(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      name: name || `Schedule - ${weekStartDate}`,
      week_start_date: weekStartDate,
      is_active: true,
    };
    schedules.push(newSchedule);
    saveToLS(LS_SCHEDULES, schedules);

    // Save assignments
    const allAssignments = getFromLS<ScheduleAssignment>(LS_ASSIGNMENTS);
    for (const [day, dayAssignments] of Object.entries(schedule)) {
      for (const assignment of dayAssignments) {
        allAssignments.push({
          id: generateId(),
          created_at: new Date().toISOString(),
          schedule_id: newSchedule.id,
          employee_id: assignment.employeeId,
          shift_id: assignment.shiftId,
          day_of_week: day,
        });
      }
    }
    saveToLS(LS_ASSIGNMENTS, allAssignments);

    return { success: true, scheduleId: newSchedule.id };
  }

  try {
    const { data: scheduleData, error: scheduleError } = await supabase
      .from("schedules")
      .insert({
        name: name || `Schedule - ${weekStartDate}`,
        week_start_date: weekStartDate,
        is_active: true,
      })
      .select()
      .single();

    if (scheduleError) throw scheduleError;

    const scheduleId = scheduleData.id;

    const assignments: Omit<ScheduleAssignment, "id" | "created_at">[] = [];
    for (const [day, dayAssignments] of Object.entries(schedule)) {
      for (const assignment of dayAssignments) {
        assignments.push({
          schedule_id: scheduleId,
          employee_id: assignment.employeeId,
          shift_id: assignment.shiftId,
          day_of_week: day,
        });
      }
    }

    if (assignments.length > 0) {
      const { error: assignmentsError } = await supabase
        .from("schedule_assignments")
        .insert(assignments);

      if (assignmentsError) throw assignmentsError;
    }

    return { success: true, scheduleId };
  } catch (error) {
    console.error("Error saving schedule:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save schedule",
    };
  }
}

/**
 * Load a saved schedule from the database.
 */
export async function loadSchedule(
  scheduleId: string
): Promise<{ success: boolean; schedule?: Schedule; assignments?: WeeklySchedule; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    // Fallback to local storage
    const schedules = getFromLS<Schedule>(LS_SCHEDULES);
    const schedule = schedules.find((s) => s.id === scheduleId);
    if (!schedule) {
      return { success: false, error: "Schedule not found" };
    }

    const allAssignments = getFromLS<ScheduleAssignment>(LS_ASSIGNMENTS);
    const scheduleAssignments = allAssignments.filter((a) => a.schedule_id === scheduleId);

    const weeklySchedule: WeeklySchedule = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    };

    // Get shifts and employees from local storage for names
    const shifts = getFromLS<Shift>(LS_SHIFTS);
    const employees = getFromLS<Employee>(LS_EMPLOYEES);

    for (const assignment of scheduleAssignments) {
      const day = assignment.day_of_week as keyof WeeklySchedule;
      const shift = shifts.find((s) => s.id === assignment.shift_id);
      const employee = employees.find((e) => e.id === assignment.employee_id);

      if (weeklySchedule[day] && shift && employee) {
        weeklySchedule[day].push({
          employeeId: assignment.employee_id,
          employeeName: employee.name,
          shiftId: assignment.shift_id,
          shiftName: shift.name,
          day: assignment.day_of_week,
          startTime: shift.start_time,
          endTime: shift.end_time,
        });
      }
    }

    return { success: true, schedule, assignments: weeklySchedule };
  }

  try {
    const { data: scheduleData, error: scheduleError } = await supabase
      .from("schedules")
      .select("*")
      .eq("id", scheduleId)
      .single();

    if (scheduleError) throw scheduleError;

    const { data: assignmentsData, error: assignmentsError } = await supabase
      .from("schedule_assignments")
      .select(`
        *,
        employees (id, name),
        shifts (id, name, start_time, end_time)
      `)
      .eq("schedule_id", scheduleId);

    if (assignmentsError) throw assignmentsError;

    const weeklySchedule: WeeklySchedule = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: [],
    };

    for (const assignment of assignmentsData || []) {
      const day = assignment.day_of_week as keyof WeeklySchedule;
      if (weeklySchedule[day]) {
        weeklySchedule[day].push({
          employeeId: assignment.employee_id,
          employeeName: assignment.employees.name,
          shiftId: assignment.shift_id,
          shiftName: assignment.shifts.name,
          day: assignment.day_of_week,
          startTime: assignment.shifts.start_time,
          endTime: assignment.shifts.end_time,
        });
      }
    }

    return { success: true, schedule: scheduleData, assignments: weeklySchedule };
  } catch (error) {
    console.error("Error loading schedule:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load schedule",
    };
  }
}

/**
 * Update an existing schedule.
 */
export async function updateSchedule(
  scheduleId: string,
  schedule: WeeklySchedule
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    // Fallback to local storage
    const allAssignments = getFromLS<ScheduleAssignment>(LS_ASSIGNMENTS);
    const filtered = allAssignments.filter((a) => a.schedule_id !== scheduleId);

    for (const [day, dayAssignments] of Object.entries(schedule)) {
      for (const assignment of dayAssignments) {
        filtered.push({
          id: generateId(),
          created_at: new Date().toISOString(),
          schedule_id: scheduleId,
          employee_id: assignment.employeeId,
          shift_id: assignment.shiftId,
          day_of_week: day,
        });
      }
    }

    saveToLS(LS_ASSIGNMENTS, filtered);
    return { success: true };
  }

  try {
    const { error: deleteError } = await supabase
      .from("schedule_assignments")
      .delete()
      .eq("schedule_id", scheduleId);

    if (deleteError) throw deleteError;

    const assignments: Omit<ScheduleAssignment, "id" | "created_at">[] = [];
    for (const [day, dayAssignments] of Object.entries(schedule)) {
      for (const assignment of dayAssignments) {
        assignments.push({
          schedule_id: scheduleId,
          employee_id: assignment.employeeId,
          shift_id: assignment.shiftId,
          day_of_week: day,
        });
      }
    }

    if (assignments.length > 0) {
      const { error: assignmentsError } = await supabase
        .from("schedule_assignments")
        .insert(assignments);

      if (assignmentsError) throw assignmentsError;
    }

    return { success: true };
  } catch (error) {
    console.error("Error updating schedule:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update schedule",
    };
  }
}

/**
 * List all saved schedules.
 */
export async function listSchedules(): Promise<{ success: boolean; schedules?: Schedule[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: true, schedules: getFromLS<Schedule>(LS_SCHEDULES) };
  }

  try {
    const { data, error } = await supabase
      .from("schedules")
      .select("*")
      .order("week_start_date", { ascending: false });

    if (error) throw error;

    return { success: true, schedules: data || [] };
  } catch (error) {
    console.error("Error listing schedules:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to list schedules",
    };
  }
}

/**
 * Delete a schedule.
 */
export async function deleteSchedule(scheduleId: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const schedules = getFromLS<Schedule>(LS_SCHEDULES).filter((s) => s.id !== scheduleId);
    saveToLS(LS_SCHEDULES, schedules);

    const assignments = getFromLS<ScheduleAssignment>(LS_ASSIGNMENTS).filter(
      (a) => a.schedule_id !== scheduleId
    );
    saveToLS(LS_ASSIGNMENTS, assignments);

    return { success: true };
  }

  try {
    const { error } = await supabase.from("schedules").delete().eq("id", scheduleId);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete schedule",
    };
  }
}

/**
 * Save an employee.
 */
export async function saveEmployee(employee: {
  name: string;
  email?: string;
  department?: string;
  role?: string;
  status?: "Active" | "Inactive" | "On Leave";
  unavailableDays?: string[];
  unavailableTimes?: { start: string; end: string }[];
}): Promise<{ success: boolean; employeeId?: string; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const employees = getFromLS<Employee>(LS_EMPLOYEES);
    const newEmployee: Employee = {
      id: generateId(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      name: employee.name,
      email: employee.email || null,
      department: employee.department || null,
      role: employee.role || null,
      status: employee.status || null,
      unavailable_days: employee.unavailableDays || [],
      unavailable_times: employee.unavailableTimes || [],
    };
    employees.push(newEmployee);
    saveToLS(LS_EMPLOYEES, employees);
    return { success: true, employeeId: newEmployee.id };
  }

  try {
    const { data, error } = await supabase
      .from("employees")
      .insert({
        name: employee.name,
        email: employee.email,
        department: employee.department,
        role: employee.role,
        status: employee.status,
        unavailable_days: employee.unavailableDays || [],
        unavailable_times: employee.unavailableTimes || [],
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, employeeId: data.id };
  } catch (error) {
    console.error("Error saving employee:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save employee",
    };
  }
}

/**
 * Update an employee.
 */
export async function updateEmployee(
  id: string,
  employee: {
    name?: string;
    email?: string;
    department?: string;
    role?: string;
    status?: "Active" | "Inactive" | "On Leave";
    unavailableDays?: string[];
    unavailableTimes?: { start: string; end: string }[];
  }
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const employees = getFromLS<Employee>(LS_EMPLOYEES);
    const index = employees.findIndex((e) => e.id === id);
    if (index === -1) {
      return { success: false, error: "Employee not found" };
    }

    if (employee.name !== undefined) employees[index].name = employee.name;
    if (employee.email !== undefined) employees[index].email = employee.email;
    if (employee.department !== undefined) employees[index].department = employee.department;
    if (employee.role !== undefined) employees[index].role = employee.role;
    if (employee.status !== undefined) employees[index].status = employee.status;
    if (employee.unavailableDays !== undefined) employees[index].unavailable_days = employee.unavailableDays;
    if (employee.unavailableTimes !== undefined) employees[index].unavailable_times = employee.unavailableTimes;

    employees[index].updated_at = new Date().toISOString();
    saveToLS(LS_EMPLOYEES, employees);
    return { success: true };
  }

  try {
    const updateData: Record<string, unknown> = {};
    if (employee.name !== undefined) updateData.name = employee.name;
    if (employee.email !== undefined) updateData.email = employee.email;
    if (employee.department !== undefined) updateData.department = employee.department;
    if (employee.role !== undefined) updateData.role = employee.role;
    if (employee.status !== undefined) updateData.status = employee.status;
    if (employee.unavailableDays !== undefined) updateData.unavailable_days = employee.unavailableDays;
    if (employee.unavailableTimes !== undefined) updateData.unavailable_times = employee.unavailableTimes;

    const { error } = await supabase.from("employees").update(updateData).eq("id", id);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error updating employee:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update employee",
    };
  }
}

/**
 * Load all employees.
 */
export async function loadEmployees(): Promise<{ success: boolean; employees?: any[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: true, employees: getFromLS<Employee>(LS_EMPLOYEES) };
  }

  try {
    const { data, error } = await supabase
      .from("employees")
      .select("*")
      .order("name");

    if (error) throw error;

    const employees = data?.map((emp) => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      department: emp.department,
      role: emp.role,
      status: emp.status,
      unavailableDays: emp.unavailable_days || [],
      unavailableTimes: (emp.unavailable_times as any[]) || [],
    }));

    return { success: true, employees: employees || [] };
  } catch (error) {
    console.error("Error loading employees:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load employees",
    };
  }
}

/**
 * Save a shift.
 */
export async function saveShift(shift: {
  name: string;
  startTime: string;
  endTime: string;
  requiredEmployees: number;
  color?: string;
}): Promise<{ success: boolean; shiftId?: string; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const shifts = getFromLS<Shift>(LS_SHIFTS);
    const newShift: Shift = {
      id: generateId(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      name: shift.name,
      start_time: shift.startTime,
      end_time: shift.endTime,
      required_employees: shift.requiredEmployees,
      color: shift.color || null,
    };
    shifts.push(newShift);
    saveToLS(LS_SHIFTS, shifts);
    return { success: true, shiftId: newShift.id };
  }

  try {
    const { data, error } = await supabase
      .from("shifts")
      .insert({
        name: shift.name,
        start_time: shift.startTime,
        end_time: shift.endTime,
        required_employees: shift.requiredEmployees,
        color: shift.color,
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, shiftId: data.id };
  } catch (error) {
    console.error("Error saving shift:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save shift",
    };
  }
}

/**
 * Update a shift.
 */
export async function updateShift(
  id: string,
  shift: {
    name?: string;
    startTime?: string;
    endTime?: string;
    requiredEmployees?: number;
    color?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const shifts = getFromLS<Shift>(LS_SHIFTS);
    const index = shifts.findIndex((s) => s.id === id);
    if (index === -1) {
      return { success: false, error: "Shift not found" };
    }

    if (shift.name !== undefined) shifts[index].name = shift.name;
    if (shift.startTime !== undefined) shifts[index].start_time = shift.startTime;
    if (shift.endTime !== undefined) shifts[index].end_time = shift.endTime;
    if (shift.requiredEmployees !== undefined) shifts[index].required_employees = shift.requiredEmployees;
    if (shift.color !== undefined) shifts[index].color = shift.color;

    shifts[index].updated_at = new Date().toISOString();
    saveToLS(LS_SHIFTS, shifts);
    return { success: true };
  }

  try {
    const updateData: Record<string, unknown> = {};
    if (shift.name !== undefined) updateData.name = shift.name;
    if (shift.startTime !== undefined) updateData.start_time = shift.startTime;
    if (shift.endTime !== undefined) updateData.end_time = shift.endTime;
    if (shift.requiredEmployees !== undefined) updateData.required_employees = shift.requiredEmployees;
    if (shift.color !== undefined) updateData.color = shift.color;

    const { error } = await supabase.from("shifts").update(updateData).eq("id", id);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error updating shift:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update shift",
    };
  }
}

/**
 * Load all shifts.
 */
export async function loadShifts(): Promise<{ success: boolean; shifts?: any[]; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { success: true, shifts: getFromLS<Shift>(LS_SHIFTS) };
  }

  try {
    const { data, error } = await supabase.from("shifts").select("*").order("start_time");
    if (error) throw error;

    const shifts = data?.map((shift) => ({
      id: shift.id,
      name: shift.name,
      startTime: shift.start_time,
      endTime: shift.end_time,
      requiredEmployees: shift.required_employees,
      color: shift.color,
    }));

    return { success: true, shifts: shifts || [] };
  } catch (error) {
    console.error("Error loading shifts:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load shifts",
    };
  }
}

/**
 * Delete a shift.
 */
export async function deleteShift(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const shifts = getFromLS<Shift>(LS_SHIFTS).filter((s) => s.id !== id);
    saveToLS(LS_SHIFTS, shifts);
    return { success: true };
  }

  try {
    const { error } = await supabase.from("shifts").delete().eq("id", id);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error deleting shift:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete shift",
    };
  }
}

/**
 * Delete an employee.
 */
export async function deleteEmployee(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    const employees = getFromLS<Employee>(LS_EMPLOYEES).filter((e) => e.id !== id);
    saveToLS(LS_EMPLOYEES, employees);
    return { success: true };
  }

  try {
    const { error } = await supabase.from("employees").delete().eq("id", id);
    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("Error deleting employee:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete employee",
    };
  }
}
