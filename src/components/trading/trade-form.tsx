"use client";

import { useRef, useState, useTransition } from "react";
import { addTradeImage, createTrade } from "@/app/(app)/trading/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { MAX_IMAGES_PER_TRADE } from "@/lib/trading/image";
import { ImagesPicker } from "./images-picker";
import { OutcomeChoice } from "./outcome-choice";
import { SignToggle } from "./sign-toggle";

export const fieldClass =
  "rounded-lg border border-line bg-ink px-3 text-[15px] text-text placeholder:text-faint hover:border-line-strong focus:border-accent focus:outline-none";

export function AddTradeForm({ date }: { date: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [images, setImages] = useState<File[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pnl, setPnl] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("date", date);
    const files = images;
    startTransition(async () => {
      const result = await createTrade(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      // Afbeeldingen één voor één, zodat elk verzoek klein blijft.
      let failed = 0;
      for (let i = 0; i < files.length; i++) {
        setProgress(`Afbeelding ${i + 1} van ${files.length} uploaden…`);
        const upload = new FormData();
        upload.set("tradeId", result.id);
        upload.set("image", files[i]);
        const added = await addTradeImage(upload);
        if (!added.ok) failed++;
      }
      setProgress(null);

      formRef.current?.reset();
      setPnl("");
      setImages([]);
      setPickerKey((k) => k + 1);
      setError(
        failed > 0
          ? `De trade is opgeslagen, maar ${failed} afbeelding(en) mislukten. Voeg ze toe via bewerken.`
          : null,
      );
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={cx("space-y-3 card rounded-2xl border border-line bg-panel p-3", pending && "opacity-80")}
    >
      <p className="text-sm font-medium">Trade toevoegen</p>
      <div>
        <label htmlFor="trade-pnl" className="sr-only">
          Resultaat in USD
        </label>
        <div className="flex gap-2">
        <input
          id="trade-pnl"
          name="pnl"
          inputMode="decimal"
          autoComplete="off"
          required
          maxLength={14}
          value={pnl}
          onChange={(e) => setPnl(e.target.value)}
          placeholder="Resultaat in USD, bv. 120,50 of -45"
          className={cx(fieldClass, "h-10 min-w-0 flex-1")}
        />
        <SignToggle value={pnl} onChange={setPnl} inputId="trade-pnl" />
        </div>
      </div>
      <OutcomeChoice pnl={pnl} idPrefix="trade-outcome" defaultBreakeven={false} />
      <div>
        <label htmlFor="trade-note" className="sr-only">
          Notitie (optioneel)
        </label>
        <textarea
          id="trade-note"
          name="note"
          rows={2}
          maxLength={5000}
          placeholder="Notitie (optioneel)"
          className={cx(fieldClass, "w-full py-2")}
        />
      </div>
      <ImagesPicker key={pickerKey} id="trade-images" max={MAX_IMAGES_PER_TRADE} onChange={setImages} />
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
      >
        <IconPlus width={18} height={18} />
        {pending ? (progress ?? "Bezig…") : "Toevoegen"}
      </button>
    </form>
  );
}
