"use client";

import { useState, useEffect } from "react";
import {
  loadEmployees,
  saveEmployee,
  updateEmployee,
  deleteEmployee as deleteEmployeeFromDb,
} from "@/lib/schedule-service";

export interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
  role: string;
  status: "Active" | "Inactive" | "On Leave";
  unavailableDays: string[];
  unavailableTimes: { start: string; end: string }[];
}

const defaultEmployees: Employee[] = [
  {
    id: "1",
    name: "John Doe",
    email: "john@example.com",
    department: "Sales",
    role: "Manager",
    status: "Active",
    unavailableDays: ["Sunday"],
    unavailableTimes: [],
  },
  {
    id: "2",
    name: "Jane Smith",
    email: "jane@example.com",
    department: "Support",
    role: "Lead",
    status: "Active",
    unavailableDays: [],
    unavailableTimes: [{ start: "08:00", end: "10:00" }],
  },
  {
    id: "3",
    name: "Mike Johnson",
    email: "mike@example.com",
    department: "Engineering",
    role: "Developer",
    status: "On Leave",
    unavailableDays: ["Monday", "Wednesday", "Friday"],
    unavailableTimes: [],
  },
];

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Load employees from database on mount
  useEffect(() => {
    loadEmployeesFromDb();
  }, []);

  const loadEmployeesFromDb = async () => {
    setIsLoading(true);
    const result = await loadEmployees();
    setIsLoading(false);

    if (result.success && result.employees && result.employees.length > 0) {
      setEmployees(result.employees);
    } else {
      // Use default employees if none in database
      setEmployees(defaultEmployees);
    }
  };

  const showMessage = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch = emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = departmentFilter === "All" || emp.department === departmentFilter;
    const matchesStatus = statusFilter === "All" || emp.status === statusFilter;
    return matchesSearch && matchesDepartment && matchesStatus;
  });

  const handleAddEmployee = () => {
    setEditingEmployee(null);
    setIsModalOpen(true);
  };

  const handleEditEmployee = (employee: Employee) => {
    setEditingEmployee(employee);
    setIsModalOpen(true);
  };

  const handleDeleteEmployee = async (id: string) => {
    if (deleteConfirmId === id) {
      const result = await deleteEmployeeFromDb(id);
      if (result.success) {
        setEmployees(employees.filter((e) => e.id !== id));
        showMessage("success", "Employee deleted successfully!");
      } else {
        showMessage("error", result.error || "Failed to delete employee");
      }
      setDeleteConfirmId(null);
    } else {
      setDeleteConfirmId(id);
    }
  };

  const handleSaveEmployee = async (employeeData: Omit<Employee, "id">) => {
    if (editingEmployee) {
      // Update existing employee
      const result = await updateEmployee(editingEmployee.id, employeeData);
      if (result.success) {
        setEmployees(employees.map((e) => e.id === editingEmployee.id ? { ...e, ...employeeData } : e));
        showMessage("success", "Employee updated successfully!");
        setIsModalOpen(false);
      } else {
        showMessage("error", result.error || "Failed to update employee");
      }
    } else {
      // Add new employee
      const result = await saveEmployee(employeeData);
      if (result.success) {
        const newEmployee: Employee = {
          ...employeeData,
          id: result.employeeId!,
        };
        setEmployees([...employees, newEmployee]);
        showMessage("success", "Employee added successfully!");
        setIsModalOpen(false);
        // Reload to get the full employee record with timestamps
        await loadEmployeesFromDb();
      } else {
        showMessage("error", result.error || "Failed to save employee");
      }
    }
  };

  const departments = [...new Set(employees.map((e) => e.department))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
          <p className="mt-1 text-sm text-gray-500">Manage your team members ({employees.length})</p>
        </div>
        <button
          onClick={handleAddEmployee}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PlusIcon className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {/* Message Toast */}
      {message && (
        <div className={`rounded-lg p-4 ${message.type === "success" ? "bg-green-50" : "bg-red-50"}`}>
          <span className={`font-medium ${message.type === "success" ? "text-green-700" : "text-red-700"}`}>
            {message.text}
          </span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search employees..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-4 py-2 pl-10 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <div className="flex gap-2">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="On Leave">On Leave</option>
          </select>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
          <div className="animate-spin mx-auto h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
          <p className="mt-4 text-gray-500">Loading employees...</p>
        </div>
      )}

      {/* Employee Cards (Mobile) / Table (Desktop) */}
      {!isLoading && (
        <div className="space-y-4">
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-gray-200 bg-white lg:block">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Employee</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Department</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Unavailable</th>
                  <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {filteredEmployees.map((employee) => (
                  <EmployeeRow
                    key={employee.id}
                    employee={employee}
                    onEdit={handleEditEmployee}
                    onDelete={handleDeleteEmployee}
                    deleteConfirmId={deleteConfirmId}
                  />
                ))}
              </tbody>
            </table>
            {filteredEmployees.length === 0 && (
              <div className="p-8 text-center text-gray-500">No employees found</div>
            )}
          </div>

          {/* Mobile Cards */}
          <div className="space-y-4 lg:hidden">
            {filteredEmployees.map((employee) => (
              <EmployeeCard
                key={employee.id}
                employee={employee}
                onEdit={handleEditEmployee}
                onDelete={handleDeleteEmployee}
                deleteConfirmId={deleteConfirmId}
              />
            ))}
            {filteredEmployees.length === 0 && (
              <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-500">
                No employees found
              </div>
            )}
          </div>
        </div>
      )}

      {/* Employee Modal */}
      {isModalOpen && (
        <EmployeeModal
          employee={editingEmployee}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveEmployee}
        />
      )}
    </div>
  );
}

function EmployeeRow({
  employee,
  onEdit,
  onDelete,
  deleteConfirmId,
}: {
  employee: Employee;
  onEdit: (e: Employee) => void;
  onDelete: (id: string) => void;
  deleteConfirmId: string | null;
}) {
  const statusColors: Record<string, string> = {
    Active: "bg-green-100 text-green-700",
    Inactive: "bg-gray-100 text-gray-700",
    "On Leave": "bg-yellow-100 text-yellow-700",
  };

  const unavailableCount = employee.unavailableDays.length + employee.unavailableTimes.length;

  return (
    <tr className="hover:bg-gray-50">
      <td className="whitespace-nowrap px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-medium text-blue-600">
            {employee.name.split(" ").map((n) => n[0]).join("")}
          </div>
          <div>
            <p className="font-medium text-gray-900">{employee.name}</p>
            <p className="text-sm text-gray-500">{employee.email}</p>
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{employee.department}</td>
      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{employee.role}</td>
      <td className="whitespace-nowrap px-6 py-4">
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[employee.status]}`}>
          {employee.status}
        </span>
      </td>
      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
        {unavailableCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs">
            <CalendarIcon className="h-3 w-3" />
            {unavailableCount} restrictions
          </span>
        ) : (
          <span className="text-gray-400">None</span>
        )}
      </td>
      <td className="whitespace-nowrap px-6 py-4 text-right">
        <div className="flex justify-end gap-2">
          <button
            onClick={() => onEdit(employee)}
            className="text-blue-600 hover:text-blue-800"
          >
            Edit
          </button>
          <button
            onClick={() => onDelete(employee.id)}
            className={`hover:text-red-800 ${deleteConfirmId === employee.id ? "text-red-600 font-medium" : "text-gray-400"}`}
          >
            {deleteConfirmId === employee.id ? "Confirm?" : "Delete"}
          </button>
        </div>
      </td>
    </tr>
  );
}

function EmployeeCard({
  employee,
  onEdit,
  onDelete,
  deleteConfirmId,
}: {
  employee: Employee;
  onEdit: (e: Employee) => void;
  onDelete: (id: string) => void;
  deleteConfirmId: string | null;
}) {
  const statusColors: Record<string, string> = {
    Active: "bg-green-100 text-green-700",
    Inactive: "bg-gray-100 text-gray-700",
    "On Leave": "bg-yellow-100 text-yellow-700",
  };

  const unavailableCount = employee.unavailableDays.length + employee.unavailableTimes.length;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-lg font-medium text-blue-600">
            {employee.name.split(" ").map((n) => n[0]).join("")}
          </div>
          <div>
            <p className="font-semibold text-gray-900">{employee.name}</p>
            <p className="text-sm text-gray-500">{employee.email}</p>
          </div>
        </div>
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[employee.status]}`}>
          {employee.status}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div>
          <span className="text-gray-500">Department:</span>
          <span className="ml-2 font-medium text-gray-900">{employee.department}</span>
        </div>
        <div>
          <span className="text-gray-500">Role:</span>
          <span className="ml-2 font-medium text-gray-900">{employee.role}</span>
        </div>
      </div>
      {unavailableCount > 0 && (
        <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
          <CalendarIcon className="h-4 w-4" />
          <span>{unavailableCount} time restrictions</span>
        </div>
      )}
      <div className="mt-4 flex gap-3 border-t border-gray-100 pt-3">
        <button
          onClick={() => onEdit(employee)}
          className="flex-1 rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-100"
        >
          Edit
        </button>
        <button
          onClick={() => onDelete(employee.id)}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${
            deleteConfirmId === employee.id
              ? "bg-red-600 text-white hover:bg-red-700"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {deleteConfirmId === employee.id ? "Confirm Delete" : "Delete"}
        </button>
      </div>
    </div>
  );
}

function EmployeeModal({
  employee,
  onClose,
  onSave,
}: {
  employee: Employee | null;
  onClose: () => void;
  onSave: (data: Omit<Employee, "id">) => void;
}) {
  const [formData, setFormData] = useState({
    name: employee?.name || "",
    email: employee?.email || "",
    department: employee?.department || "Sales",
    role: employee?.role || "",
    status: employee?.status || "Active",
    unavailableDays: employee?.unavailableDays || [],
    unavailableTimes: employee?.unavailableTimes || [],
  });
  const [newTime, setNewTime] = useState({ start: "", end: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData as Omit<Employee, "id">);
  };

  const toggleDay = (day: string) => {
    setFormData((prev) => ({
      ...prev,
      unavailableDays: prev.unavailableDays.includes(day)
        ? prev.unavailableDays.filter((d) => d !== day)
        : [...prev.unavailableDays, day],
    }));
  };

  const addTimeRestriction = () => {
    if (newTime.start && newTime.end) {
      setFormData((prev) => ({
        ...prev,
        unavailableTimes: [...prev.unavailableTimes, newTime],
      }));
      setNewTime({ start: "", end: "" });
    }
  };

  const removeTimeRestriction = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      unavailableTimes: prev.unavailableTimes.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {employee ? "Edit Employee" : "Add Employee"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <CloseIcon className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Department *</label>
              <select
                required
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="Sales">Sales</option>
                <option value="Support">Support</option>
                <option value="Engineering">Engineering</option>
                <option value="Marketing">Marketing</option>
                <option value="HR">HR</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Role *</label>
              <input
                type="text"
                required
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="e.g., Manager, Developer"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Status</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as Employee["status"] })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>
          </div>

          {/* Unavailable Days */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Unavailable Days</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {daysOfWeek.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                    formData.unavailableDays.includes(day)
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          {/* Unavailable Times */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Unavailable Time Ranges</label>
            <div className="mt-2 flex gap-2">
              <input
                type="time"
                value={newTime.start}
                onChange={(e) => setNewTime({ ...newTime, start: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <span className="flex items-center text-gray-400">to</span>
              <input
                type="time"
                value={newTime.end}
                onChange={(e) => setNewTime({ ...newTime, end: e.target.value })}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={addTimeRestriction}
                className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Add
              </button>
            </div>
            {formData.unavailableTimes.length > 0 && (
              <div className="mt-3 space-y-2">
                {formData.unavailableTimes.map((time, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2"
                  >
                    <span className="text-sm text-gray-700">
                      {time.start} - {time.end}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeTimeRestriction(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {employee ? "Save Changes" : "Add Employee"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Icons
function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
