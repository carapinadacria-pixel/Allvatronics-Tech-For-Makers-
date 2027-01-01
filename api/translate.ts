import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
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
      ? "You are a precise translator for an electronics maker community. Translate each JSON string in the input array into natural, accurate English. Keep technical terms (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @mentions, emojis, line breaks) intact. Return ONLY a valid JSON array of translated strings with the exact same length and order as the input array."
      : "És um tradutor preciso para uma comunidade de eletrónica maker. Traduz cada string JSON do array de entrada para Português natural e claro. Mantém termos técnicos (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @menções, emojis, quebras de linha) intactos. Devolve APENAS um array JSON válido de strings traduzidas com exatamente o mesmo tamanho e ordem.";

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: JSON.stringify(texts),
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

    const outputs = Array.isArray((interaction as any)?.outputs) ? (interaction as any).outputs : [];
    const raw = outputs
      .filter((o: any) => o?.type === "text" && typeof o?.text === "string")
      .map((o: any) => o.text)
      .join("")
      .trim();

    let translated: string[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          translated = parsed.map((v) => String(v ?? ""));
        } else if (Array.isArray(parsed?.translations)) {
          translated = parsed.translations.map((v: any) => String(v ?? ""));
        }
      } catch {
        const arrMatch = raw.match(/\[[\s\S]*\]/);
        if (arrMatch) {
          try {
            const arr = JSON.parse(arrMatch[0]);
            if (Array.isArray(arr)) translated = arr.map((v) => String(v ?? ""));
          } catch {}
        }
      }
    }

    if (translated.length !== texts.length) {
      return res.status(502).json({
        error: isEn ? "Could not translate content." : "Não foi possível traduzir o conteúdo.",
      });
    }

    return res.status(200).json({ translations: translated, targetLang });
  } catch (err: any) {
    console.error("[/api/translate] error:", err?.message || err);
    return res.status(500).json({ error: "Translation failed. Please try again." });
  }
}
