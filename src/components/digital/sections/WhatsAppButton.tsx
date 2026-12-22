import { whatsappLink } from "@/lib/digital/content";

export function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.1-1.4A9.9 9.9 0 1 0 12 2Zm0 18a8 8 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20Zm4.5-6c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-1-.5Z" />
    </svg>
  );
}

/** Opent WhatsApp met een eerste zin die al klaarstaat. */
export function WhatsAppButton({ text, label = "Stuur een WhatsApp", className = "" }: { text?: string; label?: string; className?: string }) {
  return (
    <a href={whatsappLink(text)} target="_blank" rel="noopener noreferrer" className={`dd-btn dd-btn-ghost ${className}`}>
      <WhatsAppIcon />
      {label}
    </a>
  );
}
