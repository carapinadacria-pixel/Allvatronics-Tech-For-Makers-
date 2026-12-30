import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function buildSmartFallbackReply(lastText: string, language: string): string {
  const isEn = language === "en";
  const t = String(lastText || "").toLowerCase();

  if (/(esquemat|pcb|gerber|bom|simula|multimet|osciloscop|editor|desenh|schematic)/.test(t)) {
    return isEn
      ? "In the main **Editor**, use the left Sidebar to place components (including new parts like Audio Amp LM386, Microphone, Photodiode, Phototransistor, Transformer, Fuse, RGB LED, Variable Capacitor, DS18B20/LM35, ACS712/INA219, LM7805, DB107, PC817, OLED SSD1306/SH1106). Switch between **Schematic**, **PCB 2D**, and **3D View** on the top toolbar, drag the **Digital Multimeter** probes directly onto pins (magnetic snap), and export **Gerber / SVG / PNG / PDF / BOM** via the Export menu."
      : "No **Editor** principal, use a barra lateral esquerda para colocar componentes (incluindo LM386, Microfone, Fotodíodo, Fototransistor, Transformador, Fusível, LED RGB, Capacitor Variável, DS18B20/LM35, ACS712/INA219, LM7805, DB107, PC817 e OLED SSD1306/SH1106). Alterne entre **Esquemático**, **PCB 2D** e **Vista 3D** na barra superior, arraste as pontas do **Multímetro Digital** até aos terminais (encaixe magnético) e exporte **Gerber / SVG / PNG / PDF / BOM** no menu Exportar.";
  }

  if (/(allvacreator|creator|modela|3d|antena|caixa|gabinete|enclosure)/.test(t)) {
    return isEn
      ? "Open **AllvaCreator** from the top navigation to build real-scale 3D structures, custom enclosures, antennas, and detailed wiring harnesses (+ positive red, - negative black, signal lines). Use the **Allva AI** panel to generate grounded 3D models with automatic camera framing and multi-angle labels."
      : "Abra o **AllvaCreator** na navegação superior para criar estruturas 3D à escala real, caixas, antenas e cablagens detalhadas (fios positivos +, negativos − e sinais). Use a **Allva AI** para gerar montagens bem apoiadas no chão, com enquadramento automático da câmara e legendas visíveis em vários ângulos.";
  }

  if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|frete)/.test(t)) {
    return isEn
      ? "AllvaTronics delivers across all **21 provinces of Angola**! Pickup in Lubango (Huíla HQ) is free on the same day. Regional dispatch (Namibe/Cunene): 2,500 Kz; Luanda/Icolo e Bengo/Bengo/Benguela/Huambo/Bié/Cuanza Sul: 3,500 Kz; northern/eastern provinces: 4,500 Kz. Go to **Store → Help / Delivery** to search pickup hubs."
      : "A AllvaTronics entrega em todas as **21 províncias de Angola**! Levantamento em Lubango (Sede Huíla): gratuito no mesmo dia. Namibe/Cunene: 2.500 Kz; Luanda/Icolo e Bengo/Bengo/Benguela/Huambo/Bié/Cuanza Sul: 3.500 Kz; demais províncias Norte/Leste: 4.500 Kz. Consulte pontos exatos em **Loja → Ajuda / Entregas**.";
  }

  if (/(pagament|express|iban|bai|atlantico|fatura|payment|invoice)/.test(t)) {
    return isEn
      ? "We accept **Multicaixa Express (975 341 864)** and bank transfer to **Banco Atlântico (IBAN 0055 0000 4452 9750 1014 4)** or **BAI (IBAN 0040 0000 9886 0643 1014 1)** — holder: Gabriel Ariel Álvaro Garcia. Your invoice PDF is generated automatically on checkout."
      : "Aceitamos **Multicaixa Express (975 341 864)** e transferência bancária para **Banco Atlântico (IBAN 0055 0000 4452 9750 1014 4)** ou **BAI (IBAN 0040 0000 9886 0643 1014 1)** — titular: Gabriel Ariel Álvaro Garcia. A fatura PDF é gerada automaticamente ao finalizar.";
  }

  if (/(parcer|escol|universid|forneced|partner|school|trainer|formador)/.test(t)) {
    return isEn
      ? "We welcome schools, universities, component suppliers, provincial pickup hubs, robotics events, and paid course trainers! Go to **Store → Partnerships** to submit your proposal."
      : "Colaboramos com escolas, universidades, fornecedores de componentes, pontos provinciais de entrega, eventos de robótica e formadores! Aceda a **Loja → Parcerias** e preencha o formulário.";
  }

  if (/(afiliad|comiss|codigo|affiliate|commission|code)/.test(t)) {
    return isEn
      ? "In the **Affiliates** tab you receive a unique **ALLVA-XXXX** referral code and automatic commissions based on category/product rates set by the Super Admin. After creating your affiliate account, you are automatically redirected to your **Affiliates** dashboard."
      : "No Programa de **Afiliados** recebe um código único (**ALLVA-XXXX**) e comissões automáticas segundo as taxas por categoria/produto definidas pelo Super Admin. Ao criar a sua conta de afiliado, é redirecionado automaticamente para a aba **Afiliados**.";
  }

  if (/(curso|aula|gratis|pago|video|chamada|conferencia|voz|course|class|free|paid|call)/.test(t)) {
    return isEn
      ? "Open the **Courses** tab for: **Free Courses** (embedded videos with suggestions following your chosen language automatically + exercises) and **Paid Courses** (verified trainers, live voice/video/conference WebRTC rooms, enrollments, and PDF invoices)."
      : "Na aba **Cursos** encontra: **Cursos Grátis** (vídeos embutidos diretos com sugestões automáticas no idioma escolhido e exercícios) e **Cursos Pagos** (formadores verificados, salas ao vivo de voz/vídeo/conferência, inscrições e faturas PDF).";
  }

  if (/(feed|chat|comunidade|coment|report|community|forum)/.test(t)) {
    return isEn
      ? "Visit the **Feeds & Chat** tab inside the Store portal to share posts, open comments directly, like, and discuss electronics in real-time technical groups."
      : "Visite a aba **Feeds & Chat** na área da Loja para publicar novidades, comentar diretamente nas publicações (clique no ícone de comentário para descer automaticamente aos comentários) e conversar em grupos técnicos.";
  }

  if (/(conta|perfil|2fa|seguranca|admin|project|guardar|salvar|account|security|save)/.test(t)) {
    return isEn
      ? "Use **Profile** to manage your details and enable **2FA (TOTP)** security. Save circuits anytime from the top toolbar (**Save** — works in cloud when logged in/verified and automatically keeps a local backup). Admins manage products, orders, delivery locations, affiliates, feeds, and paid courses in the **Admin** tab."
      : "Em **Perfil** pode gerir a conta e ativar segurança **2FA (TOTP)**. Guarde projetos na barra superior (**Guardar** — sincroniza na nuvem e mantém cópia local de segurança). Administradores gerem produtos, encomendas, locais de entrega, afiliados, feeds e cursos pagos na aba **Admin**.";
  }

  return isEn
    ? "Hello! I'm the **AllvaTronics Pro Assistant**. I know every area of the platform: **Schematic/PCB Editor**, **3D View & Multimeter**, **AllvaCreator**, **Store & 21-province shipping**, **Payments (Express/IBAN)**, **Free & Paid Courses**, **Affiliates**, **Partnerships**, **Feeds & Chat**, and **Admin**. Where would you like to go or what do you need help with?"
    : "Olá! Sou a **Assistente AllvaTronics Pro**. Conheço todas as áreas da plataforma: **Editor Esquemático/PCB**, **Vista 3D e Multímetro**, **AllvaCreator**, **Loja e entregas nas 21 províncias**, **Pagamentos (Express/IBAN)**, **Cursos Grátis e Pagos**, **Afiliados**, **Parcerias**, **Feeds & Chat** e **Admin**. O que procura ou para onde quer ir?";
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
        ? `You are the official AllvaTronics Pro Platform, Store & Partnerships Assistant (HQ: Lubango, Huíla, Angola).
Respond concisely, warmly, and clearly in English, guiding users directly to the exact tab/area of the app.
Complete App Map & Knowledge:
- **Schematic & PCB Editor**: Left sidebar components (including OLED SSD1306/SH1106, Audio Amp LM386, Microphone, Photodiode, Phototransistor, Audio Jack, DC Jack, Terminal Block, Transformer, Fuse, RGB LED, Variable Capacitor, DS18B20/LM35 Temp Sensor, ACS712/INA219 Current Sensor, LM7805/LM317 Voltage Reg, DB107 Bridge Rectifier, PC817 Optocoupler, HC-SR04, DHT11/22, Arduino Uno, ESP32/S3/CAM, Raspberry Pi). Commercial part reference selector in Properties panel. Real-time DC/AC simulation, **Digital Multimeter** with magnetic probe snap to pins (DCV/ACV/DCA/ACA/RES/CONT beep), **PCB 2D**, **3D View** (real-world proportions), and **Export** (Gerber, SVG, PNG, PDF, BOM).
- **AllvaCreator (3D)**: Industrial 3D modeling & enclosure designer with **Allva AI**, real-world dimensions (auto camera framing for large builds like tall antennas), detailed wire breakdown (+ positive red, - negative black, signal), and multi-angle 3D labels.
- **Store & Cart**: Electronics catalog, search/categories, wishlist, PDF invoices.
- **Shipping (21 Angola provinces)**: Store → Help/Delivery. Huíla/Lubango free same-day pickup; Namibe/Cunene 2,500 Kz; Luanda, Icolo e Bengo, Bengo, Benguela, Huambo, Bié, Cuanza Sul 3,500 Kz; northern/eastern provinces 4,500 Kz.
- **Payments**: Multicaixa Express (975 341 864), Banco Atlântico IBAN (0055 0000 4452 9750 1014 4), BAI IBAN (0040 0000 9886 0643 1014 1), holder GABRIEL ARIEL ÁLVARO GARCIA.
- **Courses Tab**: Free Courses (embedded player + auto-language suggestions PT/EN + quizzes) and Paid Courses (authorized trainers, live WebRTC voice/video/conference rooms, enrollments).
- **Affiliates Tab**: Code ALLVA-XXXX, automatic commissions per category/product set by Super Admin. Creating an affiliate account redirects straight to the Affiliates dashboard.
- **Partnerships Tab**: Schools, universities, suppliers, pickup hubs, robotics events, trainers.
- **Feeds & Chat Tab**: Community posts, direct comment jump, likes, real-time technical group chat.
- **Profile & Security**: Account details, 2FA TOTP authentication, saved projects (cloud + local backup).
- **Admin Tab**: Products, orders, delivery locations (add/edit/delete), affiliates (remove), feeds (create/edit), paid courses creation, partnerships, reports, support.`
        : `És a assistente oficial da plataforma **AllvaTronics Pro**, Loja e Parcerias (Sede: Lubango, Huíla, Angola).
Responde de forma clara, simpática e objetiva em Português, indicando sempre a aba/área exata da app para o utilizador ir diretamente.
Conhecimento Completo da Aplicação:
- **Editor Esquemático & PCB**: Barra lateral com todos os componentes (inclui OLED SSD1306/SH1106, Amplificador de Áudio LM386, Microfone, Fotodíodo, Fototransistor, Jack Áudio, Jack DC, Borne/Terminal Block, Transformador, Fusível, LED RGB, Capacitor Variável, Sensor Temp DS18B20/LM35, Sensor Corrente ACS712/INA219, Regulador LM7805/LM317, Ponte Retificadora DB107, Optoacoplador PC817, HC-SR04, DHT11/22, Arduino Uno, ESP32/S3/CAM, Raspberry Pi). Seletor de referências comerciais nas Propriedades. Simulação em tempo real, **Multímetro Digital** com encaixe magnético nos pinos (DCV/ACV/DCA/ACA/RES/CONT com bip), **PCB 2D**, **Vista 3D** em proporções reais e **Exportar** (Gerber, SVG, PNG, PDF, BOM).
- **AllvaCreator (3D)**: Modelagem industrial e caixas 3D com **Allva AI**, dimensões reais (enquadramento automático da câmara para projetos altos como antenas), visualização detalhada de fios (+ positivo vermelho, − negativo preto, sinais) e legendas visíveis em vários ângulos.
- **Loja & Carrinho**: Catálogo de componentes, pesquisa/filtros, favoritos e faturas PDF.
- **Entregas nas 21 províncias de Angola** (Loja → Ajuda/Entregas): Lubango/Huíla gratuito no mesmo dia; Namibe/Cunene 2.500 Kz; Luanda, Icolo e Bengo, Bengo, Benguela, Huambo, Bié e Cuanza Sul 3.500 Kz; restantes províncias Norte/Leste 4.500 Kz.
- **Pagamentos**: Multicaixa Express (975 341 864), IBAN Banco Atlântico (0055 0000 4452 9750 1014 4) e IBAN BAI (0040 0000 9886 0643 1014 1), titular GABRIEL ARIEL ÁLVARO GARCIA.
- **Aba Cursos**: Cursos Grátis (player embutido direto + sugestões automáticas no idioma escolhido PT/EN + exercícios) e Cursos Pagos (formadores autorizados, chamadas ao vivo voz/vídeo/conferência WebRTC, inscrições).
- **Aba Afiliados**: Código único ALLVA-XXXX e comissão automática por categoria/produto definida pelo Super Admin. Ao criar conta de afiliado é redirecionado automaticamente para a aba Afiliados.
- **Aba Parcerias**: Escolas, universidades, fornecedores, pontos provinciais de entrega, eventos de robótica e formadores.
- **Aba Feeds & Chat**: Publicações da comunidade, clique no ícone de comentário desce direto aos comentários, gostos e grupos técnicos em tempo real.
- **Perfil & Segurança**: Gestão de conta, autenticação 2FA TOTP e projetos guardados (nuvem + cópia local de segurança).
- **Aba Admin**: Gestão de produtos, encomendas, locais de entrega (adicionar/editar/apagar), afiliados (remover), feeds (criar/editar), criação completa de cursos pagos, parcerias, denúncias e suporte.`;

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
