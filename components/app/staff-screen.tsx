"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { PageHeading } from "@/components/app/parts";
import { PlanDialog, useCanUse } from "@/components/app/plan-lock";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FieldError, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { type Member } from "@/lib/inventory/model";
import { memberSchema } from "@/lib/inventory/schema";

const { staff: text, roles } = appText;

function MemberDialog({ member, onClose }: { member?: Member; onClose: () => void }) {
  const { state, shopId, keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: member?.name ?? "",
      phone: member?.phone.replace("+91", "") ?? "",
      role: member?.role === "manager" ? ("manager" as const) : ("staff" as const),
      shopIds: member?.shopIds ?? [shopId],
      seesCost: member?.seesCost ?? false,
    },
  });
  const problems = formState.errors;
  const submit = handleSubmit(async (values) => {
    const saved = await keep("saveStaff", { memberId: member?.id, ...values }, `${values.name} ${text.saved}`);
    if (saved.ok) onClose();
    else setError(saved.message);
  });

  return (
    <Dialog title={member ? text.editTitle : text.addTitle} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-6">
        <Field id="member-name" autoComplete="off" maxLength={80} label={text.name} error={problems.name?.message} {...register("name")} />
        <Field id="member-phone" type="tel" autoComplete="off" prefix="+91" label={text.phone} error={problems.phone?.message} className="tabular-nums" {...register("phone")} />
        <fieldset>
          <legend className="font-medium">{text.role}</legend>
          <div className="mt-2.5 grid gap-2">
            {(["manager", "staff"] as const).map((role) => (
              <label key={role} className="flex cursor-pointer items-center gap-4 rounded-xl border border-foreground/45 bg-card p-4 has-checked:border-brand has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
                <input type="radio" value={role} className="size-5 shrink-0 accent-brand" {...register("role")} />
                <span>
                  <span className="block font-medium">{roles[role]}</span>
                  <span className="block text-sm text-muted-foreground">{text.roleText[role]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset aria-describedby={problems.shopIds ? "member-shops-error" : undefined}>
          <legend className="font-medium">{text.shops}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {state.shops.map((shop) => (
              <ChoicePill key={shop.id} type="checkbox" value={shop.id} {...register("shopIds")}>
                {shop.name}
              </ChoicePill>
            ))}
          </div>
          <FieldError id="member-shops-error" message={problems.shopIds?.message} />
        </fieldset>
        <label className="flex min-h-11 cursor-pointer items-center gap-4 font-medium">
          <input type="checkbox" className="size-5 shrink-0 accent-brand" {...register("seesCost")} />
          {text.seesCost}
        </label>
        <FormError message={error} />
        <Button type="submit" className="h-13 text-base">
          {text.save}
        </Button>
      </form>
    </Dialog>
  );
}

export function StaffScreen() {
  const { state } = useStore();
  const [open, setOpen] = useState<Member | "new" | null>(null);
  const hasStaff = useCanUse("staff");

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.lead}
        action={
          <Button onClick={() => setOpen("new")} className="h-13 px-6 text-base">
            <Plus aria-hidden="true" />
            {text.add}
          </Button>
        }
      />
      <ul className="mt-10 divide-y divide-border border-y border-border">
        {state.members.map((member) => {
          const shops = member.role === "owner" ? appText.allShops : state.shops.filter((shop) => member.shopIds.includes(shop.id)).map((shop) => shop.name).join(", ") || text.noShop;
          const Icon = member.seesCost ? Eye : EyeOff;
          return (
            <li key={member.id} className="grid gap-x-8 gap-y-3 py-6 sm:grid-cols-[1.1fr_1.4fr_5rem] sm:items-center">
              <div>
                <h2 className="text-lg font-semibold">{member.name}</h2>
                <p className="text-sm tabular-nums text-muted-foreground">{member.phone}</p>
              </div>
              <div>
                <p>
                  <span className="font-medium">{roles[member.role]}</span>, {shops}
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                  {member.seesCost ? text.costOn : text.costOff}
                </p>
              </div>
              {member.role !== "owner" && (
                <Button variant="outline" onClick={() => setOpen(member)} className="justify-self-start sm:justify-self-end">
                  {text.edit}
                  <span className="sr-only">: {member.name}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {open === "new" && !hasStaff && <PlanDialog feature="staff" onClose={() => setOpen(null)} />}
      {open && (open !== "new" || hasStaff) && <MemberDialog member={open === "new" ? undefined : open} onClose={() => setOpen(null)} />}
    </>
  );
}
