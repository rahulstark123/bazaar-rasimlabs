"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel } from "@/components/ui/field";
import { appText, content } from "@/data/content";
import { FEATURES, canUse, currentPlan, type Feature } from "@/lib/plans";

const { locked: text } = appText.plan;
export const PLAN_PAGE = "/dashboard/settings/plan";
const titleFor = (feature: Feature) => text.title.replace("{plan}", content.plans.items[FEATURES[feature]].name);

/** True when the business's plan has this part of the app. */
export function useCanUse(feature: Feature) {
  const { state } = useStore();
  return canUse(currentPlan(state), feature);
}

function Why({ feature }: { feature: Feature }) {
  return (
    <>
      <p className="mt-3 text-pretty font-medium">{titleFor(feature)}</p>
      <p className="mt-1 text-pretty text-muted-foreground">{text[feature]}</p>
      <p className="mt-2 text-pretty text-sm text-muted-foreground">{text.kept}</p>
    </>
  );
}

/** A page that needs a paid plan. The page stays behind a short message, and closing it goes back home. */
export function PlanGate({ feature, children }: { feature: Feature; children: ReactNode }) {
  const router = useRouter();
  const allowed = useCanUse(feature);
  return (
    <>
      {children}
      {!allowed && <PlanDialog feature={feature} onClose={() => router.push("/dashboard")} />}
    </>
  );
}

/** In place of a form that needs a paid plan. */
export function PlanDialog({ feature, onClose }: { feature: Feature; onClose: () => void }) {
  return (
    <Dialog title={text.notYours} onClose={onClose}>
      <Why feature={feature} />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild className="h-13 flex-1 text-base">
          <Link href={PLAN_PAGE}>{text.go}</Link>
        </Button>
        <DialogCancel />
      </div>
    </Dialog>
  );
}
