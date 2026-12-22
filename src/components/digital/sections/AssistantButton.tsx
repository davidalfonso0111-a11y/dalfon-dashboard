"use client";

import { useSite } from "@/lib/digital/i18n/useSite";
import { useDD } from "@/lib/digital/store";
import { MagneticButton } from "../ui/MagneticButton";

/** Opent het paneel van de assistent. */
export function AssistantButton() {
  const open = useDD((s) => s.setAssistantOpen);
  const { ui } = useSite();
  return (
    <MagneticButton variant="ghost" onClick={() => open(true)}>
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-dd-cyan shadow-[0_0_10px_#00E5FF]" />
      {ui.ai.talk}
    </MagneticButton>
  );
}
