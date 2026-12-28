"use client";

import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AppShell";
import { LoginForm } from "@/components/LoginForm";
import { PortalHome } from "@/components/PortalHome";

export default function HomePage() {
  const { user, loaded } = useAuth();

  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-28 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginForm />;
  }

  return <PortalHome user={user} />;
}
