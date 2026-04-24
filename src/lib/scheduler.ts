export interface Employee {
  id: string;
  name: string;
  unavailableDays: string[]; // e.g., ["Monday", "Sunday"]
  unavailableTimes: { start: string; end: string }[]; // e.g., [{ start: "08:00", end: "10:00" }]
}

export interface Shift {
  id: string;
  name: string;
  startTime: string; // "08:00"
  endTime: string; // "16:00"
  requiredEmployees: number;
}

export interface Assignment {
  employeeId: string;
  employeeName: string;
  shiftId: string;
  shiftName: string;
  day: string;
  startTime: string;
  endTime: string;
}

export type WeeklySchedule = Record<string, Assignment[]>; // day -> assignments

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/**
 * Generates a fair weekly employee schedule.
 *
 * Rules:
 * - Distributes shifts fairly among employees
 * - Avoids assigning same employee twice in one day
 * - Respects unavailable days and times
 * - Balances total shifts across employees
 * - Meets required staffing per shift
 */
export function generateWeeklySchedule(
  employees: Employee[],
  shifts: Shift[]
): WeeklySchedule {
  const schedule: WeeklySchedule = {};

  // Initialize schedule for each day
  for (const day of DAYS_OF_WEEK) {
    schedule[day] = [];
  }

  // Track assignments per employee for balancing
  const employeeAssignments = new Map<string, number>();
  for (const emp of employees) {
    employeeAssignments.set(emp.id, 0);
  }

  // Track which employee is assigned to which day (to avoid double-booking)
  const dayAssignments = new Map<string, Set<string>>(); // day -> set of employee IDs

  // Initialize day assignments
  for (const day of DAYS_OF_WEEK) {
    dayAssignments.set(day, new Set());
  }

  // Process each day
  for (const day of DAYS_OF_WEEK) {
    // Process each shift type
    for (const shift of shifts) {
      const assignedEmployees = assignEmployeesToShift(
        employees,
        shift,
        day,
        employeeAssignments,
        dayAssignments.get(day)!
      );

      // Add assignments to schedule
      for (const empId of assignedEmployees) {
        const employee = employees.find((e) => e.id === empId)!;
        schedule[day].push({
          employeeId: empId,
          employeeName: employee.name,
          shiftId: shift.id,
          shiftName: shift.name,
          day,
          startTime: shift.startTime,
          endTime: shift.endTime,
        });

        // Update tracking
        employeeAssignments.set(empId, (employeeAssignments.get(empId) || 0) + 1);
        dayAssignments.get(day)!.add(empId);
      }
    }
  }

  return schedule;
}

/**
 * Assigns employees to a specific shift on a specific day.
 */
function assignEmployeesToShift(
  employees: Employee[],
  shift: Shift,
  day: string,
  employeeAssignments: Map<string, number>,
  assignedToday: Set<string>
): string[] {
  const availableEmployees = employees.filter((emp) =>
    isEmployeeAvailable(emp, shift, day, assignedToday)
  );

  // Sort by number of assignments (least first) for fair distribution
  // Add randomness when counts are equal to vary the schedule
  availableEmployees.sort((a, b) => {
    const aCount = employeeAssignments.get(a.id) || 0;
    const bCount = employeeAssignments.get(b.id) || 0;
    if (aCount !== bCount) {
      return aCount - bCount;
    }
    // Random shuffle for employees with same count
    return Math.random() - 0.5;
  });

  // Assign up to required number of employees
  const assigned: string[] = [];
  for (const emp of availableEmployees) {
    if (assigned.length >= shift.requiredEmployees) {
      break;
    }
    assigned.push(emp.id);
  }

  return assigned;
}

/**
 * Checks if an employee is available for a specific shift on a specific day.
 */
function isEmployeeAvailable(
  employee: Employee,
  shift: Shift,
  day: string,
  assignedToday: Set<string>
): boolean {
  // Check if employee is already assigned today
  if (assignedToday.has(employee.id)) {
    return false;
  }

  // Check if employee is unavailable on this day
  if (employee.unavailableDays.includes(day)) {
    return false;
  }

  // Check if shift conflicts with unavailable times
  for (const unavailable of employee.unavailableTimes) {
    if (timesOverlap(shift.startTime, shift.endTime, unavailable.start, unavailable.end)) {
      return false;
    }
  }

  return true;
}

/**
 * Checks if two time ranges overlap.
 * Handles overnight shifts (e.g., 22:00 - 06:00).
 */
function timesOverlap(
  start1: string,
  end1: string,
  start2: string,
  end2: string
): boolean {
  const start1Mins = timeToMinutes(start1);
  const end1Mins = timeToMinutes(end1);
  const start2Mins = timeToMinutes(start2);
  const end2Mins = timeToMinutes(end2);

  // Handle overnight shifts by extending end time
  let e1 = end1Mins;
  let e2 = end2Mins;

  if (e1 <= start1Mins) e1 += 24 * 60; // Overnight shift 1
  if (e2 <= start2Mins) e2 += 24 * 60; // Overnight shift 2

  // Standard overlap check: ranges overlap if one starts before the other ends
  return start1Mins < e2 && e1 > start2Mins;
}

/**
 * Converts time string (HH:MM) to minutes since midnight.
 */
function timeToMinutes(time: string): number {
  // Handle "24:00" as midnight (end of day)
  if (time === "00:00" || time === "24:00") {
    return 24 * 60;
  }
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Validates a schedule and returns any issues found.
 */
export function validateSchedule(
  schedule: WeeklySchedule,
  employees: Employee[],
  shifts: Shift[]
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // Create employee lookup
  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  // Check each day
  for (const day of DAYS_OF_WEEK) {
    const assignments = schedule[day] || [];
    const employeeShifts = new Map<string, Assignment[]>();

    // Group by employee
    for (const assignment of assignments) {
      if (!employeeShifts.has(assignment.employeeId)) {
        employeeShifts.set(assignment.employeeId, []);
      }
      employeeShifts.get(assignment.employeeId)!.push(assignment);
    }

    // Check for double-booking
    for (const [empId, empAssignments] of employeeShifts) {
      if (empAssignments.length > 1) {
        issues.push(`${employeeMap.get(empId)?.name} has multiple shifts on ${day}`);
      }

      // Check unavailable day violations
      const employee = employeeMap.get(empId)!;
      for (const assignment of empAssignments) {
        if (employee.unavailableDays.includes(assignment.day)) {
          issues.push(
            `${employee.name} is scheduled on ${assignment.day} but marked unavailable`
          );
        }

        // Check unavailable time violations
        for (const unavailable of employee.unavailableTimes) {
          if (
            timesOverlap(
              assignment.startTime,
              assignment.endTime,
              unavailable.start,
              unavailable.end
            )
          ) {
            issues.push(
              `${employee.name} has shift conflict with unavailable time ${unavailable.start}-${unavailable.end} on ${assignment.day}`
            );
          }
        }
      }
    }

    // Check staffing requirements
    const shiftCoverage = new Map<string, number>();
    for (const assignment of assignments) {
      shiftCoverage.set(
        assignment.shiftId,
        (shiftCoverage.get(assignment.shiftId) || 0) + 1
      );
    }

    for (const shift of shifts) {
      const covered = shiftCoverage.get(shift.id) || 0;
      if (covered < shift.requiredEmployees) {
        issues.push(
          `${shift.name} on ${day} needs ${shift.requiredEmployees} employees, only ${covered} assigned`
        );
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

/**
 * Gets schedule statistics.
 */
export function getScheduleStats(
  schedule: WeeklySchedule,
  employees: Employee[]
): {
  totalAssignments: number;
  assignmentsPerEmployee: { employeeId: string; name: string; count: number }[];
  coverageByDay: { day: string; count: number }[];
} {
  const totalAssignments = Object.values(schedule).reduce(
    (sum, assignments) => sum + assignments.length,
    0
  );

  const employeeCounts = new Map<string, { name: string; count: number }>();
  for (const emp of employees) {
    employeeCounts.set(emp.id, { name: emp.name, count: 0 });
  }

  const dayCounts = new Map<string, number>();
  for (const day of DAYS_OF_WEEK) {
    dayCounts.set(day, 0);
  }

  // Count assignments
  for (const [day, assignments] of Object.entries(schedule)) {
    dayCounts.set(day, assignments.length);
    for (const assignment of assignments) {
      const emp = employeeCounts.get(assignment.employeeId)!;
      emp.count++;
    }
  }

  return {
    totalAssignments,
    assignmentsPerEmployee: Array.from(employeeCounts.entries()).map(
      ([id, data]) => ({
        employeeId: id,
        name: data.name,
        count: data.count,
      })
    ),
    coverageByDay: Array.from(dayCounts.entries()).map(([day, count]) => ({
      day,
      count,
    })),
  };
}
