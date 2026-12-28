"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AppShell";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  const router = useRouter();
  const { user, loaded } = useAuth();

  useEffect(() => {
    if (loaded && user) {
      router.replace("/");
    }
  }, [loaded, user, router]);

  if (!loaded || user) {
    return (
      <div className="flex items-center justify-center py-28 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return <LoginForm />;
}
