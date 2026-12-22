import { CountsScreen } from "./counts-screen";

export const metadata = { title: "Counts" };

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export default function CountsPage() {
  return <CountsScreen />;
}
