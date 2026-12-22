import { Suspense } from "react";
import { LoginScreen } from "./login-screen";

export const metadata = { title: "Sign in" };

export default function Login() {
  return (
    <Suspense>
      <LoginScreen />
    </Suspense>
  );
}
