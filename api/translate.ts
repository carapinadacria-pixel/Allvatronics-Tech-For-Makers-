import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function extractTextFromInteraction(interaction: any): string {
  if (typeof interaction?.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  const joined = outputs
    .map((o: any) => {
      if (typeof o === "string") return o;
      if (o?.type === "text" && typeof o?.text === "string") return o.text;
      if (typeof o?.text === "string") return o.text;
      if (Array.isArray(o?.content)) {
        return o.content
          .filter((c: any) => typeof c?.text === "string")
          .map((c: any) => c.text)
          .join("");
      }
      return "";
    })
    .join("")
    .trim();
  return joined;
}

function parseTranslations(raw: string, expectedLen: number): string[] {
  if (!raw) return [];
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v ?? ""));
    if (Array.isArray(parsed?.translations)) {
      return parsed.translations.map((v: any) => String(v ?? ""));
    }
  } catch {}

  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      const parsedObj = JSON.parse(objMatch[0]);
      if (Array.isArray(parsedObj?.translations)) {
        return parsedObj.translations.map((v: any) => String(v ?? ""));
      }
    } catch {}
  }

  const arrMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      const arr = JSON.parse(arrMatch[0]);
      if (Array.isArray(arr)) return arr.map((v: any) => String(v ?? ""));
    } catch {}
  }

  if (expectedLen === 1 && cleaned.length > 0 && !cleaned.startsWith("{") && !cleaned.startsWith("[")) {
    return [cleaned];
  }
  return [];
}

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const targetLang = body.targetLang === "pt" ? "pt" : "en";
    const texts: string[] = Array.isArray(body.texts)
      ? body.texts.map((t: any) => String(t ?? "").slice(0, 2500))
      : typeof body.text === "string"
        ? [String(body.text).slice(0, 2500)]
        : [];

    if (texts.length === 0 || texts.every((t) => !t.trim())) {
      return res.status(400).json({ error: "No text provided for translation." });
    }

    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: targetLang === "en" ? "Translation service unavailable." : "Serviço de tradução indisponível.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const isEn = targetLang === "en";
    const systemInstruction = isEn
      ? "You are a precise translator for an electronics maker community. Translate each string in the input JSON array into natural, accurate English. Preserve empty strings as empty strings. Keep technical terms (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @mentions, emojis, line breaks) intact. Return ONLY a valid JSON object matching {\"translations\": [\"...\"]} with the exact same length and order as the input array."
      : "És um tradutor preciso para uma comunidade de eletrónica maker. Traduz cada string do array JSON de entrada para Português natural e claro. Mantém strings vazias como vazias. Mantém termos técnicos (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @menções, emojis, quebras de linha) intactos. Devolve APENAS um objeto JSON válido {\"translations\": [\"...\"]} com exatamente o mesmo tamanho e ordem.";

    const models = ["gemini-3.5-flash-lite", "gemini-helium"];
    let translated: string[] = [];
    let lastErr: any = null;

    for (const model of models) {
      try {
        const interaction = await ai.interactions.create({
          model,
          system_instruction: systemInstruction,
          input: JSON.stringify(texts),
          generation_config: {
            thinking_level: "minimal",
            max_output_tokens: 1024,
          } as any,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                translations: {
                  type: "array",
                  items: { type: "string" },
                },
              },
              required: ["translations"],
            },
          },
          store: false,
        });

        const raw = extractTextFromInteraction(interaction);
        const parsed = parseTranslations(raw, texts.length);
        if (parsed.length === texts.length) {
          translated = parsed;
          break;
        }
      } catch (err: any) {
        lastErr = err;
        console.warn(`[/api/translate] model ${model} failed:`, err?.message || err);
      }
    }

    if (translated.length !== texts.length) {
      if (lastErr) {
        console.error("[/api/translate] all models failed:", lastErr?.message || lastErr);
      }
      return res.status(502).json({
        error: isEn ? "Could not translate content." : "Não foi possível traduzir o conteúdo.",
      });
    }

    return res.status(200).json({ translations: translated, targetLang });
  } catch (err: any) {
    console.error("[/api/translate] error:", err?.message || err);
    return res.status(500).json({
      error: "Translation failed. Please try again.",
    });
  }
}
