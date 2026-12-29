import { SettingsTabs } from '@/features/account/SettingsTabs';

// Settings: the account, MCP connectors, plan, usage and invoices under one title and one row of tabs
export default function SettingsLayout({ children }) {
  return (
    <div className="max-w-[1120px] mx-auto">
      <SettingsTabs />
      {children}
    </div>
  );
}
