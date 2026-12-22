import { ScanScreen } from "./scan-screen";

export const metadata = { title: "Scan" };

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export default function ScanPage() {
  return <ScanScreen />;
}
