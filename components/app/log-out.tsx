"use client";

import { useFormStatus } from "react-dom";
import { LogOut as Icon } from "lucide-react";
import { logOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { cn } from "@/lib/utils";

const { account: text } = appText;

function LeaveButton({ className }: { className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" disabled={pending} className={cn("px-5", className)}>
      <Icon aria-hidden="true" />
      {pending ? text.loggingOut : text.logOut}
    </Button>
  );
}

export const LogOut = ({ className }: { className?: string }) => (
  <form action={logOut} className="contents">
    <LeaveButton className={className} />
  </form>
);
