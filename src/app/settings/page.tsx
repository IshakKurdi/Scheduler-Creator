export default function SettingsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage application preferences</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Settings */}
        <div className="space-y-6 lg:col-span-2">
          {/* General Settings */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900">General</h2>
            <div className="mt-4 space-y-4">
              <SettingRow
                label="Company Name"
                description="Your organization name"
              >
                <input
                  type="text"
                  defaultValue="Acme Corporation"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </SettingRow>
              <SettingRow
                label="Timezone"
                description="Default timezone for scheduling"
              >
                <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  <option>UTC-5 (Eastern Time)</option>
                  <option>UTC-6 (Central Time)</option>
                  <option>UTC-7 (Mountain Time)</option>
                  <option>UTC-8 (Pacific Time)</option>
                </select>
              </SettingRow>
              <SettingRow
                label="Week Start"
                description="First day of the work week"
              >
                <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  <option>Monday</option>
                  <option>Sunday</option>
                </select>
              </SettingRow>
            </div>
          </div>

          {/* Notification Settings */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900">Notifications</h2>
            <div className="mt-4 space-y-4">
              <ToggleSetting
                label="Email Notifications"
                description="Receive schedule updates via email"
                enabled
              />
              <ToggleSetting
                label="Shift Change Alerts"
                description="Get notified when shifts are modified"
                enabled
              />
              <ToggleSetting
                label="Weekly Summary"
                description="Receive weekly schedule summary"
                enabled={false}
              />
            </div>
          </div>

          {/* Language & Region */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900">Language & Region</h2>
            <div className="mt-4 space-y-4">
              <SettingRow label="Language" description="Interface language">
                <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  <option>English</option>
                  <option>Arabic (العربية)</option>
                  <option>Spanish</option>
                  <option>French</option>
                </select>
              </SettingRow>
              <SettingRow label="Layout Direction" description="Text and layout direction">
                <select className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500">
                  <option>Left to Right (LTR)</option>
                  <option>Right to Left (RTL)</option>
                </select>
              </SettingRow>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Profile */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-600">
                AU
              </div>
              <div>
                <p className="font-semibold text-gray-900">Admin User</p>
                <p className="text-sm text-gray-500">admin@example.com</p>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
            <div className="mt-4 space-y-2">
              <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">
                Export Data
              </button>
              <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">
                Import Data
              </button>
              <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50">
                Reset Preferences
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h2 className="text-lg font-semibold text-red-900">Danger Zone</h2>
            <p className="mt-1 text-sm text-red-600">Irreversible actions</p>
            <button className="mt-4 w-full rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100">
              Delete All Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div>
        <p className="font-medium text-gray-900">{label}</p>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div className="sm:w-48">{children}</div>
    </div>
  );
}

function ToggleSetting({
  label,
  description,
  enabled,
}: {
  label: string;
  description: string;
  enabled: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="font-medium text-gray-900">{label}</p>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div
        className={`relative h-6 w-11 rounded-full transition-colors ${
          enabled ? "bg-blue-600" : "bg-gray-200"
        }`}
      >
        <div
          className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            enabled ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </div>
    </div>
  );
}
