import { LANG, content } from "@/data/content";
import { PARENT, SITE } from "@/lib/site";

const ORGANIZATION = { "@id": `${PARENT.url}/#organization` };

/** No price, rating or review here: Bazaar has none yet, and search data must match the page. */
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
