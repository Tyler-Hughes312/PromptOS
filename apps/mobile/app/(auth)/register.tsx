import { AuthForm } from "@/src/components/AuthForm";
import { AuthScreenLayout } from "@/src/components/AuthScreenLayout";

export default function RegisterScreen() {
  return (
    <AuthScreenLayout subtitle="Create an account to get started">
      <AuthForm mode="register" />
    </AuthScreenLayout>
  );
}
