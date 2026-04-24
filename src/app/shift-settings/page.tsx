"use client";

import { useState, useEffect } from "react";
import {
  loadShifts,
  saveShift,
  updateShift,
  deleteShift as deleteShiftFromDb,
} from "@/lib/schedule-service";

export interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  requiredEmployees: number;
  color: string;
}

const defaultShifts: Shift[] = [
  { id: "1", name: "Morning", startTime: "08:00", endTime: "16:00", requiredEmployees: 5, color: "blue" },
  { id: "2", name: "Afternoon", startTime: "16:00", endTime: "00:00", requiredEmployees: 4, color: "orange" },
  { id: "3", name: "Night", startTime: "00:00", endTime: "08:00", requiredEmployees: 3, color: "purple" },
];

const colorOptions = [
  { value: "blue", class: "bg-blue-500", label: "Blue" },
  { value: "green", class: "bg-green-500", label: "Green" },
  { value: "orange", class: "bg-orange-500", label: "Orange" },
  { value: "purple", class: "bg-purple-500", label: "Purple" },
  { value: "red", class: "bg-red-500", label: "Red" },
  { value: "pink", class: "bg-pink-500", label: "Pink" },
  { value: "indigo", class: "bg-indigo-500", label: "Indigo" },
  { value: "teal", class: "bg-teal-500", label: "Teal" },
];

export default function ShiftSettingsPage() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    loadShiftsFromDb();
  }, []);

  const loadShiftsFromDb = async () => {
    setIsLoading(true);
    const result = await loadShifts();
    setIsLoading(false);

    if (result.success && result.shifts && result.shifts.length > 0) {
      setShifts(result.shifts);
    } else {
      setShifts(defaultShifts);
    }
  };

  const showMessage = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleAddShift = () => {
    setEditingShift(null);
    setIsModalOpen(true);
  };

  const handleEditShift = (shift: Shift) => {
    setEditingShift(shift);
    setIsModalOpen(true);
  };

  const handleDeleteShift = async (id: string) => {
    if (deleteConfirmId === id) {
      const result = await deleteShiftFromDb(id);
      if (result.success) {
        setShifts(shifts.filter((s) => s.id !== id));
        showMessage("success", "Shift deleted successfully!");
      } else {
        showMessage("error", result.error || "Failed to delete shift");
      }
      setDeleteConfirmId(null);
    } else {
      setDeleteConfirmId(id);
    }
  };

  const handleSaveShift = async (shiftData: Omit<Shift, "id">) => {
    if (editingShift) {
      const result = await updateShift(editingShift.id, shiftData);
      if (result.success) {
        setShifts(shifts.map((s) =>
          s.id === editingShift.id ? { ...s, ...shiftData } : s
        ));
        showMessage("success", "Shift updated successfully!");
        setIsModalOpen(false);
      } else {
        showMessage("error", result.error || "Failed to update shift");
      }
    } else {
      const result = await saveShift(shiftData);
      if (result.success) {
        const newShift: Shift = {
          ...shiftData,
          id: result.shiftId!,
        };
        setShifts([...shifts, newShift]);
        showMessage("success", "Shift added successfully!");
        setIsModalOpen(false);
        await loadShiftsFromDb();
      } else {
        showMessage("error", result.error || "Failed to save shift");
      }
    }
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(":");
    const h = parseInt(hours);
    const ampm = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const calculateDuration = (start: string, end: string): string => {
    const [startHours, startMinutes] = start.split(":").map(Number);
    const [endHours, endMinutes] = end.split(":").map(Number);

    let startMins = startHours * 60 + startMinutes;
    let endMins = endHours * 60 + endMinutes;

    if (endMins <= startMins) {
      endMins += 24 * 60;
    }

    const diff = endMins - startMins;
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;

    if (hours === 0) return `${mins}m`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h ${mins}m`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Shift Settings</h1>
          <p className="mt-1 text-sm text-gray-500">Configure shift types ({shifts.length} shifts)</p>
        </div>
        <button
          onClick={handleAddShift}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PlusIcon className="h-4 w-4" />
          Add Shift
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

      {/* Loading State */}
      {isLoading && (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
          <div className="animate-spin mx-auto h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
          <p className="mt-4 text-gray-500">Loading shifts...</p>
        </div>
      )}

      {/* Shifts Grid */}
      {!isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shifts.map((shift) => (
            <ShiftCard
              key={shift.id}
              shift={shift}
              formatTime={formatTime}
              calculateDuration={calculateDuration}
              onEdit={handleEditShift}
              onDelete={handleDeleteShift}
              deleteConfirmId={deleteConfirmId}
            />
          ))}
        </div>
      )}

      {!isLoading && shifts.length === 0 && (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
          <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">No shifts yet</h3>
          <p className="mt-1 text-sm text-gray-500">Get started by creating your first shift</p>
          <button
            onClick={handleAddShift}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <PlusIcon className="h-4 w-4" />
            Add Shift
          </button>
        </div>
      )}

      {/* Shift Modal */}
      {isModalOpen && (
        <ShiftModal
          shift={editingShift}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveShift}
          colorOptions={colorOptions}
        />
      )}
    </div>
  );
}

function ShiftCard({
  shift,
  formatTime,
  calculateDuration,
  onEdit,
  onDelete,
  deleteConfirmId,
}: {
  shift: Shift;
  formatTime: (t: string) => string;
  calculateDuration: (s: string, e: string) => string;
  onEdit: (s: Shift) => void;
  onDelete: (id: string) => void;
  deleteConfirmId: string | null;
}) {
  const colorClasses: Record<string, string> = {
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    orange: "from-orange-500 to-orange-600",
    purple: "from-purple-500 to-purple-600",
    red: "from-red-500 to-red-600",
    pink: "from-pink-500 to-pink-600",
    indigo: "from-indigo-500 to-indigo-600",
    teal: "from-teal-500 to-teal-600",
  };

  const duration = calculateDuration(shift.startTime, shift.endTime);

  return (
    <div className="group relative overflow-hidden rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className={`absolute left-0 top-0 h-full w-1 bg-gradient-to-b ${colorClasses[shift.color]}`} />

      <button
        onClick={() => onDelete(shift.id)}
        className={`absolute right-3 top-3 rounded-lg p-1.5 transition-colors ${
          deleteConfirmId === shift.id
            ? "bg-red-100 text-red-600"
            : "text-gray-400 opacity-0 group-hover:opacity-100 hover:bg-gray-100 hover:text-gray-600"
        }`}
      >
        {deleteConfirmId === shift.id ? (
          <CheckIcon className="h-4 w-4" />
        ) : (
          <TrashIcon className="h-4 w-4" />
        )}
      </button>

      <div className="pr-8">
        <h3 className="text-lg font-semibold text-gray-900">{shift.name}</h3>

        <div className="mt-2 flex items-center gap-2 text-gray-600">
          <ClockIcon className="h-4 w-4 text-gray-400" />
          <span className="font-medium">
            {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
          </span>
        </div>

        <div className="mt-1 flex items-center gap-2 text-sm text-gray-500">
          <HourglassIcon className="h-4 w-4" />
          <span>{duration} duration</span>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1">
            <UsersIcon className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-700">
              {shift.requiredEmployees} required
            </span>
          </div>
        </div>
      </div>

      <button
        onClick={() => onEdit(shift)}
        className="mt-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-blue-600"
      >
        Edit Shift
      </button>

      {deleteConfirmId === shift.id && (
        <div className="absolute inset-x-0 bottom-0 bg-red-50 p-3 text-center">
          <p className="text-xs text-red-600">Click again to confirm delete</p>
        </div>
      )}
    </div>
  );
}

function ShiftModal({
  shift,
  onClose,
  onSave,
  colorOptions,
}: {
  shift: Shift | null;
  onClose: () => void;
  onSave: (data: Omit<Shift, "id">) => void;
  colorOptions: { value: string; class: string; label: string }[];
}) {
  const [formData, setFormData] = useState({
    name: shift?.name || "",
    startTime: shift?.startTime || "09:00",
    endTime: shift?.endTime || "17:00",
    requiredEmployees: shift?.requiredEmployees || 3,
    color: shift?.color || "blue",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData as Omit<Shift, "id">);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {shift ? "Edit Shift" : "Add Shift"}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700">Shift Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Morning, Night, Evening"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Start Time</label>
              <input
                type="time"
                required
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">End Time</label>
              <input
                type="time"
                required
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Required Employees: <span className="font-bold text-blue-600">{formData.requiredEmployees}</span>
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={formData.requiredEmployees}
              onChange={(e) => setFormData({ ...formData, requiredEmployees: parseInt(e.target.value) })}
              className="mt-2 w-full accent-blue-600"
            />
            <div className="mt-1 flex justify-between text-xs text-gray-500">
              <span>1</span>
              <span>10</span>
              <span>20</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Color</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: color.value })}
                  className={`h-8 w-8 rounded-full ${color.class} transition-transform ${
                    formData.color === color.value
                      ? "ring-2 ring-offset-2 ring-gray-400 scale-110"
                      : "hover:scale-105"
                  }`}
                  title={color.label}
                />
              ))}
            </div>
          </div>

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
              {shift ? "Save Changes" : "Add Shift"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>);
}

function ClockIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
}

function HourglassIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>);
}

function UsersIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>);
}

function TrashIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>);
}

function CheckIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>);
}

function CloseIcon({ className }: { className?: string }) {
  return (<svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>);
}
