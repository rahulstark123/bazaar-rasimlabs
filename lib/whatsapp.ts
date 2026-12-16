/** Numbers in the sample data are made up but could belong to someone, so WhatsApp asks who to send to instead. */
const isSample = (phone: string) => phone.startsWith("+9190000000");

/** Opens WhatsApp with a message ready. The person still has to press send. */
export function whatsappLink(phone: string, message = ""): string {
  const number = isSample(phone) ? "" : phone.replace(/\D/g, "");
  return `https://wa.me/${number}${message || !number ? `?text=${encodeURIComponent(message)}` : ""}`;
}
