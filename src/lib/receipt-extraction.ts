import { z } from "zod";
import { rupeesToPaise } from "./money";

/**
 * Shape we ask the vision model for. Amounts come back as decimal STRINGS
 * ("1250.50") so we can convert to integer paise exactly — never floats.
 */
export const extractedReceiptSchema = z.object({
  merchant: z.string().nullable().optional(),
  date: z.string().nullable().optional(), // YYYY-MM-DD if visible
  subtotal: z.string().nullable().optional(),
  tax: z.string().nullable().optional(),
  total: z.string().nullable().optional(),
  currency: z.string().length(3).nullable().optional(),
  suggestedCategory: z.string().nullable().optional(),
});

export type ExtractedReceipt = z.infer<typeof extractedReceiptSchema> & {
  totalPaise?: number;
  subtotalPaise?: number;
  taxPaise?: number;
};

/** Parse + enrich model output. Throws on malformed output; caller marks FAILED. */
export function parseExtractedReceipt(raw: unknown): ExtractedReceipt {
  const data = extractedReceiptSchema.parse(raw);
  const toPaise = (v?: string | null) => {
    if (!v) return undefined;
    try {
      return rupeesToPaise(v);
    } catch {
      return undefined;
    }
  };
  return {
    ...data,
    totalPaise: toPaise(data.total),
    subtotalPaise: toPaise(data.subtotal),
    taxPaise: toPaise(data.tax),
  };
}
