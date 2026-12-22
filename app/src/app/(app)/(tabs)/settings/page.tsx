import { SettingsScreen } from "./settings-screen";

export const metadata = { title: "Settings" };

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export default function SettingsPage() {
  return <SettingsScreen />;
}
