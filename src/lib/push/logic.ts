import { z } from "zod";

/** Regels voor meldingen (web push), los van Next.js zodat ze getest kunnen worden. */

/** Alleen de pushdiensten van Apple, Google, Mozilla en Microsoft. Nooit een adres dat iemand zelf verzint. */
export function isPushEndpoint(value: string): boolean {
  if (value.length > 1000 || !URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  return (
    ["web.push.apple.com", "fcm.googleapis.com", "updates.push.services.mozilla.com"].includes(url.hostname) ||
    url.hostname.endsWith(".notify.windows.com")
  );
}

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);

export const subscriptionSchema = z.object({
  endpoint: z.string().refine(isPushEndpoint),
  p256dh: base64url.min(20).max(200),
  auth: base64url.min(10).max(100),
});
export type PushDevice = z.infer<typeof subscriptionSchema>;

/** Wat claim_push teruggeeft. Een ongeldig toestel wordt overgeslagen, de rest gaat gewoon door. */
export const claimSchema = z.object({
  title: z.string(),
  body: z.string(),
  url: z.string().regex(/^\/[a-z]*$/),
  subscriptions: z.array(z.unknown()).transform((list) =>
    list.flatMap((item) => {
      const parsed = subscriptionSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    }),
  ),
});

/** 404 en 410 betekenen dat het toestel zich heeft afgemeld (app verwijderd of meldingen uit). */
export function isGone(statusCode: unknown): boolean {
  return statusCode === 404 || statusCode === 410;
}
