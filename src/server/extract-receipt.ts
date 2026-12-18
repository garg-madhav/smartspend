import { parseExtractedReceipt, type ExtractedReceipt } from "@/lib/receipt-extraction";

/**
 * AI receipt extraction via OpenAI Vision.
 * - No OPENAI_API_KEY -> returns null (caller marks SKIPPED, manual entry).
 * - Any failure -> throws (caller marks FAILED, receipt is kept).
 * Extraction is a suggestion for pre-filling a form. It is NEVER an approval,
 * and it cannot prove how much cash was actually paid.
 */
export async function extractReceipt(imageUrl: string): Promise<ExtractedReceipt | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_VISION_MODEL ?? "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Extract receipt data as JSON with keys: merchant, date (YYYY-MM-DD), " +
            "subtotal, tax, total (decimal strings like \"1250.50\", no currency symbol), " +
            "currency (3-letter code), suggestedCategory. Use null when not visible. " +
            "Never guess amounts that are not printed on the receipt.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Extract this receipt." },
            { type: "image_url", image_url: { url: imageUrl } },
          ],
        },
      ],
    }),
  });

  if (!response.ok) throw new Error(`OpenAI extraction failed: ${response.status}`);
  const json = await response.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned no extraction");
  return parseExtractedReceipt(JSON.parse(content));
}
