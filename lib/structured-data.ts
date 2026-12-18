import { LANG, content } from "@/data/content";
import { PLANS, PLAN_IDS } from "@/lib/plans";
import { PARENT, SITE } from "@/lib/site";

const ORGANIZATION = { "@id": `${PARENT.url}/#organization` };

/** No rating or review here: Bazaar has none yet, and search data must match the page. */
export const landingJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", ...ORGANIZATION, name: PARENT.name, url: PARENT.url },
    { "@type": "WebSite", "@id": `${SITE.url}/#website`, name: SITE.fullName, url: SITE.url, inLanguage: LANG, publisher: ORGANIZATION },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE.url}/#app`,
      name: SITE.fullName,
      url: SITE.url,
      description: SITE.description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      publisher: ORGANIZATION,
      offers: PLAN_IDS.map((id) => ({ "@type": "Offer", name: content.plans.items[id].name, price: PLANS[id].price / 100, priceCurrency: "INR", description: PLANS[id].price ? content.plans.month : content.plans.forever })),
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE.url}/#faq`,
      mainEntity: content.faq.items.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
};
