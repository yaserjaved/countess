import { CaptureFlow } from "@/components/scan/capture-flow";

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export const metadata = { title: "Delivery check" };

export default function ReceivingCapture() {
  return <CaptureFlow kind="receiving" />;
}
