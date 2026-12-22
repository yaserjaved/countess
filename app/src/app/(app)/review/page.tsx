import { Suspense } from "react";
import { ReviewScreen, ReviewSkeleton } from "@/components/review/review-screen";

// Rendered on the phone once the local session is read; nothing to validate on the server.
export const instant = false;

export const metadata = { title: "Review" };

// The id comes from ?id= so this shell is static and opens offline.
export default function Review() {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <ReviewScreen />
    </Suspense>
  );
}
