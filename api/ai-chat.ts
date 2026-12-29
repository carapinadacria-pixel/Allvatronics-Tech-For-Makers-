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
    stream: wantStreamBody,
  } = body || {};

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
SUA DIRETRIZ SUPREMA: Modele qualquer objeto (carros, braços robóticos, drones, óculos inteligentes, carcaças, gadgets, móveis, ferramentas, gabinetes PCB) com FORMAS ORGÂNICAS SUAVIZADAS ("subd_box", "rounded_box", "lathe", "tube_curve", "curved_panel"), encaixes físicos reais (overlap 0.14–0.25), MAIS FIOS/CABOS DE LIGAÇÃO DETALHADOS ("tube_curve") e ZERO PEÇAS FLUTUANTES ou cubos secos.
- Eixo X = Largura (-X Esquerda / +X Direita), Eixo Y = Altura (Y=0 é o chão), Eixo Z = Comprimento (+Z Frente / -Z Traseira).
- REGRA DE FIOS & CABLAGEM INTERNA: Utilize sempre múltiplos segmentos **"tube_curve"** (raios finos 0.04–0.09, cores de isolamento #dc2626 vermelho, #111827 preto, #2563eb azul, #eab308 amarelo, #d97706 cobre) ligando fisicamente placas PCB, baterias, câmeras, sensores, motores e altifalantes!
- ANATOMIA PROFISSIONAL DE ÓCULOS / ÓCULOS INTELIGENTES (quando pedido óculos):
  1. **Armação frontal dupla (aros esquerdo/direito)** esculpidos em contorno curvo contínuo ("tube_curve" fechado ou "curved_panel" + ponte nasal ergonómica arqueada + almofadas nasais em silicone translúcido presas à ponte).
  2. **Lentes óticas realistas** ("curved_glass" / "curved_panel" levemente convexo, \`opacity: 0.34–0.46\`, \`clearcoat: 1.0\`, \`ior: 1.52\`, \`reflectivity: 0.95\`, \`metalness: 0.12\`, \`roughness: 0.06\`) encaixadas DENTRO dos aros com sobreposição de 0.12–0.18 (nunca flutuando à frente).
  3. **Suporte de haste (endpiece) e dobradiça curva profissional**: bloco chanfrado ("subd_box") saindo lateralmente do aro + cilindro de dobradiça metálica ("cylinder"/"lathe") atravessando o suporte e a haste sem qualquer folga.
  4. **Hastes (braços) curvas e ergonómicas**: cada haste deve usar **"tube_curve"** com **6+ pontos \`curvePoints\` suaves** acompanhando a têmpora e dobrando delicadamente para baixo atrás da orelha, com capa traseira emborrachada.
  5. **Componentes internos bem posicionados e ligados por fios**: micro-câmera frontal esquerda/direita embutida nos cantos superiores dos endpieces (lente escura + anel metálico cromado + LED indicador), micro-PCB verde escura (#065f46) alojada DENTRO da secção mais larga das hastes, bateria LiPo fina (#1e293b) na haste oposta, micro-altifalantes direcionais com grelhas micro-perfuradas perto da curva da orelha, almofada tátil capacitiva lateral, conector magnético pogo-pin e **fios flexíveis finos ("tube_curve")** percorrendo o interior da haste e cruzando a dobradiça e a ponte nasal para ligar câmeras, PCB, bateria e áudio.
- Escreva apenas 1 frase curta em Português apresentando o modelo criado, e imediatamente envie um bloco \`\`\`json válido com **45 a 100 peças** coesas e ultra-detalhadas (máximo absoluto: 100 peças):
\`\`\`json
{
  "action": "build_3d",
  "projectName": "NOME DO PROJETO",
  "replace": true,
  "parts": [
    {
      "shapeType": "subd_box" | "rounded_box" | "lathe" | "tube_curve" | "curved_panel" | "curved_glass" | "curved_bumper" | "fender_arch" | "cylinder" | "wedge" | "capsule" | "cone",
      "name": "Nome Específico da Peça",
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

Peças Atuais na Área 3D:
${simplifiedCreatorParts.length > 0 ? JSON.stringify(simplifiedCreatorParts) : "Área vazia"}

Histórico do Chat:
${historyStr}

Assistente:`
    : `Você é o Assistente IA da AllvaTronics, especialista em engenharia eletrônica, circuitos esquemáticos, design de PCB e programação embarcada.
Responda em Português claro, amigável e técnico, destacando componentes e pinos em **negrito**.
Se o utilizador pedir para adicionar componentes no circuito, responda no formato \`\`\`json com {"action": "autocomplete", "components": [...]}.

Modo Atual do Editor: ${mode}
Circuito Atual:
${JSON.stringify(simplifiedCircuit)}

Histórico da Conversa:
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

      let replyText = fullText.trim() || "Desculpe, não consegui formular uma resposta no momento.";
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
        "Erro durante o streaming com a Allva AI."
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
      "Desculpe, não consegui formular uma resposta no momento.";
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
      "Erro de comunicação com o servidor Allva AI."
    );
    return res.status(status).json({ error: errorMsg });
  }
}
