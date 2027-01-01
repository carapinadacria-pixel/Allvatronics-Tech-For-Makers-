import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function detectRouteTarget(text: string): string | undefined {
  const t = String(text || "").toLowerCase();
  if (/(osciloscop|oscilloscop|multimet|amperimet|voltimet|esquemat|pcb|gerber|bom|simula|editor|desenh|schematic|vista\s*3d|3d\s*view|fotodiod|fototransist|transformador|ponte\s*retific|led\s*rgb|lm386|lm7805|optoacopl|acs712|ds18b20)/.test(t)) return "editor";
  if (/(allvacreator|creator|modela|antena|caixa|gabinete|enclosure|engenharia\s*reversa|reverse\s*engineering)/.test(t)) return "allvacreator";
  if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|huila|benguela|frete|local|pickup|onde\s+cheg)/.test(t)) return "locations";
  if (/(parcer|escol|universid|forneced|partner|school|trainer|formador|colabor)/.test(t)) return "partners";
  if (/(afiliad|comiss|codigo|allva-|affiliate|commission|code|ganhar)/.test(t)) return "affiliate";
  if (/(curso|aula|gratis|pago|video|chamada|conferencia|voz|course|class|free|paid|call|quiz)/.test(t)) return "courses";
  if (/(feed|chat|comunidade|coment|report|denunc|community|forum|publica|traduz)/.test(t)) return "feeds";
  if (/(carrinho|pagament|express|iban|bai|atlantico|fatura|payment|invoice|cart|checkout|encomend|order|gabriel)/.test(t)) return "cart";
  if (/(loja|comprar|preco|produto|arduino|esp32|sensor|servo|kit|solda|store|buy|price|catalog)/.test(t)) return "store";
  if (/(admin|painel|gestao|utilizador|gerir)/.test(t)) return "admin";
  if (/(perfil|conta|2fa|seguranca|senha|password|profile|account|security|login)/.test(t)) return "profile";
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
        ? "Follow these exact steps:\n1. Open **Prototyping → Study Hub → Schematic / PCB Editor** (or click the button below).\n2. Add components from the left sidebar (including LED, RGB LED, LM386, Transformer, Bridge Rectifier, LM7805, Optocoupler, DS18B20, ACS712, Photodiode & Phototransistor).\n3. Press **Simulate** in the top bar to activate live AC/DC current flow and Multimeter readings.\n4. Switch tabs at the top between **Schematic**, **PCB**, and **3D View**. The **Open Oscilloscope** button appears next to **3D View** once an oscilloscope is added to the circuit.\n5. Click **Export PCB** for Gerber/BOM reports."
        : "Siga exatamente estes passos:\n1. Abra **Prototipagem → Hub de Estudo → Editor Esquemático / PCB** (ou toque no botão abaixo).\n2. Adicione os componentes na barra lateral (incluindo LED, LED RGB, LM386, Transformador, Ponte Retificadora, LM7805, Optoacoplador, DS18B20, ACS712, Fotodíodo e Fototransístor).\n3. Clique em **Simular** na barra superior para ver o fluxo AC/DC em tempo real e a leitura real no Multímetro.\n4. Alterne no topo entre **Esquemático**, **PCB** e **Vista 3D**. O botão **Abrir Osciloscópio** aparece ao lado de **Vista 3D** assim que colocar um osciloscópio na placa.\n5. Clique em **Exportar PCB** para gerar Gerber/BOM.",
    };
  }

  if (routeTarget === "allvacreator") {
    return {
      routeTarget,
      reply: isEn
        ? "Follow these steps:\n1. Open **Prototyping → AllvaCreator 3D** (or click the button below).\n2. Inside the **Workspace** tab, open **Allva AI** to generate grounded realistic 3D models or pick ready-made parts from the suggestions bar.\n3. Enable **Reverse Engineering** only when you want to view wiring connections and pin-to-pin guidance.\n4. Switch to **Parts** to inspect materials and dimensions, or click **Hub** (top-left) to return."
        : "Siga estes passos:\n1. Abra **Prototipagem → AllvaCreator 3D** (ou toque no botão abaixo).\n2. Na aba **Área de Trabalho**, abra a **Allva AI** para gerar modelos 3D realistas e bem apoiados, ou escolha peças prontas na barra de sugestões.\n3. Ative **Engenharia Reversa** apenas quando quiser ver os fios e as ligações pino-a-pino.\n4. Use **Materiais** para conferir as peças e dimensões, ou toque em **Hub** (canto superior esquerdo) para voltar.",
    };
  }

  if (routeTarget === "locations") {
    return {
      routeTarget,
      reply: isEn
        ? "Explore the provinces AllvaTronics already serves!\n1. Open **Help & Partnerships → Delivery Locations** (button below).\n2. Use the search bar or region filters (**North, Center, South, East**) to check active hubs, shipping fees, and delivery estimates updated dynamically by Admin."
        : "Conheça as províncias que o serviço AllvaTronics já chegou!\n1. Abra **Ajuda & Parcerias → Locais & Entrega** (botão abaixo).\n2. Use a pesquisa ou os filtros (**Norte, Centro, Sul, Leste**) para consultar os pontos ativos, taxas de envio e prazos atualizados em tempo real pelo Admin.",
    };
  }

  if (routeTarget === "cart") {
    return {
      routeTarget,
      reply: isEn
        ? "How to complete your order:\n1. In **Store**, add components to your cart.\n2. Open **Store → Cart** (button below), review quantities, and choose an active delivery province.\n3. Pay via **Multicaixa Express (975 341 864)**, **Banco Atlântico IBAN (0055 0000 4452 9750 1014 4)**, or **BAI IBAN (0040 0000 9886 0643 1014 1)** — holder: **Gabriel Ariel Álvaro Garcia**.\n4. Upload/confirm your proof to generate your invoice."
        : "Como finalizar a sua encomenda:\n1. Na **Loja**, adicione os componentes ao carrinho.\n2. Abra **Loja → Carrinho** (botão abaixo), reveja as quantidades e escolha uma província atendida.\n3. Pague por **Multicaixa Express (975 341 864)**, **IBAN Banco Atlântico (0055 0000 4452 9750 1014 4)** ou **IBAN BAI (0040 0000 9886 0643 1014 1)** — titular: **Gabriel Ariel Álvaro Garcia**.\n4. Confirme o comprovativo para gerar a fatura.",
    };
  }

  if (routeTarget === "partners") {
    return {
      routeTarget,
      reply: isEn
        ? "To propose a partnership (school, university, supplier, pickup hub, robotics event, or trainer):\n1. Open **Help & Partnerships → Partnerships** (button below).\n2. Fill in your organization details, email, phone, and proposal message.\n3. Submit and our team in Lubango (allvatronics@gmail.com | +244 946 644 558) will follow up."
        : "Para propor uma parceria (escola, universidade, fornecedor, ponto de entrega, evento de robótica ou formador):\n1. Abra **Ajuda & Parcerias → Parcerias** (botão abaixo).\n2. Preencha o nome/instituição, email, telefone e mensagem da proposta.\n3. Envie o formulário e a nossa equipa no Lubango (allvatronics@gmail.com | +244 946 644 558) entrará em contacto.",
    };
  }

  if (routeTarget === "affiliate") {
    return {
      routeTarget,
      reply: isEn
        ? "To join the Affiliate Program and receive code **ALLVA-XXXX**:\n1. Open **Help & Partnerships → Affiliate** (button below).\n2. Enter your name, email, phone, province, and main social channel.\n3. Once approved, share your code to earn automatic commissions per category/product."
        : "Para aderir ao Programa de Afiliados e receber o código **ALLVA-XXXX**:\n1. Abra **Ajuda & Parcerias → Afiliado** (botão abaixo).\n2. Preencha nome, email, telefone, província e canal principal.\n3. Após aprovação, partilhe o seu código para ganhar comissões automáticas por categoria/produto.",
    };
  }

  if (routeTarget === "courses") {
    return {
      routeTarget,
      reply: isEn
        ? "To access lessons:\n1. Open the **Courses** tab (button below).\n2. Choose **Free Courses** for embedded video lessons & quizzes, or **Paid Courses** for verified trainers and live voice/video/conference rooms."
        : "Para aceder às aulas:\n1. Abra a aba **Cursos** (botão abaixo).\n2. Escolha **Cursos Grátis** para aulas em vídeo e exercícios, ou **Cursos Pagos** para formadores verificados e salas ao vivo de voz/vídeo/conferência.",
    };
  }

  if (routeTarget === "feeds") {
    return {
      routeTarget,
      reply: isEn
        ? "To join the maker community:\n1. Open **Feeds & Chat** (button below).\n2. Use **Feeds** to view, like, comment, or tap **Translate** on posts.\n3. Switch to **Chat** to message real-time technical groups or share photos with captions."
        : "Para participar na comunidade maker:\n1. Abra **Feeds & Chat** (botão abaixo).\n2. Em **Feeds**, veja, goste, comente ou toque em **Traduzir** quando usar inglês.\n3. Em **Chat**, converse nos grupos técnicos em tempo real e partilhe imagens com legenda.",
    };
  }

  if (routeTarget === "store") {
    return {
      routeTarget,
      reply: isEn
        ? "To browse products and prices:\n1. Open the **Store** tab (button below).\n2. Use the search bar or category filters (Arduino, ESP32, Sensors, LEDs, Semiconductors, Kits) to view prices in AOA/KZ and add items to **Cart**."
        : "Para ver produtos e preços:\n1. Abra a aba **Loja** (botão abaixo).\n2. Use a pesquisa ou os filtros por categoria (Arduino, ESP32, Sensores, LEDs, Semicondutores, Kits) para consultar preços em AOA/KZ e adicionar ao **Carrinho**.",
    };
  }

  if (routeTarget === "admin" || routeTarget === "profile") {
    return {
      routeTarget,
      reply: isEn
        ? routeTarget === "admin"
          ? "Authorized administrators can open **Admin** (button below) to manage products, orders, delivery locations, affiliates, feeds, paid courses, users, partnerships, reports, and support."
          : "Open **Profile & Security** (button below) to update your display name/photo, manage saved projects, and enable **2FA** two-factor authentication."
        : routeTarget === "admin"
          ? "Administradores autorizados podem abrir **Admin** (botão abaixo) para gerir produtos, encomendas, locais de entrega, afiliados, feeds, cursos pagos, utilizadores, parcerias, denúncias e suporte."
          : "Abra **Perfil & Segurança** (botão abaixo) para atualizar nome/foto, ver projetos guardados e ativar a autenticação **2FA**.",
    };
  }

  return {
    reply: isEn
      ? "Hello! I'm the temporary **AllvaTronics Help Assistant** (this chat clears automatically when you close it or leave this tab). Tell me what you want to do and I will give you the exact **tab → sub-tab → button** path for: **Store**, **Cart**, **Delivery Locations**, **Partnerships**, **Affiliates**, **Courses**, **Feeds & Chat**, **Schematic/PCB Editor**, **AllvaCreator 3D**, **Profile**, or **Admin**."
      : "Olá! Sou o **Assistente Temporário de Ajuda** (esta conversa apaga-se automaticamente ao fechar ou sair desta aba). Diga o que precisa e indico o caminho exato **aba → sub-aba → botão** para: **Loja**, **Carrinho**, **Locais & Entrega**, **Parcerias**, **Afiliados**, **Cursos**, **Feeds & Chat**, **Editor Esquemático/PCB**, **AllvaCreator 3D**, **Perfil** ou **Admin**.",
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
        ? `You are the official temporary AllvaTronics Pro Help, Store & Partnerships Assistant (HQ: Lubango, Huíla, Angola).
RULES:
1. Reply concisely in clear English with **exact numbered step-by-step navigation instructions** using **Tab → Sub-tab → Button** names from the map below. Never give vague answers.
2. Mention that this Help chat is temporary when asked about history.
3. Never cite a fixed number of provinces (like 18 or 21). Always say "explore the provinces AllvaTronics already serves!".
4. Only cite real contact/payment details listed below.

EXACT APP NAVIGATION MAP:
- **Schematic & PCB Editor**: Prototyping → Study Hub → **Schematic / PCB Editor**. Top bar: **Simulate**, **Mockup**, **Export PCB**. View tabs: **Schematic**, **PCB**, **3D View**. **Open Oscilloscope** appears next to **3D View** ONLY after placing an oscilloscope component. Includes realistic LED, RGB LED (pin 2 Common Cathode K−), LM386, Microphone, Photodiode, Phototransistor, Transformer, Fuse, Variable Capacitor, DS18B20, ACS712, LM7805, DB107, PC817, AC/DC sources, live Multimeter (true polarity & AC/DC flow animation), Arduino & ESP32.
- **AllvaCreator (3D)**: Prototyping → **AllvaCreator 3D**. Mobile tabs: **Catalog / Workspace / Parts**. Use **Allva AI** for realistic grounded 3D models. Wires ONLY show when **Reverse Engineering** is enabled.
- **Store & Cart**: **Store** (search/categories, prices in AOA/KZ) → **Cart** (select served province, checkout, invoice PDF).
- **Delivery Locations**: **Help & Partnerships → Delivery Locations** (filter North/Center/South/East, dynamically managed by Admin).
- **Payments**: Multicaixa Express **975 341 864** | Banco Atlântico IBAN **0055 0000 4452 9750 1014 4** | BAI IBAN **0040 0000 9886 0643 1014 1** | Holder: **Gabriel Ariel Álvaro Garcia**.
- **Contacts**: +244 946 644 558 | +244 954 847 832 | allvatronics@gmail.com | Lubango, Huíla, Angola.
- **Courses**: **Courses** → **Free Courses** (video lessons + quizzes) or **Paid Courses** (verified trainers + live voice/video/conference rooms).
- **Affiliates**: **Help & Partnerships → Affiliate** (register to receive code **ALLVA-XXXX** and category commissions).
- **Partnerships**: **Help & Partnerships → Partnerships** (submit proposal for schools, universities, suppliers, pickup hubs, robotics events, trainers).
- **Feeds & Chat**: **Feeds & Chat** → **Feeds** (likes, comments, **Translate** button in English) or **Chat** (real-time groups, photo + caption).
- **Profile & Security**: **Profile & Security** (edit profile, saved projects, **2FA**).
- **Admin**: **Admin** (authorized admins only: products, orders, delivery locations, affiliates, feeds, paid courses, users, partnerships, reports, support).`
        : `És a assistente oficial (temporária) de Ajuda, Loja e Parcerias da **AllvaTronics Pro** (Sede: Lubango, Huíla, Angola).
REGRAS:
1. Responde de forma clara, direta e em **passos numerados exatos** indicando **Aba → Sub-aba → Botão** do mapa abaixo. Nunca dês respostas vagas.
2. Nunca cites um número fixo de províncias (ex: 18 ou 21). Usa sempre "conheça as províncias que o serviço AllvaTronics já chegou!".
3. Usa apenas os contactos e dados de pagamento reais abaixo.

MAPA EXATO DE NAVEGAÇÃO DA PLATAFORMA:
- **Editor Esquemático & PCB**: **Prototipagem → Hub de Estudo → Editor Esquemático / PCB**. Barra superior: **Simular**, **Maquete**, **Exportar PCB**. Separadores: **Esquemático**, **PCB**, **Vista 3D**. O botão **Abrir Osciloscópio** aparece ao lado de **Vista 3D** SOMENTE quando adicionar um osciloscópio à placa. Inclui LED, LED RGB (pino 2 Cátodo Comum K−), LM386, Microfone, Fotodíodo, Fototransístor, Transformador, Fusível, Capacitor Variável, DS18B20, ACS712, LM7805, DB107, PC817, fontes AC/DC, Multímetro real (polaridade e fluxo AC/DC animado), Arduino e ESP32.
- **AllvaCreator (3D)**: **Prototipagem → AllvaCreator 3D**. Abas: **Catálogo / Área de Trabalho / Materiais**. Use a **Allva AI** para gerar modelos 3D realistas. Os fios de ligação aparecem SOMENTE com **Engenharia Reversa** ativa.
- **Loja & Carrinho**: **Loja** (pesquisa/categorias, preços em AOA/KZ) → **Carrinho** (escolher província atendida, pagamento e fatura PDF).
- **Locais & Entrega**: **Ajuda & Parcerias → Locais & Entrega** (filtros Norte/Centro/Sul/Leste, lista dinâmica gerida pelo Admin).
- **Pagamentos**: Multicaixa Express **975 341 864** | IBAN Banco Atlântico **0055 0000 4452 9750 1014 4** | IBAN BAI **0040 0000 9886 0643 1014 1** | Titular: **Gabriel Ariel Álvaro Garcia**.
- **Contactos**: +244 946 644 558 | +244 954 847 832 | allvatronics@gmail.com | Lubango, Huíla, Angola.
- **Cursos**: **Cursos** → **Cursos Grátis** (aulas em vídeo + exercícios) ou **Cursos Pagos** (formadores verificados + salas ao vivo voz/vídeo/conferência).
- **Afiliados**: **Ajuda & Parcerias → Afiliado** (registo para gerar código **ALLVA-XXXX** e comissões por categoria).
- **Parcerias**: **Ajuda & Parcerias → Parcerias** (formulário para escolas, universidades, fornecedores, pontos de entrega, eventos e formadores).
- **Feeds & Chat**: **Feeds & Chat** → **Feeds** (likes, comentários, botão **Traduzir** quando em inglês) ou **Chat** (grupos em tempo real, fotos com legenda).
- **Perfil & Segurança**: **Perfil & Segurança** (nome/foto, projetos guardados e **2FA**).
- **Admin**: **Admin** (apenas administradores autorizados: produtos, encomendas, locais de entrega, afiliados, feeds, cursos pagos, utilizadores, parcerias, denúncias e suporte).`;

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
