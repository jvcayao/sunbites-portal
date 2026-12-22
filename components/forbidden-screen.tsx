import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ForbiddenScreenProps {
  className?: string;
}

export function ForbiddenScreen({ className }: ForbiddenScreenProps) {
  return (
    <StatusScreen
      code="403"
      title="This page isn't available to you"
      description="Looks like you don't have access here. Reach out to the school if this seems wrong."
      actions={
        <Link
          href="/dashboard"
          className={cn(buttonVariants(), "rounded-full")}
        >
          Go to dashboard
        </Link>
      }
      className={className}
    />
  );
}
