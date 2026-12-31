import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function detectRouteTarget(text: string): string | undefined {
  const t = String(text || "").toLowerCase();
  if (/(esquemat|pcb|gerber|bom|simula|multimet|osciloscop|editor|desenh|schematic|3d\s*view|vista\s*3d)/.test(t)) return "editor";
  if (/(allvacreator|creator|modela|antena|caixa|gabinete|enclosure|engenharia\s*reversa)/.test(t)) return "allvacreator";
  if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|frete|local)/.test(t)) return "locations";
  if (/(parcer|escol|universid|forneced|partner|school|trainer|formador)/.test(t)) return "partners";
  if (/(afiliad|comiss|codigo|affiliate|commission|code)/.test(t)) return "affiliate";
  if (/(curso|aula|gratis|pago|video|chamada|conferencia|voz|course|class|free|paid|call)/.test(t)) return "courses";
  if (/(feed|chat|comunidade|coment|report|community|forum)/.test(t)) return "feeds";
  if (/(carrinho|pagament|express|iban|bai|atlantico|fatura|payment|invoice|cart|checkout)/.test(t)) return "cart";
  if (/(loja|comprar|preco|produto|arduino|esp32|sensor|servo|store|buy|price|catalog)/.test(t)) return "store";
  if (/(admin|painel|gestao|utilizador)/.test(t)) return "admin";
  if (/(perfil|conta|2fa|seguranca|profile|account|security)/.test(t)) return "profile";
  return undefined;
}

function buildSmartFallbackReply(lastText: string, language: string): { reply: string; routeTarget?: string } {
  const isEn = language === "en";
  const t = String(lastText || "").toLowerCase();
  const routeTarget = detectRouteTarget(t);

  if (routeTarget === "editor") {
    return {
      routeTarget,
      reply: isEn
        ? "Go to **Lab → Schematic / PCB Editor** (button below) to place components (including LED, RGB LED, LM386, Microphone, Photodiode, Phototransistor, Transformer, Fuse, Variable Capacitor, sensors, Arduino & ESP32). Switch between **Schematic**, **PCB 2D**, **3D View**, and **Open Oscilloscope** in the top toolbar."
        : "Aceda a **Laboratório → Editor Esquemático / PCB** (botão abaixo) para desenhar circuitos (LED, LED RGB, LM386, Microfone, Fotodíodo, Fototransístor, Transformador, Fusível, Capacitor Variável, sensores, Arduino e ESP32). Use **Esquemático**, **PCB 2D**, **Vista 3D** e **Abrir Osciloscópio** na barra superior.",
    };
  }

  if (routeTarget === "allvacreator") {
    return {
      routeTarget,
      reply: isEn
        ? "Open **AllvaCreator 3D** (button below) to generate realistic grounded 3D models with **Allva AI**. Enable **Reverse Engineering** inside AllvaCreator to reveal wiring connections and pin-to-pin guidance."
        : "Abra o **AllvaCreator 3D** (botão abaixo) para gerar modelos realistas bem apoiados com a **Allva AI**. Ative **Engenharia Reversa** para visualizar os fios e as orientações de ligação pino-a-pino.",
    };
  }

  if (routeTarget === "locations") {
    return {
      routeTarget,
      reply: isEn
        ? "Discover the provinces AllvaTronics already serves! Open **Help & Partnerships → Delivery Locations** (button below) to check current pickup hubs, shipping rates, and estimated delivery times managed in real time by the Admin."
        : "Conheça as províncias que o serviço AllvaTronics já chegou! Abra **Ajuda & Parcerias → Locais & Entrega** (botão abaixo) para ver os pontos ativos, taxas e prazos atualizados em tempo real pelo Admin.",
    };
  }

  if (routeTarget === "cart") {
    return {
      routeTarget,
      reply: isEn
        ? "Open **Store → Cart** (button below) to review items, choose an active delivery province, and pay via **Multicaixa Express (975 341 864)**, **Banco Atlântico IBAN (0055 0000 4452 9750 1014 4)**, or **BAI IBAN (0040 0000 9886 0643 1014 1)** — holder: Gabriel Ariel Álvaro Garcia."
        : "Abra **Loja → Carrinho** (botão abaixo) para confirmar itens, selecionar uma província atendida e pagar via **Multicaixa Express (975 341 864)**, **IBAN Atlântico (0055 0000 4452 9750 1014 4)** ou **IBAN BAI (0040 0000 9886 0643 1014 1)** — titular: Gabriel Ariel Álvaro Garcia.",
    };
  }

  if (routeTarget === "partners") {
    return {
      routeTarget,
      reply: isEn
        ? "We welcome schools, universities, component suppliers, provincial pickup hubs, robotics events, and paid course trainers! Use the button below to jump straight to **Help & Partnerships → Partnerships** and submit your proposal."
        : "Colaboramos com escolas, universidades, fornecedores de componentes, pontos provinciais de entrega, eventos de robótica e formadores! Use o botão abaixo para ir diretamente para **Ajuda & Parcerias → Parcerias** e enviar a sua proposta.",
    };
  }

  if (routeTarget === "affiliate") {
    return {
      routeTarget,
      reply: isEn
        ? "In **Affiliates** you receive a unique **ALLVA-XXXX** referral code and automatic commissions by category/product. Click the button below to open the **Affiliate** registration form directly."
        : "No Programa de **Afiliados** recebe um código único (**ALLVA-XXXX**) e comissões automáticas por categoria/produto. Clique abaixo para abrir diretamente o formulário de **Afiliado AllvaTronics**.",
    };
  }

  if (routeTarget === "courses") {
    return {
      routeTarget,
      reply: isEn
        ? "Open **Courses** (button below) for **Free Courses** (YouTube lessons + quizzes) and **Paid Courses** (verified trainers and live voice/video/conference rooms)."
        : "Abra **Cursos** (botão abaixo) para **Cursos Grátis** (vídeos de aula + exercícios) e **Cursos Pagos** (formadores verificados e chamadas ao vivo de voz/vídeo/conferência).",
    };
  }

  if (routeTarget === "feeds") {
    return {
      routeTarget,
      reply: isEn
        ? "Visit **Feeds & Chat** (button below) to share projects, comment on posts, and talk in real-time technical groups."
        : "Visite **Feeds & Chat** (botão abaixo) para publicar novidades, comentar publicações e conversar nos grupos técnicos em tempo real.",
    };
  }

  if (routeTarget === "store") {
    return {
      routeTarget,
      reply: isEn
        ? "Open the **Store** (button below) to browse Arduino, ESP32, sensors, displays, soldering kits, and electronic components with live prices in AOA/KZ."
        : "Abra a **Loja** (botão abaixo) para pesquisar Arduino, ESP32, sensores, displays, kits de solda e componentes eletrónicos com preços reais em AOA/KZ.",
    };
  }

  if (routeTarget === "admin" || routeTarget === "profile") {
    return {
      routeTarget,
      reply: isEn
        ? "Use the button below to go straight to **Profile & Security (2FA)** or **Admin** (for authorized administrators)."
        : "Use o botão abaixo para ir diretamente para **Perfil & Segurança (2FA)** ou **Admin** (para administradores autorizados).",
    };
  }

  return {
    reply: isEn
      ? "Hello! I'm the **AllvaTronics Pro Assistant**. I can take you directly to: **Store**, **Cart**, **Delivery Locations (provinces we already serve)**, **Partnerships**, **Affiliates**, **Courses**, **Feeds & Chat**, **Schematic/PCB Editor**, **AllvaCreator 3D**, **Profile**, or **Admin**. Where would you like to go?"
      : "Olá! Sou a **Assistente AllvaTronics Pro**. Posso direcioná-lo diretamente para: **Loja**, **Carrinho**, **Locais de Entrega (províncias onde já chegamos)**, **Parcerias**, **Afiliados**, **Cursos**, **Feeds & Chat**, **Editor Esquemático/PCB**, **AllvaCreator 3D**, **Perfil** ou **Admin**. Para onde pretende ir?",
  };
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

  const routeTarget = detectRouteTarget(lastUserMsg);
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const fb = buildSmartFallbackReply(lastUserMsg, language);
    return res.status(200).json({ ...fb, fallback: true });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const systemInstruction =
      language === "en"
        ? `You are the official AllvaTronics Pro Help, Store & Partnerships Assistant (HQ: Lubango, Huíla, Angola).
Respond concisely, warmly, and clearly in English, ALWAYS directing users directly to the exact tab/area of the app.
Complete App Map:
- **Schematic & PCB Editor** (Lab → Editor): Components, realistic LED/RGB LED, AC/DC sources, live 2D/3D multimeter, oscilloscope ("Open Oscilloscope" button next to "3D View"), ammeter, voltmeter, PCB 2D, 3D View, Gerber/BOM export.
- **AllvaCreator (3D)**: Realistic grounded 3D modeling with Allva AI. Wires appear only when **Reverse Engineering** is enabled.
- **Store & Cart**: Electronics catalog, search/categories, PDF invoices.
- **Delivery Locations** (Help & Partnerships → Delivery Locations): Explore the provinces AllvaTronics already serves (list dynamically managed by Admin — do NOT claim a fixed count like 21 provinces).
- **Payments**: Multicaixa Express (975 341 864), Banco Atlântico IBAN (0055 0000 4452 9750 1014 4), BAI IBAN (0040 0000 9886 0643 1014 1), holder GABRIEL ARIEL ÁLVARO GARCIA.
- **Courses Tab**: Free Courses (YouTube lessons + quizzes) and Paid Courses (authorized trainers, live WebRTC voice/video/conference rooms).
- **Affiliates Tab**: Code ALLVA-XXXX, automatic commissions per category/product.
- **Partnerships Tab**: Schools, universities, suppliers, pickup hubs, robotics events, trainers.
- **Feeds & Chat Tab**: Community posts, comments, likes, real-time technical group chat.
- **Profile & Security**: Account details, 2FA TOTP, saved projects.
- **Admin Tab**: Products, orders, delivery locations (add/edit/delete), affiliates, feeds, paid courses, users, partnerships, reports, support.`
        : `És a assistente oficial de Ajuda, Loja e Parcerias da **AllvaTronics Pro** (Sede: Lubango, Huíla, Angola).
Responde de forma clara, simpática e objetiva em Português, indicando SEMPRE a aba/área exata para onde o utilizador deve ir.
Mapa Completo da Plataforma:
- **Editor Esquemático & PCB** (Laboratório → Editor): Componentes realistas (LED, LED RGB, sensores, etc.), fontes AC/DC, multímetro, amperímetro, voltímetro e osciloscópio (botão **Abrir Osciloscópio** ao lado de **Vista 3D**), PCB 2D, Vista 3D sincronizada e Exportação Gerber/BOM.
- **AllvaCreator (3D)**: Modelagem 3D realista com Allva AI. Os fios de ligação aparecem somente ao ativar **Engenharia Reversa**.
- **Loja & Carrinho**: Catálogo de componentes, pesquisa/filtros, favoritos e faturas PDF.
- **Locais & Entrega** (Ajuda & Parcerias → Locais & Entrega): Conheça as províncias que o serviço AllvaTronics já chegou! (lista atualizada dinamicamente pelo Admin — NUNCA digas "21 províncias").
- **Pagamentos**: Multicaixa Express (975 341 864), IBAN Banco Atlântico (0055 0000 4452 9750 1014 4) e IBAN BAI (0040 0000 9886 0643 1014 1), titular GABRIEL ARIEL ÁLVARO GARCIA.
- **Aba Cursos**: Cursos Grátis (aulas YouTube + exercícios) e Cursos Pagos (formadores autorizados, salas ao vivo voz/vídeo/conferência).
- **Aba Afiliados**: Código único ALLVA-XXXX e comissões automáticas por categoria/produto.
- **Aba Parcerias**: Escolas, universidades, fornecedores, pontos provinciais de entrega, eventos de robótica e formadores.
- **Aba Feeds & Chat**: Publicações da comunidade, comentários, gostos e grupos técnicos em tempo real.
- **Perfil & Segurança**: Gestão de conta, autenticação 2FA TOTP e projetos guardados.
- **Aba Admin**: Gestão de produtos, encomendas, locais de entrega (adicionar/editar/apagar), afiliados, feeds, cursos pagos, utilizadores, parcerias, denúncias e suporte.`;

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
      const fb = buildSmartFallbackReply(lastUserMsg, language);
      return res.status(200).json({ ...fb, fallback: true });
    }

    return res.status(200).json({ reply: replyText, routeTarget: routeTarget || detectRouteTarget(replyText) });
  } catch (err: any) {
    console.warn("[/api/store-assistant] fallback:", err?.message || err);
    const fb = buildSmartFallbackReply(lastUserMsg, language);
    return res.status(200).json({ ...fb, fallback: true });
  }
}
