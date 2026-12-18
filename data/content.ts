import { appEn, type AppText } from "@/data/app-en";
import { shopEn, type ShopText } from "@/data/shop-en";
import { en, type Content } from "@/data/en";
import { toolsEn, type ToolsText } from "@/data/tools-en";

/** The active language. When Hindi is ready, choose between the English and Hindi files here. */
export const content: Content = en;
export const appText: AppText = appEn;
export const shopText: ShopText = shopEn;
export const toolsText: ToolsText = toolsEn;
export const LANG = "en";
