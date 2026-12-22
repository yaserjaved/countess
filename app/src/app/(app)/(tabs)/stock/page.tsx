import { StockScreen } from "./stock-screen";

export const metadata = { title: "Stock" };

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export default function StockPage() {
  return <StockScreen />;
}
