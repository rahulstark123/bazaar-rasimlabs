"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { DesignEditor } from "@/components/app/design-editor";
import { OnlineDetails } from "@/components/app/online-details";
import { OpenFormContext, type OpenForm } from "@/components/app/open-form";
import { ProductForm } from "@/components/app/product-form";
import { useStore } from "@/components/app/store";
import { ReceiveForm } from "@/components/app/transfers/receive-form";
import { SendForm } from "@/components/app/transfers/send-form";
import { transferPath } from "@/components/app/transfers/transfer-parts";
import { PurchaseForm } from "@/components/app/vendors/purchase-form";
import { VendorForm } from "@/components/app/vendors/vendor-form";
import { paths } from "@/components/app/vendors/vendor-parts";

/** Shows the form that a page asked for with `useOpenForm`. */
export function FormsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { state } = useStore();
  const [form, setForm] = useState<OpenForm | null>(null);
  const close = () => setForm(null);

  function content() {
    if (!form) return null;
    switch (form.kind) {
      case "product":
        return <ProductForm product={state.products.find((item) => item.id === form.id)} onClose={close} />;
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
      default: {
        const shop = state.shops.find((item) => item.id === form.shopId);
        if (!shop) return null;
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
