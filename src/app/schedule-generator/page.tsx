export default function ScheduleGeneratorPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Schedule Generator</h1>
        <p className="mt-1 text-sm text-gray-500">Create and manage work schedules</p>
      </div>

      {/* Generator Form */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-900">Generate New Schedule</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Week Starting</label>
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Department</label>
            <select className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
              <option>All Departments</option>
              <option>Sales</option>
              <option>Support</option>
              <option>Engineering</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Shift Template</label>
            <select className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
              <option>Standard 8-hour</option>
              <option>12-hour shifts</option>
              <option>Part-time</option>
              <option>Custom</option>
            </select>
          </div>
          <div className="flex items-end">
            <button className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              Generate Schedule
            </button>
          </div>
        </div>
      </div>

      {/* Calendar View */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Weekly Schedule</h2>
          <div className="flex items-center gap-2">
            <button className="rounded-lg border border-gray-300 px-3 py-1 text-sm hover:bg-gray-50">
              Previous Week
            </button>
            <span className="text-sm font-medium text-gray-700">Jan 15 - Jan 21, 2024</span>
            <button className="rounded-lg border border-gray-300 px-3 py-1 text-sm hover:bg-gray-50">
              Next Week
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Shift</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Mon</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Tue</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Wed</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Thu</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Fri</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Sat</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Sun</th>
              </tr>
            </thead>
            <tbody>
              <ScheduleRow shift="Morning" times="6AM-2PM" />
              <ScheduleRow shift="Afternoon" times="2PM-10PM" />
              <ScheduleRow shift="Night" times="10PM-6AM" />
            </tbody>
          </table>
        </div>
      </div>

      {/* Coverage Summary */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <CoverageCard title="Total Shifts" value="21" subtitle="7 days x 3 shifts" />
        <CoverageCard title="Assigned" value="18" subtitle="85% coverage" />
        <CoverageCard title="Unfilled" value="3" subtitle="Needs attention" warning />
      </div>
    </div>
  );
}

function ScheduleRow({ shift, times }: { shift: string; times: string }) {
  return (
    <tr className="border-b border-gray-100">
      <td className="px-4 py-4">
        <p className="font-medium text-gray-900">{shift}</p>
        <p className="text-sm text-gray-500">{times}</p>
      </td>
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
        <td key={day} className="px-4 py-4">
          <div className="rounded-lg bg-blue-50 p-2">
            <p className="text-sm font-medium text-blue-900">John D.</p>
            <p className="text-xs text-blue-600">Jane S.</p>
          </div>
        </td>
      ))}
    </tr>
  );
}

function CoverageCard({
  title,
  value,
  subtitle,
  warning,
}: {
  title: string;
  value: string;
  subtitle: string;
  warning?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-6 ${warning ? "border-yellow-200 bg-yellow-50" : "border-gray-200 bg-white"}`}>
      <p className={`text-sm ${warning ? "text-yellow-600" : "text-gray-500"}`}>{title}</p>
      <p className={`mt-2 text-3xl font-bold ${warning ? "text-yellow-700" : "text-gray-900"}`}>{value}</p>
      <p className={`mt-1 text-sm ${warning ? "text-yellow-600" : "text-gray-500"}`}>{subtitle}</p>
    </div>
  );
}
