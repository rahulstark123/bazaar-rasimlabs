import { ShopMessage } from "@/components/shop/shop-frame";
import { shopText as text } from "@/data/content";

export default function NotFound() {
  return <ShopMessage title={text.missing}>{text.missingText}</ShopMessage>;
}
