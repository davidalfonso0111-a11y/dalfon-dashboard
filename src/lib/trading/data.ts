import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import { firstDayOfMonth, lastDayOfMonth, type AutoDetails, type Trade } from "./logic";

const COLUMNS =
  "id, trade_date, pnl_cents, breakeven, note, created_at, source, account, instrument, direction, contracts, entry_time, exit_time, duration_seconds, entry_price, exit_price, be_threshold_usd, in_window, forced_close, announced, trade_images(id, position, created_at)";

type Row = Omit<Trade, "images" | "source" | "auto"> &
  AutoDetails & {
    source: "manual" | "auto" | null;
    trade_images: Array<{ id: string; position: number; created_at: string }> | null;
  };

function num(value: number | string | null): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function toTrade(row: Row): Trade {
  const {
    trade_images,
    source,
    account,
    instrument,
    direction,
    contracts,
    entry_time,
    exit_time,
    duration_seconds,
    entry_price,
    exit_price,
    be_threshold_usd,
    in_window,
    forced_close,
    announced,
    ...rest
  } = row;
  const images = [...(trade_images ?? [])]
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
    .map((i) => ({ id: i.id }));
  const isAuto = source === "auto";
  const auto: AutoDetails | null = isAuto
    ? {
        account,
        instrument,
        direction,
        contracts,
        entry_time,
        exit_time,
        duration_seconds,
        entry_price: num(entry_price),
        exit_price: num(exit_price),
        be_threshold_usd: num(be_threshold_usd),
        in_window,
        forced_close,
        announced,
      }
    : null;
  return { ...rest, images, source: isAuto ? "auto" : "manual", auto };
}

/** Alle trades van één maand ("2026-10"). Faalt zichtbaar, nooit stil. */
export async function loadMonthTrades(ym: string): Promise<LoadResult<Trade[]>> {
  const user = await requireFeature("trading");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("trades")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .gte("trade_date", firstDayOfMonth(ym))
    .lte("trade_date", lastDayOfMonth(ym))
    .order("trade_date", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(2000);

  if (error) {
    console.error("Trades laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: ((data ?? []) as unknown as Row[]).map(toTrade) };
}

/**
 * Trades voor de export: één maand of alles, met de id's van hun afbeeldingen.
 * Alleen jouw eigen trades; faalt zichtbaar, nooit stil.
 */
export async function loadTradesForExport(ym: string | null): Promise<LoadResult<Trade[]>> {
  const user = await requireFeature("trading");
  const supabase = await createClient();

  let query = supabase.from("trades").select(COLUMNS).eq("user_id", user.id);
  if (ym) query = query.gte("trade_date", firstDayOfMonth(ym)).lte("trade_date", lastDayOfMonth(ym));

  const { data, error } = await query
    .order("trade_date", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(5000);

  if (error) {
    console.error("Trades exporteren mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: ((data ?? []) as unknown as Row[]).map(toTrade) };
}
