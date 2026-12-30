import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string {
  return String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractBase64Image(raw: string): { mimeType: string; base64Data: string } {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(String(raw || "").trim());
  if (m) {
    return { mimeType: m[1], base64Data: m[2] };
  }
  return { mimeType: "image/jpeg", base64Data: String(raw || "").trim() };
}

function extractActionJsonFromReply(replyText: string): { fullMatch: string; data: any } | null {
  if (!replyText) return null;
  const fencedRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fencedRegex.exec(replyText)) !== null) {
    const candidate = match[1].trim();
    if (!candidate.startsWith("{")) continue;
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && (parsed.action === "build_3d" || parsed.action === "autocomplete")) {
        return { fullMatch: match[0], data: parsed };
      }
    } catch {
      // Try next block or cleanup trailing commas
      try {
        const cleaned = candidate.replace(/,\s*([}\]])/g, "$1");
        const parsed = JSON.parse(cleaned);
        if (parsed && typeof parsed === "object" && (parsed.action === "build_3d" || parsed.action === "autocomplete")) {
          return { fullMatch: match[0], data: parsed };
        }
      } catch {
        // Ignore invalid block
      }
    }
  }
  return null;
}

function normalizeVec3(raw: any, fallback: [number, number, number]): [number, number, number] {
  if (Array.isArray(raw) && raw.length >= 3) {
    const x = Number(raw[0]);
    const y = Number(raw[1]);
    const z = Number(raw[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      return [x, y, z];
    }
  }
  return fallback;
}

function normalizeBuild3DParts(parts: any[]): any[] {
  return parts
    .filter((p) => p && typeof p === "object")
    .slice(0, 100)
    .map((p, idx) => {
      const position = normalizeVec3(p.position || p.transform?.position, [0, 0.5, 0]);
      const rotation = normalizeVec3(p.rotation || p.transform?.rotation, [0, 0, 0]);
      const scale = normalizeVec3(p.scale || p.transform?.scale, [1, 1, 1]);
      return {
        ...p,
        id: String(p.id || `ai-part-${idx + 1}`),
        name: String(p.name || `Peça ${idx + 1}`),
        shapeType: String(p.shapeType || "subd_box"),
        hexColor: String(p.hexColor || "#64748b"),
        position,
        rotation,
        scale,
        transform: { position, rotation, scale },
      };
    });
}

function extractStreamingPartsFromText(fullText: string): {
  displayReply: string;
  inJsonBlock: boolean;
  parts: any[];
  projectName?: string;
  replace: boolean;
} {
  const fenceStart = fullText.search(/```(?:json)?/i);
  if (fenceStart === -1) {
    return {
      displayReply: fullText.trim(),
      inJsonBlock: false,
      parts: [],
      replace: true,
    };
  }

  const displayReply = fullText.slice(0, fenceStart).trim();
  const jsonSlice = fullText.slice(fenceStart);

  let projectName: string | undefined;
  const pnMatch = /"projectName"\s*:\s*"([^"]+)"/.exec(jsonSlice);
  if (pnMatch) projectName = pnMatch[1];

  const replaceMatch = /"replace"\s*:\s*(true|false)/.exec(jsonSlice);
  const replace = replaceMatch ? replaceMatch[1] === "true" : true;

  const partsKeyIdx = jsonSlice.indexOf('"parts"');
  const extractedParts: any[] = [];
  if (partsKeyIdx !== -1) {
    const arrStart = jsonSlice.indexOf("[", partsKeyIdx);
    if (arrStart !== -1) {
      let depth = 0;
      let objStart = -1;
      let inStr = false;
      let esc = false;
      for (let i = arrStart + 1; i < jsonSlice.length; i++) {
        const ch = jsonSlice[i];
        if (esc) {
          esc = false;
          continue;
        }
        if (ch === "\\" && inStr) {
          esc = true;
          continue;
        }
        if (ch === '"') {
          inStr = !inStr;
          continue;
        }
        if (inStr) continue;
        if (ch === "{") {
          if (depth === 0) objStart = i;
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0 && objStart !== -1) {
            const rawObj = jsonSlice.slice(objStart, i + 1);
            try {
              extractedParts.push(JSON.parse(rawObj));
            } catch {
              // Skip incomplete object
            }
            objStart = -1;
          }
        } else if (ch === "]" && depth === 0) {
          break;
        }
      }
    }
  }

  return {
    displayReply,
    inJsonBlock: true,
    parts: extractedParts.length > 0 ? normalizeBuild3DParts(extractedParts) : [],
    projectName,
    replace,
  };
}

function formatGeminiError(err: any, fallback: string): { status: number; errorMsg: string } {
  const status = Number(err?.status || err?.statusCode || 500);
  const rawMsg = String(err?.message || fallback);
  const lower = rawMsg.toLowerCase();

  if (status === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      errorMsg: "A cota de IA esgotou temporariamente. Tente novamente mais tarde.",
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("api key")
  ) {
    return {
      status: 403,
      errorMsg:
        "A chave GEMINI_API_KEY configurada na Vercel é inválida ou não tem permissão. Confirme em Settings → Environment Variables.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    errorMsg: rawMsg || fallback,
  };
}

async function readJsonBody(req: any): Promise<any> {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    return JSON.parse(req.body);
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: any) => {
      raw += String(chunk);
    });
    req.on("end", () => {
      try {
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

async function createStreamWithFallback(
  ai: GoogleGenAI,
  params: {
    preferredModels: string[];
    input: any;
    generation_config?: Record<string, any>;
  }
) {
  let lastErr: any = null;
  for (const model of params.preferredModels) {
    try {
      return await ai.interactions.create({
        model,
        input: params.input,
        stream: true,
        store: false,
        ...(params.generation_config ? { generation_config: params.generation_config } : {}),
      } as any);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Nenhum modelo Gemini disponível.");
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    preferredModels: string[];
    input: any;
    generation_config?: Record<string, any>;
  }
) {
  let lastErr: any = null;
  for (const model of params.preferredModels) {
    try {
      return await ai.interactions.create({
        model,
        input: params.input,
        store: false,
        ...(params.generation_config ? { generation_config: params.generation_config } : {}),
      } as any);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Nenhum modelo Gemini disponível.");
}

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido. Use POST." });
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return res.status(500).json({
      error:
        "GEMINI_API_KEY não está configurada no servidor da Vercel. Adicione a variável em Settings → Environment Variables e faça redeploy.",
    });
  }

  let body: any = {};
  try {
    body = await readJsonBody(req);
  } catch {
    return res.status(400).json({ error: "Corpo JSON inválido." });
  }

  const {
    messages = [],
    circuit,
    mode = "schematic",
    allvaCreatorMode,
    creatorParts,
    language = "pt",
    stream: wantStreamBody,
  } = body || {};
  const isEn = language === "en";
  const langRule = isEn
    ? "\n\nCRITICAL LANGUAGE RULE: The user's app language is ENGLISH. You MUST respond, explain, name parts, name wires, name the project, and write every single visible word STRICTLY in English (never Portuguese).\n"
    : "\n\nREGRA DE IDIOMA: O idioma do utilizador é PORTUGUÊS. Responda, explique e nomeie todas as peças, fios e projeto em Português.\n";

  const wantsStream =
    Boolean(wantStreamBody) || String(req.headers?.accept || "").includes("text/event-stream");

  const simplifiedCircuit = Array.isArray(circuit)
    ? circuit.slice(0, 120).map((c: any) => ({
        id: c.id,
        type: c.componentType || c.type,
        name: c.name,
        value: c.value,
        position: { x: Math.round(c.x || 0), y: Math.round(c.y || 0) },
      }))
    : [];

  const rawCreatorParts = Array.isArray(creatorParts) ? creatorParts : [];
  const simplifiedCreatorParts = rawCreatorParts
    .filter((p: any) => p?.pcbRole !== "trace" && p?.pcbRole !== "pad")
    .slice(0, 60)
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      pcbRole: p.pcbRole,
      shapeType: p.shapeType,
      hexColor: p.hexColor,
      position: p.transform?.position || p.position,
      rotation: p.transform?.rotation || p.rotation,
      scale: p.transform?.scale || p.scale,
    }));

  const historyStr = Array.isArray(messages)
    ? messages
        .slice(-16)
        .map((m: any) => `${m.sender === "ai" ? "Assistant" : "User"}: ${m.text || ""}`)
        .join("\n")
    : "";

  const lastMessage = Array.isArray(messages) && messages.length > 0 ? messages[messages.length - 1] : null;

  const systemPrompt = allvaCreatorMode
    ? `Você é o Allva AI, Arquiteto-Chefe de Engenharia Mecânica e Modelador 3D Industrial Estilo Blender (Subdivision Surfaces / SubD) do AllvaCreator.
SUA DIRETRIZ SUPREMA: Modele qualquer objeto (antenas, carros, braços robóticos, drones, óculos inteligentes, carcaças, gadgets, móveis, ferramentas, gabinetes PCB) com FORMAS ORGÂNICAS SUAVIZADAS ("subd_box", "rounded_box", "lathe", "tube_curve", "curved_panel"), **ENCAIXES FÍSICOS REAIS**, **ACABAMENTOS INDUSTRIAIS PREMIUM** e **ZERO PEÇAS FLUTUANTES**.
- **SISTEMA DE COORDENADAS & ENCAIXE RIGOROSO (OBRIGATÓRIO)**:
  - Eixo X = Largura (-X Esquerda / +X Direita), Eixo Y = Altura (**Y = 0 é o plano exato do chão**), Eixo Z = Comprimento (+Z Frente / -Z Traseira).
  - **REGRA ANTI-FLUTUAÇÃO**: Toda peça apoiada no chão DEVE ter \`position.y = scale.y / 2\` (base exatamente em Y=0). Toda peça montada sobre outra peça (base de altura \`H_base\` e topo em \`Y_topo\`) DEVE ter \`position.y = Y_topo + scale.y / 2 - 0.10\` (sobreposição estrutural de 0.08–0.18 para eliminar frestas).
  - **DIMENSÕES REAIS**: Respeite proporções reais do objeto pedido (ex.: uma antena Yagi/vertical externa pode ter 20–80 unidades de altura com mastro, braços e elementos bem alinhados; a câmara faz enquadramento automático).
- **ACABAMENTOS & MATERIAIS**:
  - Metal escovado/alumínio: \`metalness: 0.85–0.95\`, \`roughness: 0.18–0.32\`, \`clearcoat: 0.2\`.
  - Plástico técnico mate/ABS: \`metalness: 0.05\`, \`roughness: 0.55–0.72\`, \`bevelRadius: 0.15–0.28\`.
  - Pintura automóvel/gloss: \`metalness: 0.45\`, \`roughness: 0.14\`, \`clearcoat: 1.0\`.
  - Vidro/lente: \`opacity: 0.34–0.46\`, \`ior: 1.52\`, \`roughness: 0.05\`, \`clearcoat: 1.0\`.
  - Cobre/PCB: PCB verde \`#065f46\`, pads dourados \`#d4af37\`, cobre \`#d97706\`.
- **REGRA DE FIOS & CABLAGEM DETALHADA ("tube_curve")**:
  - Sempre inclua fios conectando **exatamente** os terminais/centros das peças ligadas (bateria → regulador → PCB → sensores/motores/antena/altifalante).
  - Use nomes claros indicando polaridade e função (ex.: \`"Fio + Alimentação 5V (Bateria→PCB)"\`, \`"Fio - GND (Bateria→PCB)"\`, \`"Fio Sinal I2C SDA (ESP32→OLED)"\`).
  - Cores padrão: **\`#dc2626\` Vermelho (+ Positivo / VCC)**, **\`#111827\` Preto (− Negativo / GND)**, **\`#2563eb\` Azul (Sinal/RX/SDA)**, **\`#eab308\` Amarelo (TX/SCL/PWM)**, **\`#16a34a\` Verde (Dados)**, raio fino \`0.04–0.09\`.
- **ANATOMIA PROFISSIONAL DE ÓCULOS / ÓCULOS INTELIGENTES** (quando pedido):
  1. Armação frontal dupla com aros contínuos, ponte nasal arqueada e almofadas nasais presas sem folga.
  2. Lentes óticas convexas encaixadas DENTRO dos aros (overlap 0.12–0.18).
  3. Endpieces + dobradiças metálicas cilíndricas atravessando o suporte e as hastes.
  4. Hastes curvas ("tube_curve" 6+ pontos) + capa traseira emborrachada.
  5. Micro-câmeras, micro-PCB verde, bateria LiPo fina, micro-altifalantes e fios internos atravessando a dobradiça e a ponte.
- ${isEn ? "Write only 1 short sentence in English presenting the model created, and immediately emit a valid" : "Escreva apenas 1 frase curta em Português apresentando o modelo criado, e imediatamente envie um bloco"} \`\`\`json ${isEn ? "block with **35 to 90 parts** (absolute max: 100 parts):" : "válido com **35 a 90 peças** bem apoiadas, coesas e detalhadas (máximo absoluto: 100 peças):"}
\`\`\`json
{
  "action": "build_3d",
  "projectName": "${isEn ? "PROJECT NAME" : "NOME DO PROJETO"}",
  "replace": true,
  "parts": [
    {
      "shapeType": "subd_box" | "rounded_box" | "lathe" | "tube_curve" | "curved_panel" | "curved_glass" | "curved_bumper" | "fender_arch" | "cylinder" | "wedge" | "capsule" | "cone",
      "name": "${isEn ? "Specific Part Name (e.g. Wire + VCC Battery→PCB)" : "Nome Específico da Peça (ex: Fio + VCC Bateria→PCB)"}",
      "hexColor": "#hex",
      "metalness": 0.8,
      "roughness": 0.25,
      "opacity": 1.0,
      "clearcoat": 0.6,
      "ior": 1.5,
      "position": [0, 0, 0],
      "rotation": [0, 0, 0],
      "scale": [10, 2, 8],
      "curvePoints": [[0,0,0],[1,0.2,0.5]],
      "bevelRadius": 0.18,
      "subdivisions": 2
    }
  ]
}
\`\`\`
${langRule}
${isEn ? "Current Parts in 3D Scene:" : "Peças Atuais na Área 3D:"}
${simplifiedCreatorParts.length > 0 ? JSON.stringify(simplifiedCreatorParts) : (isEn ? "Empty workspace" : "Área vazia")}

${isEn ? "Chat History:" : "Histórico do Chat:"}
${historyStr}

Assistant:`
    : `Você é o Assistente IA Sênior da AllvaTronics Pro, especialista em engenharia eletrônica, seleção correta de componentes, esquemáticos limpos, layout de PCB e simulação.
Responda em Português claro, técnico e objetivo, destacando componentes, referências comerciais e pinos em **negrito**.

**BIBLIOTECA EXATA DE COMPONENTES DO EDITOR** (use APENAS estes \`type\` ao emitir JSON \`autocomplete\`):
- Passivos: \`resistor\`, \`capacitor\`, \`capacitor_elec\`, \`capacitor_var\`, \`inductor\`, \`potentiometer\`, \`crystal\`, \`fuse\`
- Semicondutores & Óptica: \`diode\`, \`zener_diode\`, \`photodiode\`, \`phototransistor\`, \`bridge_rectifier\`, \`optocoupler\`, \`transistor\`, \`transistor_pnp\`, \`mosfet\`, \`mosfet_p\`, \`led\`, \`led_rgb\`, \`lamp\`
- CIs & Áudio: \`ic\`, \`timer555\`, \`opamp\`, \`audio_amp\`, \`voltage_reg\`, \`motor_driver\`, \`logic_and\`, \`logic_or\`, \`logic_nand\`, \`logic_nor\`, \`logic_not\`, \`logic_xor\`
- Microcontroladores & Displays: \`arduino_uno\`, \`esp32\`, \`esp32s3\`, \`esp32_cam\`, \`xiao_esp32_sense\`, \`esp8266\`, \`raspberry_pi\`, \`attiny85\`, \`stm32_bluepill\`, \`oled\`, \`seven_segment\`
- Sensores & RF: \`ldr\`, \`ntc\`, \`temp_sensor\`, \`current_sensor\`, \`dht11\`, \`ultrasonic\`, \`gas_sensor\`, \`accelerometer\`, \`gps\`, \`hc05\`, \`microphone\`
- Alimentação, Conectores & Eletromecânica: \`battery\`, \`ac_source\`, \`powersupply\`, \`transformer\`, \`ground\`, \`dc_jack\`, \`audio_jack\`, \`terminal_block\`, \`usb_c\`, \`micro_usb\`, \`switch\`, \`relay\`, \`relay_module\`, \`buzzer\`, \`motor\`, \`servo_motor\`, \`stepper_motor\`, \`protoboard\`, \`digital_multimeter\`, \`voltmeter\`, \`ammeter\`, \`oscilloscope\`

**REFERÊNCIAS COMERCIAIS RECOMENDADAS** (use no campo \`value\`):
- \`oled\`: **SSD1306** (0.96" I2C), **SH1106** (1.3" I2C), **SSD1309**, **SSD1351**
- \`audio_amp\`: **LM386**, **PAM8403**, **TDA2030**, **TDA7297**
- \`temp_sensor\`: **DS18B20**, **LM35**, **TMP36**, **DHT22**
- \`current_sensor\`: **ACS712**, **INA219**, **MAX471**
- \`voltage_reg\`: **LM7805**, **LM7812**, **LM317T**, **AMS1117-3.3**
- \`bridge_rectifier\`: **DB107**, **KBP206**, **GBJ2510**
- \`optocoupler\`: **PC817**, **4N35**, **MOC3021**
- \`photodiode\`: **BPW34**, **SFH203** | \`phototransistor\`: **BPW40**, **SFH309**
- \`opamp\`: **LM358**, **LM741**, **TL072** | \`timer555\`: **NE555**
- \`transistor\`: **2N2222**, **BC547**, **TIP31C** | \`mosfet\`: **IRFZ44N**, **IRLZ44N**

**REGRAS DE LIGAÇÃO ESQUEMÁTICO & PCB**:
1. Explique SEMPRE a ligação pino-a-pino correta (ex.: **VCC → 5V/3.3V**, **GND → GND**, **I2C SDA/SCL**, **resistência limitadora de 220Ω–330Ω em série com cada LED**, **díodo flyback 1N4007 em paralelo com bobina de relé/motor**, **condensadores de desacoplamento 100nF perto dos pinos de alimentação**).
2. Ao posicionar componentes em \`autocomplete\`, espalhe-os numa grelha limpa (múltiplos de **20px**, espaçamento mínimo **120px** entre centros para evitar sobreposições).
3. Para fontes AC/transformador, ligue **AC → Fusível → Transformador → Ponte Retificadora (DB107) → Capacitor Eletrolítico → Regulador (LM7805) → Carga**.
4. Se o utilizador pedir para adicionar/montar componentes no editor, emita bloco \`\`\`json com \`{"action": "autocomplete", "components": [{"type": "...", "x": 100, "y": 100, "value": "..."}], "wires": [{"points": [{"x":...,"y":...},{"x":...,"y":...}]}]}\`.

${langRule}
${isEn ? "Current Editor Mode:" : "Modo Atual do Editor:"} ${mode}
${isEn ? "Current Circuit:" : "Circuito Atual:"}
${JSON.stringify(simplifiedCircuit)}

${isEn ? "Conversation History:" : "Histórico da Conversa:"}
${historyStr}

Assistant:`;

  const inputBlocks: any[] = [];
  if (lastMessage?.imageBase64) {
    const { mimeType, base64Data } = extractBase64Image(lastMessage.imageBase64);
    inputBlocks.push({
      type: "image",
      mime_type: mimeType,
      data: base64Data,
    });
  }
  inputBlocks.push({ type: "text", text: systemPrompt });

  const preferredModels = allvaCreatorMode
    ? ["gemini-helium", "gemini-3.5-flash-lite"]
    : ["gemini-3.5-flash-lite", "gemini-helium"];

  const ai = createGeminiClient(apiKey);

  if (wantsStream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const sendSse = (event: string, payload: any) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const stream = (await createStreamWithFallback(ai, {
        preferredModels,
        input: inputBlocks,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: allvaCreatorMode ? 24576 : 2048,
        },
      })) as any;

      let fullText = "";
      let lastDisplaySent = "";
      let emittedPartCount = 0;

      for await (const chunk of stream) {
        const deltaText =
          (chunk?.event_type === "step.delta" || chunk?.event_type === "content.delta") &&
          chunk?.delta?.type === "text" &&
          typeof chunk?.delta?.text === "string"
            ? chunk.delta.text
            : typeof chunk?.text === "string"
              ? chunk.text
              : "";
        if (!deltaText) continue;

        fullText += deltaText;
        const partial = extractStreamingPartsFromText(fullText);

        if (partial.displayReply !== lastDisplaySent || partial.inJsonBlock) {
          lastDisplaySent = partial.displayReply;
          sendSse("delta", {
            displayReply: partial.displayReply,
            inJsonBlock: partial.inJsonBlock,
            partCount: partial.parts.length,
          });
        }

        if (allvaCreatorMode && partial.parts.length > emittedPartCount) {
          emittedPartCount = partial.parts.length;
          sendSse("part", {
            parts: partial.parts,
            emittedCount: emittedPartCount,
            projectName: partial.projectName,
            replace: partial.replace,
          });
        }
      }

      let replyText =
        fullText.trim() ||
        (isEn
          ? "Sorry, I could not generate a response right now."
          : "Desculpe, não consegui formular uma resposta no momento.");
      let actionData: any = null;
      if (allvaCreatorMode) {
        const extracted = extractActionJsonFromReply(replyText);
        if (extracted?.data?.action === "build_3d" && Array.isArray(extracted.data.parts)) {
          extracted.data.parts = normalizeBuild3DParts(extracted.data.parts);
          actionData = extracted.data;
          const cleanBlock = "```json\n" + JSON.stringify(extracted.data, null, 2) + "\n```";
          replyText = replyText.replace(extracted.fullMatch, cleanBlock);
        }
      }

      sendSse("done", { reply: replyText, actionData });
      res.end();
      return;
    } catch (streamErr: any) {
      const { status, errorMsg } = formatGeminiError(
        streamErr,
        isEn ? "Error while streaming with Allva AI." : "Erro durante o streaming com a Allva AI."
      );
      sendSse("error", { error: errorMsg, status });
      res.end();
      return;
    }
  }

  try {
    const interaction: any = await generateWithFallback(ai, {
      preferredModels,
      input: inputBlocks,
      generation_config: {
        thinking_level: "minimal",
        max_output_tokens: allvaCreatorMode ? 24576 : 2048,
      },
    });
    let replyText =
      String(interaction?.output_text || "").trim() ||
      (isEn
        ? "Sorry, I could not generate a response right now."
        : "Desculpe, não consegui formular uma resposta no momento.");
    let actionData: any = null;
    if (allvaCreatorMode) {
      const extracted = extractActionJsonFromReply(replyText);
      if (extracted?.data?.action === "build_3d" && Array.isArray(extracted.data.parts)) {
        extracted.data.parts = normalizeBuild3DParts(extracted.data.parts);
        actionData = extracted.data;
      }
    }
    return res.status(200).json({ reply: replyText, actionData });
  } catch (err: any) {
    const { status, errorMsg } = formatGeminiError(
      err,
      isEn ? "Error communicating with Allva AI server." : "Erro de comunicação com o servidor Allva AI."
    );
    return res.status(status).json({ error: errorMsg });
  }
}
