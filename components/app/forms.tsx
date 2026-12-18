"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AskDialog } from "@/components/app/ai/ask-dialog";
import { CustomerForm } from "@/components/app/customers/customer-form";
import { customerPath } from "@/components/app/customers/customer-parts";
import { DesignEditor } from "@/components/app/design-editor";
import { GoodsForm } from "@/components/app/goods-form";
import { OnlineDetails } from "@/components/app/online-details";
import { OpenFormContext, type OpenForm } from "@/components/app/open-form";
import { ProductForm } from "@/components/app/product-form";
import { BankForm, PayLinkForm } from "@/components/app/settings/bank-forms";
import { PlanDialog } from "@/components/app/plan-lock";
import { PayAccountForm } from "@/components/app/settings/pay-account-form";
import { useStore } from "@/components/app/store";
import { ReceiveForm } from "@/components/app/transfers/receive-form";
import { SendForm } from "@/components/app/transfers/send-form";
import { transferPath } from "@/components/app/transfers/transfer-parts";
import { PurchaseForm } from "@/components/app/vendors/purchase-form";
import { VendorForm } from "@/components/app/vendors/vendor-form";
import { paths } from "@/components/app/vendors/vendor-parts";
import { canUse, currentPlan, type Feature } from "@/lib/plans";

/** Forms that a plan may not have. Receiving a transfer stays open, so goods already on the way can arrive. */
const NEEDS: Partial<Record<OpenForm["kind"], Feature>> = { vendor: "vendors", purchase: "vendors", send: "transfers", design: "design" };

/** Shows the form that a page asked for with `useOpenForm`. */
export function FormsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { state } = useStore();
  const [form, setForm] = useState<OpenForm | null>(null);
  const close = () => setForm(null);

  function content() {
    if (!form) return null;
    const needed = NEEDS[form.kind];
    if (needed && !canUse(currentPlan(state), needed)) return <PlanDialog feature={needed} onClose={close} />;
    switch (form.kind) {
      case "product":
        return <ProductForm product={state.products.find((item) => item.id === form.id)} onClose={close} />;
      case "customer":
        return (
          <CustomerForm
            customer={state.customers.find((item) => item.id === form.id)}
            onClose={close}
            onSaved={(id) => {
              if (!form.id) router.push(customerPath(id));
            }}
          />
        );
      case "vendor":
        return (
          <VendorForm
            vendor={state.vendors.find((item) => item.id === form.id)}
            onClose={close}
            onSaved={(id) => {
              if (!form.id) router.push(paths.vendor(id));
            }}
          />
        );
      case "purchase":
        return <PurchaseForm {...form} onClose={close} onSaved={(id) => router.push(form.mode === "order" ? paths.order(id) : paths.bill(id))} />;
      case "send":
        return state.shops.length > 1 && <SendForm {...form} onClose={close} onSaved={(id) => router.push(transferPath(id))} />;
      case "receive": {
        const transfer = state.transfers.find((item) => item.id === form.transferId);
        return transfer && <ReceiveForm transfer={transfer} onClose={close} />;
      }
      case "payAccount":
        return <PayAccountForm account={state.pay.accounts.find((item) => item.id === form.id)} onClose={close} />;
      case "bank":
        return <BankForm onClose={close} />;
      case "ask":
        return <AskDialog onClose={close} />;
      case "payLink":
        return <PayLinkForm onClose={close} />;
      default: {
        const shop = state.shops.find((item) => item.id === form.shopId);
        if (!shop) return null;
        if (form.kind === "goods") return <GoodsForm shop={shop} onClose={close} />;
        return form.kind === "design" ? <DesignEditor shop={shop} onClose={close} /> : <OnlineDetails shop={shop} onClose={close} />;
      }
    }
  }

  return (
    <OpenFormContext value={setForm}>
      {children}
      {content()}
    </OpenFormContext>
  );
}
