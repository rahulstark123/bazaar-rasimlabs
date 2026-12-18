"use client";

import { LogOut } from "@/components/app/log-out";
import { useMember } from "@/components/app/member";
import { PageHeading } from "@/components/app/parts";
import { SettingsTabs } from "@/components/app/settings/settings-tabs";
import { appText } from "@/data/content";
import { SITE } from "@/lib/site";

const { account: text, settings, roles } = appText;

export function AccountScreen() {
  const member = useMember();
  const facts: [string, string][] = [
    [text.name, `${member.name} (${roles[member.role]})`],
    [text.email, member.email],
    [text.phone, member.phone ?? text.none],
    [text.business, member.business],
    [text.address, member.address ? `${new URL(SITE.url).host}${member.address}` : text.none],
    [text.wid, String(member.wid)],
  ];
  return (
    <>
      <PageHeading title={settings.title} lead={text.lead} />
      <SettingsTabs />
      <dl className="mt-8 max-w-2xl divide-y divide-border border-y border-border">
        {facts.map(([label, fact]) => (
          <div key={label} className="grid gap-x-8 gap-y-0.5 py-4 sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="wrap-anywhere font-medium tabular-nums">{fact}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{text.widHint}</p>
      <div className="-ml-5 mt-6">
        <LogOut />
      </div>
    </>
  );
}
