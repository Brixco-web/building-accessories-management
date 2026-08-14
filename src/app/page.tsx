"use client";

import { useSession } from "next-auth/react";
import AppShell from "@/components/AppShell";
import OwnerDashboard from "@/components/dashboards/OwnerDashboard";
import StaffDashboard from "@/components/dashboards/StaffDashboard";

export default function HomePage() {
  const { data: session } = useSession();
  const role = session?.user?.role;

  return (
    <AppShell>
      {role === "OWNER" ? <OwnerDashboard /> : <StaffDashboard />}
    </AppShell>
  );
}
