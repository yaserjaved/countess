import { AuthGate } from "@/components/shell/auth-gate";

// Signed-in screens render on the phone once the local session is read (works offline), so the
// server prerender has nothing to validate for instant navigation here.
export const instant = false;

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AuthGate>{children}</AuthGate>;
}
