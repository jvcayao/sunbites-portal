import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <StatusScreen
      code="404"
      title="Oops, we lost this page"
      description="The page you're looking for wandered off. Let's get you back home."
      actions={
        <Link
          href="/dashboard"
          className={cn(buttonVariants(), "rounded-full")}
        >
          Take me home
        </Link>
      }
    />
  );
}
