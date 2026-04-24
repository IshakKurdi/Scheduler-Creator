"use client";

import { useState, useEffect } from "react";
import {
  generateWeeklySchedule,
  validateSchedule,
  getScheduleStats,
  type Employee as SchedulerEmployee,
  type Shift as SchedulerShift,
  type WeeklySchedule,
  type Assignment,
} from "@/lib/scheduler";
import {
  saveSchedule,
  loadSchedule,
  updateSchedule,
  listSchedules,
  loadEmployees,
  loadShifts,
} from "@/lib/schedule-service";
import type { Schedule } from "@/lib/database.types";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function Dashboard() {
  const [schedule, setSchedule] = useState<WeeklySchedule | null>(null);
  const [isGenerated, setIsGenerated] = useState(false);
  const [validation, setValidation] = useState<{ valid: boolean; issues: string[] } | null>(null);
  const [editingCell, setEditingCell] = useState<{ day: string; shiftId: string } | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);

  // Data from database
  const [employees, setEmployees] = useState<SchedulerEmployee[]>([]);
  const [shifts, setShifts] = useState<SchedulerShift[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);

  // Database state
  const [currentScheduleId, setCurrentScheduleId] = useState<string | null>(null);
  const [savedSchedules, setSavedSchedules] = useState<Schedule[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [scheduleName, setScheduleName] = useState("");
  const [weekStartDate, setWeekStartDate] = useState(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    return new Date(today.setDate(diff)).toISOString().split("T")[0];
  });

  // Load employees and shifts on mount
  useEffect(() => {
    loadData();
  }, []);

  // Load last schedule after employees/shifts are loaded
  useEffect(() => {
    if (employees.length > 0 && shifts.length > 0) {
      loadLastSchedule();
    }
  }, [employees, shifts]);

  // Re-validate schedule when employees/shifts change and schedule exists
  useEffect(() => {
    if (schedule && employees.length > 0 && shifts.length > 0) {
      const val = validateSchedule(schedule, employees, shifts);
      setValidation(val);
    }
  }, [employees, shifts, schedule]);

  // Auto-save schedule when it changes
  useEffect(() => {
    if (schedule && isGenerated) {
      const lastSchedule = {
        schedule,
        weekStartDate,
        timestamp: Date.now(),
      };
      if (typeof window !== "undefined") {
        localStorage.setItem("scheduler_last_schedule", JSON.stringify(lastSchedule));
      }
    }
  }, [schedule, isGenerated, weekStartDate]);

  const loadData = async () => {
    setIsDataLoading(true);
    const [empResult, shiftsResult] = await Promise.all([loadEmployees(), loadShifts()]);
    setIsDataLoading(false);

    if (empResult.success && empResult.employees) {
      setEmployees(empResult.employees.map((e) => ({
        id: e.id,
        name: e.name,
        unavailableDays: e.unavailableDays || [],
        unavailableTimes: e.unavailableTimes || [],
      })));
    }

    if (shiftsResult.success && shiftsResult.shifts) {
      setShifts(shiftsResult.shifts.map((s) => ({
        id: s.id,
        name: s.name,
        startTime: s.startTime,
        endTime: s.endTime,
        requiredEmployees: s.requiredEmployees,
      })));
    }
  };

  const loadLastSchedule = async () => {
    if (typeof window === "undefined") return;

    const saved = localStorage.getItem("scheduler_last_schedule");
    if (saved) {
      try {
        const { schedule: savedSchedule, weekStartDate: savedDate } = JSON.parse(saved);
        setSchedule(savedSchedule);
        setIsGenerated(true);
        if (savedDate) setWeekStartDate(savedDate);

        // Validate the loaded schedule (only if employees and shifts are loaded)
        if (employees.length > 0 && shifts.length > 0) {
          const val = validateSchedule(savedSchedule, employees, shifts);
          setValidation(val);
        }
      } catch (e) {
        console.error("Failed to load last schedule:", e);
      }
    }
  };

  const showMessage = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleGenerate = () => {
    if (employees.length === 0 || shifts.length === 0) {
      showMessage("error", "No employees or shifts available");
      return;
    }
    const newSchedule = generateWeeklySchedule(employees, shifts);
    setSchedule(newSchedule);
    setIsGenerated(true);
    const val = validateSchedule(newSchedule, employees, shifts);
    setValidation(val);
    setEditingCell(null);
    setSelectedAssignment(null);
    setCurrentScheduleId(null);
  };

  const handleRegenerate = () => {
    console.log("Regenerate clicked", { employees: employees.length, shifts: shifts.length, isGenerated });
    if (employees.length === 0 || shifts.length === 0) {
      showMessage("error", "No employees or shifts available");
      return;
    }
    const newSchedule = generateWeeklySchedule(employees, shifts);
    console.log("Generated schedule:", newSchedule);
    setSchedule(newSchedule);
    setIsGenerated(true);
    const val = validateSchedule(newSchedule, employees, shifts);
    setValidation(val);
    setEditingCell(null);
    setSelectedAssignment(null);
    setCurrentScheduleId(null);
  };

  const handleClear = () => {
    setSchedule(null);
    setIsGenerated(false);
    setValidation(null);
    setEditingCell(null);
    setSelectedAssignment(null);
    setCurrentScheduleId(null);
  };

  const handleCellClick = (day: string, shiftId: string) => {
    if (!schedule) return;
    setEditingCell({ day, shiftId });
    setSelectedAssignment(null);
  };

  const handleAssignmentSelect = (assignment: Assignment | null) => {
    setSelectedAssignment(assignment);
  };

  const handleSaveAssignment = () => {
    if (!schedule || !editingCell || !selectedAssignment) return;

    const { day, shiftId } = editingCell;
    const shift = shifts.find((s) => s.id === shiftId);
    if (!shift) return;

    setSchedule((prev) => {
      if (!prev) return null;

      const newSchedule = { ...prev };
      const dayAssignments = [...(newSchedule[day] || [])];

      const filteredAssignments = dayAssignments.filter(
        (a) => a.employeeId !== selectedAssignment.employeeId
      );

      const otherShiftAssignments = filteredAssignments.filter(
        (a) => a.shiftId !== shiftId
      );

      otherShiftAssignments.push(selectedAssignment);

      newSchedule[day] = otherShiftAssignments;
      return newSchedule;
    });

    const updatedSchedule = { ...schedule };
    const dayAssignments = [...(updatedSchedule[editingCell.day] || [])];
    const filteredAssignments = dayAssignments.filter(
      (a) => a.employeeId !== selectedAssignment.employeeId
    );
    const otherShiftAssignments = filteredAssignments.filter(
      (a) => a.shiftId !== editingCell.shiftId
    );
    otherShiftAssignments.push(selectedAssignment);
    updatedSchedule[editingCell.day] = otherShiftAssignments;

    const val = validateSchedule(updatedSchedule, employees, shifts);
    setValidation(val);

    setEditingCell(null);
    setSelectedAssignment(null);
  };

  const handleCancelEdit = () => {
    setEditingCell(null);
    setSelectedAssignment(null);
  };

  // Database operations
  const handleSaveToDatabase = async () => {
    if (!schedule) return;
    setIsLoading(true);

    const result = await saveSchedule(schedule, weekStartDate, scheduleName || undefined);

    setIsLoading(false);
    if (result.success) {
      setCurrentScheduleId(result.scheduleId || null);
      showMessage("success", "Schedule saved successfully!");
      setShowSaveModal(false);
      loadSavedSchedules();
    } else {
      showMessage("error", result.error || "Failed to save schedule");
    }
  };

  const handleUpdateSchedule = async () => {
    if (!schedule || !currentScheduleId) return;
    setIsLoading(true);

    const result = await updateSchedule(currentScheduleId, schedule);

    setIsLoading(false);
    if (result.success) {
      showMessage("success", "Schedule updated successfully!");
    } else {
      showMessage("error", result.error || "Failed to update schedule");
    }
  };

  const handleLoadSchedule = async (scheduleId: string) => {
    setIsLoading(true);
    const result = await loadSchedule(scheduleId);

    setIsLoading(false);
    if (result.success && result.assignments) {
      setSchedule(result.assignments);
      setCurrentScheduleId(scheduleId);
      setIsGenerated(true);
      const val = validateSchedule(result.assignments, employees, shifts);
      setValidation(val);
      showMessage("success", "Schedule loaded successfully!");
    } else {
      showMessage("error", result.error || "Failed to load schedule");
    }
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    if (!confirm("Are you sure you want to delete this schedule?")) return;

    setIsLoading(true);
    const { success, error } = await import("@/lib/schedule-service").then(m => m.deleteSchedule(scheduleId));
    setIsLoading(false);

    if (success) {
      showMessage("success", "Schedule deleted successfully!");
      loadSavedSchedules();
      if (currentScheduleId === scheduleId) {
        setCurrentScheduleId(null);
        setSchedule(null);
        setIsGenerated(false);
      }
    } else {
      showMessage("error", error || "Failed to delete schedule");
    }
  };

  const loadSavedSchedules = async () => {
    const result = await listSchedules();
    if (result.success && result.schedules) {
      setSavedSchedules(result.schedules);
    }
  };

  const handleOpenSaveModal = () => {
    if (currentScheduleId) {
      handleUpdateSchedule();
    } else {
      setShowSaveModal(true);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = async () => {
    if (!schedule) return;

    // Open print dialog which allows saving as PDF
    window.print();
  };

  const stats = schedule ? getScheduleStats(schedule, employees) : null;

  if (isDataLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin mx-auto h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
          <p className="mt-4 text-gray-500">Loading data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Print Header - Only visible when printing */}
      <div className="hidden print:block print:mb-6">
        <h1 className="text-2xl font-bold">Employee Schedule</h1>
        <p className="text-sm">Week of {weekStartDate}</p>
        <p className="text-xs text-gray-500">Generated: {new Date().toLocaleDateString()}</p>
      </div>

      {/* Screen Header */}
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Weekly Schedule Overview</p>
      </div>

      {/* Message Toast */}
      {message && (
        <div className={`rounded-lg p-4 ${message.type === "success" ? "bg-green-50" : "bg-red-50"}`}>
          <span className={`font-medium ${message.type === "success" ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleGenerate}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PlusIcon className="h-4 w-4" />
          Generate Schedule
        </button>
        <button
          onClick={handleRegenerate}
          disabled={!isGenerated}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshIcon className="h-4 w-4" />
          Regenerate
        </button>
        <button
          onClick={currentScheduleId ? handleUpdateSchedule : handleOpenSaveModal}
          disabled={!isGenerated || isLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <SaveIcon className="h-4 w-4" />
          {currentScheduleId ? "Update Schedule" : "Save Schedule"}
        </button>
        <button
          onClick={handleClear}
          disabled={!isGenerated || isLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <TrashIcon className="h-4 w-4" />
          Clear
        </button>
        <button
          onClick={loadSavedSchedules}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
        >
          <FolderIcon className="h-4 w-4" />
          Load Schedules
        </button>
        <button
          onClick={handlePrint}
          disabled={!isGenerated}
          className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed print:hidden"
        >
          <PrinterIcon className="h-4 w-4" />
          Print
        </button>
        <button
          onClick={handleExportPDF}
          disabled={!isGenerated}
          className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed print:hidden"
        >
          <DownloadIcon className="h-4 w-4" />
          Export PDF
        </button>
      </div>

      {/* Validation Status */}
      {validation && (
        <div className={`rounded-lg p-4 ${validation.valid ? "bg-green-50" : "bg-red-50"}`}>
          <div className="flex items-center gap-2">
            {validation.valid ? (
              <CheckCircleIcon className="h-5 w-5 text-green-600" />
            ) : (
              <AlertCircleIcon className="h-5 w-5 text-red-600" />
            )}
            <span className={`font-medium ${validation.valid ? "text-green-700" : "text-red-700"}`}>
              {validation.valid ? "Schedule is valid" : `Schedule has ${validation.issues.length} issue(s)`}
            </span>
          </div>
          {!validation.valid && (
            <ul className="mt-2 list-disc pl-5 text-sm text-red-600">
              {validation.issues.slice(0, 5).map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
              {validation.issues.length > 5 && (
                <li>...and {validation.issues.length - 5} more</li>
              )}
            </ul>
          )}
        </div>
      )}

      {/* Saved Schedules List */}
      {savedSchedules.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-700">Saved Schedules</h2>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {savedSchedules.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{s.name || "Untitled"}</p>
                  <p className="text-xs text-gray-500">Week of {s.week_start_date}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleLoadSchedule(s.id)}
                    className="text-xs text-blue-600 hover:text-blue-800"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => handleDeleteSchedule(s.id)}
                    className="text-xs text-red-600 hover:text-red-800"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Assignments" value={stats.totalAssignments.toString()} icon={DocumentIcon} />
          <StatCard title="Employees" value={employees.length.toString()} icon={UsersIcon} />
          <StatCard title="Shift Types" value={shifts.length.toString()} icon={ClockIcon} />
          <StatCard title="Days Covered" value={DAYS_OF_WEEK.length.toString()} icon={CalendarIcon} />
        </div>
      )}

      {/* Weekly Schedule Table */}
      {schedule ? (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white print:rounded-none print:border-black">
          <table className="min-w-full print:text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="sticky left-0 z-10 bg-gray-50 px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Shift
                </th>
                {DAYS_OF_WEEK.map((day) => (
                  <th
                    key={day}
                    className="px-2 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500 min-w-[140px]"
                  >
                    {day.slice(0, 3)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {shifts.map((shift) => (
                <tr key={shift.id}>
                  <td className="sticky left-0 z-10 bg-white px-4 py-3 text-sm font-medium text-gray-900 border-r border-gray-200">
                    <div>
                      <div className="font-medium">{shift.name}</div>
                      <div className="text-xs text-gray-500">{shift.startTime} - {shift.endTime}</div>
                      <div className="text-xs text-blue-600">{shift.requiredEmployees} required</div>
                    </div>
                  </td>
                  {DAYS_OF_WEEK.map((day) => {
                    const assignments = schedule[day]?.filter((a) => a.shiftId === shift.id) || [];
                    const isEditing = editingCell?.day === day && editingCell?.shiftId === shift.id;
                    return (
                      <td key={day} className="px-2 py-2 align-top">
                        {isEditing ? (
                          <EditCell
                            day={day}
                            shift={shift}
                            schedule={schedule}
                            employees={employees}
                            selectedAssignment={selectedAssignment}
                            onSelect={handleAssignmentSelect}
                            onSave={handleSaveAssignment}
                            onCancel={handleCancelEdit}
                          />
                        ) : (
                          <div
                            className="space-y-1 cursor-pointer"
                            onClick={() => handleCellClick(day, shift.id)}
                          >
                            {assignments.length > 0 ? (
                              assignments.map((assignment, idx) => (
                                <div
                                  key={idx}
                                  className="group relative rounded bg-blue-50 px-2 py-1.5 text-xs hover:bg-blue-100 transition-colors"
                                >
                                  <span className="font-medium text-blue-900">{assignment.employeeName}</span>
                                  <span className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-600">
                                    <PencilIcon className="h-3 w-3" />
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="rounded border-2 border-dashed border-gray-200 bg-gray-50 px-2 py-3 text-center text-xs text-gray-400 hover:border-blue-300 hover:bg-blue-50 transition-colors">
                                <span className="block">+ Add</span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
          <CalendarIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">No schedule generated</h3>
          {employees.length === 0 ? (
            <p className="mt-1 text-sm text-orange-600">Add employees first to generate a schedule</p>
          ) : shifts.length === 0 ? (
            <p className="mt-1 text-sm text-orange-600">Add shifts first to generate a schedule</p>
          ) : (
            <p className="mt-1 text-sm text-gray-500">Click Generate to create a weekly schedule</p>
          )}
          <button
            onClick={handleGenerate}
            disabled={employees.length === 0 || shifts.length === 0}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlusIcon className="h-4 w-4" />
            Generate Schedule
          </button>
        </div>
      )}

      {/* Employee Workload Summary */}
      {stats && (
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-gray-900">Employee Workload</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.assignmentsPerEmployee
              .sort((a, b) => b.count - a.count)
              .map((emp) => (
                <div
                  key={emp.employeeId}
                  className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-3"
                >
                  <span className="text-sm font-medium text-gray-900">{emp.name}</span>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-sm font-medium text-blue-700">
                    {emp.count} shifts
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowSaveModal(false)} />
          <div className="relative z-10 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Save Schedule</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Schedule Name (optional)</label>
                <input
                  type="text"
                  value={scheduleName}
                  onChange={(e) => setScheduleName(e.target.value)}
                  placeholder="e.g., Week 1 - January"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Week Start Date</label>
                <input
                  type="date"
                  value={weekStartDate}
                  onChange={(e) => setWeekStartDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveToDatabase}
                  disabled={isLoading}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isLoading ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EditCell({
  day,
  shift,
  schedule,
  employees,
  selectedAssignment,
  onSelect,
  onSave,
  onCancel,
}: {
  day: string;
  shift: SchedulerShift;
  schedule: WeeklySchedule;
  employees: SchedulerEmployee[];
  selectedAssignment: Assignment | null;
  onSelect: (a: Assignment | null) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const dayAssignments = schedule[day] || [];
  const assignedEmployeeIds = new Set(dayAssignments.map((a) => a.employeeId));

  const availableEmployees = employees.filter((emp) => {
    if (assignedEmployeeIds.has(emp.id) && (!selectedAssignment || selectedAssignment.employeeId !== emp.id)) {
      return false;
    }
    if (emp.unavailableDays.includes(day)) {
      return false;
    }
    for (const unavailable of emp.unavailableTimes) {
      if (timesOverlap(shift.startTime, shift.endTime, unavailable.start, unavailable.end)) {
        return false;
      }
    }
    return true;
  });

  const currentAssignments = dayAssignments.filter((a) => a.shiftId === shift.id);

  return (
    <div className="rounded-lg border-2 border-blue-500 bg-blue-50 p-2">
      <div className="space-y-2">
        {currentAssignments.length > 0 && (
          <div className="space-y-1">
            <span className="text-xs font-medium text-gray-600">Current:</span>
            {currentAssignments.map((a, idx) => (
              <div
                key={idx}
                className={`rounded px-2 py-1 text-xs ${
                  selectedAssignment?.employeeId === a.employeeId
                    ? "bg-green-200 text-green-900"
                    : "bg-blue-100 text-blue-900"
                }`}
              >
                {a.employeeName}
              </div>
            ))}
          </div>
        )}

        <div>
          <span className="text-xs font-medium text-gray-600">Replace with:</span>
          <select
            value={selectedAssignment?.employeeId || ""}
            onChange={(e) => {
              const emp = employees.find((emp) => emp.id === e.target.value);
              if (emp) {
                onSelect({
                  employeeId: emp.id,
                  employeeName: emp.name,
                  shiftId: shift.id,
                  shiftName: shift.name,
                  day,
                  startTime: shift.startTime,
                  endTime: shift.endTime,
                });
              } else {
                onSelect(null);
              }
            }}
            className="mt-1 w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Select employee...</option>
            {availableEmployees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            onClick={onSave}
            disabled={!selectedAssignment}
            className="flex-1 rounded bg-blue-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save
          </button>
          <button
            onClick={onCancel}
            className="flex-1 rounded border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
        </div>
        <div className="rounded-lg bg-blue-50 p-3">
          <Icon className="h-6 w-6 text-blue-600" />
        </div>
      </div>
    </div>
  );
}

function timesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
  const start1Mins = timeToMinutes(start1);
  const end1Mins = timeToMinutes(end1);
  const start2Mins = timeToMinutes(start2);
  const end2Mins = timeToMinutes(end2);

  let e1 = end1Mins;
  let e2 = end2Mins;

  if (e1 <= start1Mins) e1 += 24 * 60;
  if (e2 <= start2Mins) e2 += 24 * 60;

  return start1Mins < e2 && e1 > start2Mins;
}

function timeToMinutes(time: string): number {
  if (time === "00:00" || time === "24:00") return 24 * 60;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function PlusIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>);
}

function RefreshIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>);
}

function TrashIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>);
}

function SaveIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>);
}

function FolderIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>);
}

function CheckCircleIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
}

function AlertCircleIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
}

function UsersIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>);
}

function ClockIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
}

function DocumentIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>);
}

function CalendarIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>);
}

function PencilIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>);
}

function PrinterIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>);
}

function DownloadIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>);
}
