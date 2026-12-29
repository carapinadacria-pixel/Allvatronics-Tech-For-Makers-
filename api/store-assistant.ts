import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function buildSmartFallbackReply(lastText: string, language: string): string {
  const isEn = language === "en";
  const t = String(lastText || "").toLowerCase();

  if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|frete)/.test(t)) {
    return isEn
      ? "AllvaTronics delivers across all 21 provinces of Angola! Pickup in Lubango (Huíla HQ) is free on the same day. Regional dispatch (Namibe/Cunene) is 2,500 Kz, Luanda/Benguela/Huambo/Bié/Cuanza Sul are 3,500 Kz, and northern/eastern provinces are 4,500 Kz. You can check exact pickup points at checkout."
      : "A AllvaTronics faz entregas em todas as 21 províncias de Angola! O levantamento em Lubango (Sede Huíla) é gratuito no mesmo dia. Envio para Namibe/Cunene: 2.500 Kz; Luanda/Benguela/Huambo/Bié/Cuanza Sul: 3.500 Kz; demais províncias Norte/Leste: 4.500 Kz. Pode ver os pontos de apoio ao finalizar a encomenda.";
  }

  if (/(pagament|express|iban|bai|atlantico|fatura|payment|invoice)/.test(t)) {
    return isEn
      ? "We accept Multicaixa Express (975 341 864) and bank transfers to Banco Atlântico or BAI (IBAN shown automatically on your invoice PDF). Account holder: Gabriel Ariel Álvaro Garcia."
      : "Aceitamos pagamento por Multicaixa Express (975 341 864) e transferência bancária via Banco Atlântico ou BAI (o IBAN aparece automaticamente na fatura PDF). Titular: Gabriel Ariel Álvaro Garcia.";
  }

  if (/(parcer|escol|universid|forneced|partner|school|trainer|formador)/.test(t)) {
    return isEn
      ? "We welcome schools, universities, component suppliers, regional pickup hubs, and course trainers! Fill out the Partnership tab right next to this chat and our team will review it promptly (trainers can also be authorized directly in the Admin panel)."
      : "Temos todo o gosto em colaborar com escolas, universidades, fornecedores de componentes, pontos de entrega provinciais e formadores! Preencha o formulário na aba Parcerias ao lado e a nossa equipa analisará o pedido rapidamente.";
  }

  if (/(afiliad|comiss|codigo|affiliate|commission|code)/.test(t)) {
    return isEn
      ? "In our Affiliate Program you get a unique code (ALLVA-XXXX) and earn automatic commission per sale according to the current category or product percentage set by the Super Admin. Register in the Affiliates tab to activate your code!"
      : "No Programa de Afiliados recebe um código exclusivo (ALLVA-XXXX) e ganha comissão automática em cada venda conforme a percentagem atual definida pelo Super Admin por categoria ou produto. Registe-se na aba Afiliados para ativar o seu código!";
  }

  if (/(curso|aula|gratis|pago|course|class|free|paid)/.test(t)) {
    return isEn
      ? "AllvaTronics offers free courses with video lessons (Portuguese & English suggestions) and exercises, plus paid courses led by verified trainers with live voice/video sessions and certificates."
      : "A AllvaTronics disponibiliza cursos grátis com vídeos (sugestões em português e inglês) e exercícios práticos, além de cursos pagos com formadores autorizados, aulas ao vivo e faturas PDF.";
  }

  return isEn
    ? "Hello! I'm the AllvaTronics Store Assistant. I can help you with product availability, shipping across Angola's 21 provinces, payment methods (Express/IBAN), partnerships, affiliates, and courses. What would you like to know?"
    : "Olá! Sou a assistente da loja AllvaTronics. Posso ajudar com componentes, entregas nas 21 províncias de Angola, pagamentos (Express/IBAN), parcerias, afiliados e cursos. Como posso ajudar?";
}

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const language = body.language === "en" ? "en" : "pt";
  const lastUserMsg =
    [...messages].reverse().find((m: any) => m?.sender === "user" || m?.role === "user")?.text || "";

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return res.status(200).json({
      reply: buildSmartFallbackReply(lastUserMsg, language),
      fallback: true,
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const systemInstruction =
      language === "en"
        ? `You are the official AllvaTronics Store & Partnerships Assistant in Angola (Lubango, Huíla HQ).
Respond concisely, warmly, and clearly in English.
Facts:
- AllvaTronics sells electronics components (resistors, capacitors, LEDs, ICs, sensors, Arduino/ESP32, kits) and provides an online Schematic, PCB & 3D Prototyping Suite (AllvaCreator).
- Shipping covers all 21 provinces of Angola: Huíla/Lubango free same-day pickup; Namibe & Cunene 2,500 Kz; Luanda, Icolo e Bengo, Bengo, Benguela, Huambo, Bié, Cuanza Sul 3,500 Kz; other northern/eastern provinces 4,500 Kz.
- Payments: Multicaixa Express (975 341 864), Banco Atlântico IBAN (0055 0000 4452 9750 1014 4), BAI IBAN (0040 0000 9886 0643 1014 1), holder GABRIEL ARIEL ÁLVARO GARCIA.
- Partnerships: schools, universities, component suppliers, regional delivery hubs, robotics events, and paid course trainers. Direct users to the Partnerships tab.
- Affiliates: unique code ALLVA-XXXX with automatic commissions per category/product set by the Super Admin. Direct users to the Affiliates tab.
- Courses: Free tracks (PT/EN video lessons + quizzes) and Paid trainer-led tracks with live sessions.`
        : `És a assistente oficial da loja e parcerias da AllvaTronics em Angola (Sede em Lubango, Huíla).
Responde de forma clara, simpática e objetiva em Português.
Factos:
- A AllvaTronics vende componentes eletrónicos (resistores, condensadores, LEDs, CIs, sensores, Arduino/ESP32, kits) e oferece a suíte online de Esquemático, PCB e Prototipagem 3D (AllvaCreator).
- Entregas nas 21 províncias de Angola: Lubango/Huíla gratuito no mesmo dia; Namibe e Cunene 2.500 Kz; Luanda, Icolo e Bengo, Bengo, Benguela, Huambo, Bié e Cuanza Sul 3.500 Kz; restantes províncias Norte/Leste 4.500 Kz.
- Pagamentos: Multicaixa Express (975 341 864), IBAN Banco Atlântico (0055 0000 4452 9750 1014 4) e IBAN BAI (0040 0000 9886 0643 1014 1), titular GABRIEL ARIEL ÁLVARO GARCIA.
- Parcerias: escolas, universidades, fornecedores, pontos provinciais de entrega, eventos de robótica e formadores de cursos pagos (aba Parcerias).
- Afiliados: código único ALLVA-XXXX com comissão automática por categoria/produto definida pelo Super Admin (aba Afiliados).
- Cursos: gratuitos (vídeos com sugestões PT/EN e exercícios) e pagos (com formadores e aulas ao vivo).`;

    const historyText = messages
      .slice(-10)
      .map((m: any) => `${m?.sender === "user" ? "User" : "Assistant"}: ${String(m?.text || "").trim()}`)
      .join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: historyText || String(lastUserMsg || "Olá"),
      store: false,
    });

    const outputs = Array.isArray((interaction as any)?.outputs) ? (interaction as any).outputs : [];
    const replyText = outputs
      .filter((o: any) => o?.type === "text" && typeof o?.text === "string")
      .map((o: any) => o.text)
      .join("")
      .trim();

    if (!replyText) {
      return res.status(200).json({
        reply: buildSmartFallbackReply(lastUserMsg, language),
        fallback: true,
      });
    }

    return res.status(200).json({ reply: replyText });
  } catch (err: any) {
    console.warn("[/api/store-assistant] fallback:", err?.message || err);
    return res.status(200).json({
      reply: buildSmartFallbackReply(lastUserMsg, language),
      fallback: true,
    });
  }
}
