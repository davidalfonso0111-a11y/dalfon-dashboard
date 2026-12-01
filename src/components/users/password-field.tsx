"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { MAX_PASSWORD, MIN_PASSWORD, generatePassword } from "@/lib/admin/logic";

/** Wachtwoordveld met een knop die een sterk wachtwoord bedenkt en zichtbaar maakt, zodat jij het kunt doorgeven. */
export function PasswordField({ id, label }: { id: string; label: string }) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={MIN_PASSWORD}
          maxLength={MAX_PASSWORD}
          autoComplete="new-password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className={cx(fieldClass, "h-10 min-w-0 flex-1 font-mono")}
        />
        <button
          type="button"
          onClick={() => {
            setValue(generatePassword((n) => crypto.getRandomValues(new Uint8Array(n))));
            setVisible(true);
          }}
          className="h-10 shrink-0 rounded-lg bg-raised px-3 text-sm hover:bg-line"
        >
          Bedenk er een
        </button>
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="h-10 shrink-0 rounded-lg px-2 text-sm text-muted hover:bg-raised hover:text-text"
        >
          {visible ? "Verberg" : "Toon"}
        </button>
      </div>
      <p className="mt-1 text-xs text-faint">Minstens {MIN_PASSWORD} tekens. Geef het zelf door aan de gebruiker.</p>
    </div>
  );
}
