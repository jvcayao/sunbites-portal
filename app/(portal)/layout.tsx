"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { PortalLayout } from "@/components/layouts/portal-layout";
import { EchoProvider } from "@/components/providers/echo-provider";
import { useAuthStore } from "@/lib/store/auth";
import { useAuthHydrated } from "@/lib/store/use-auth-hydrated";

export default function PortalGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useAuthHydrated();
  const token = useAuthStore((s) => s.token);
  const router = useRouter();

  useEffect(() => {
    if (hydrated && !token) router.replace("/login");
  }, [hydrated, token, router]);

  if (!hydrated || !token) return null;
  return (
    <EchoProvider>
      <PortalLayout>{children}</PortalLayout>
    </EchoProvider>
  );
}
