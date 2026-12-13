import { MessageCircle, Phone } from "lucide-react";
import { useLocation } from "react-router-dom";

const configuredNumber = (import.meta.env.VITE_WHATSAPP_NUMBER || "919762163742").replace(/\D/g, "");
const phoneNumber = configuredNumber.length === 10 ? `91${configuredNumber}` : configuredNumber;
const message = "Hi BikersBrain, I need help with your products.";

export default function WhatsAppButton() {
  const { pathname } = useLocation();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <a
      href={`https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with BikersBrain on WhatsApp"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 min-w-14 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 font-semibold text-white shadow-[0_6px_24px_rgba(0,0,0,0.35)] transition hover:-translate-y-0.5 hover:bg-[#20bd5b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] sm:bottom-6 sm:right-6"
    >
      <span className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center" aria-hidden="true">
        <MessageCircle className="h-8 w-8" strokeWidth={2.2} />
        <Phone className="absolute left-[9px] top-[9px] h-3.5 w-3.5 -rotate-12" strokeWidth={2.5} />
      </span>
      <span className="hidden sm:inline">Chat on WhatsApp</span>
    </a>
  );
}
