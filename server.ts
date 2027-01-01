import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import fsSync from "fs";
import { createServer as createViteServer } from "vite";
import { createServer as createHttpServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { initializeApp as initAdminApp, getApps as getAdminApps } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { GoogleGenAI } from "@google/genai";
import { alignAndRouteConvertedCircuit } from "./src/lib/circuitAutoAlign";
import {
  extractActionJsonFromReply,
  extractStreamingPartsFromText,
  normalizeBuild3DParts,
} from "./src/lib/creator3dUtils";
import { BASE_STORE_PRODUCTS_META } from "./src/data/storeBaseCatalogMeta";
import {
  DEFAULT_BANK_SETTINGS,
  DEFAULT_PROVINCE_DELIVERY_SETTINGS,
  type PaymentBankSettings,
  type ProvinceDeliverySetting,
} from "./src/lib/communityTypes";

const SUPER_ADMIN_EMAIL = "weyaalberto27@gmail.com";
const SUPER_ADMIN_EMAILS = ["weyaalberto27@gmail.com", "carapinadacria@gmail.com"];
const isSuperAdminEmail = (email?: string | null) => {
  const norm = String(email || "").trim().toLowerCase();
  return Boolean(norm && SUPER_ADMIN_EMAILS.includes(norm));
};

let adminAuthInstance: ReturnType<typeof getAdminAuth> | null = null;
async function initFirebaseAdminIfReady() {
  try {
    const projectId =
      process.env.VITE_FIREBASE_PROJECT_ID ||
      process.env.FIREBASE_PROJECT_ID ||
      "allvatronics-tech";
    if (getAdminApps().length === 0) {
      initAdminApp({ projectId });
    }
    adminAuthInstance = getAdminAuth();
  } catch (err) {
    console.warn("[AllvaTronics Auth] Firebase Admin init warning:", err);
  }
}

const STORE_DATA_DIR = path.resolve(process.cwd(), "data");
const STORE_DB_PATH = path.resolve(STORE_DATA_DIR, "allva_store_db.json");
const STORE_UPLOADS_DIR = path.resolve(STORE_DATA_DIR, "uploads");
if (
  !STORE_DB_PATH.startsWith(STORE_DATA_DIR + path.sep) ||
  !STORE_UPLOADS_DIR.startsWith(STORE_DATA_DIR + path.sep)
) {
  throw new Error("Invalid store DB path configuration");
}

const DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS: Record<string, number> = {
  resistives: 5,
  capacitors: 5,
  leds_displays: 7,
  semiconductors_ics: 8,
  mcu_sensors: 10,
  boards_cables_kits: 12,
};

interface ServerStoreNote {
  id: string;
  userId: string;
  author: string;
  province: string;
  comment: string;
  createdAt: string;
}

interface ServerUserProfile {
  userId: string;
  displayName: string;
  bio: string;
  photoDataUrl?: string;
  phoneNumber?: string;
  phoneVisible?: boolean;
  twoFactorEnabled?: boolean;
  updatedAt: string;
}

interface ServerTwoFactorRecord {
  secret: string;
  pendingSecret?: string;
  recoveryHashes: string[];
  enabled: boolean;
  updatedAt: string;
}

interface ServerAffiliateRecord {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  province: string;
  channel: string;
  socialHandle: string;
  motivation: string;
  affiliateCode: string;
  createdAt: string;
}

interface ServerAdminRecord {
  email: string;
  role: "super_admin" | "admin" | "formador";
  addedBy: string;
  addedAt: string;
}

interface ServerTrackedUser {
  userId: string;
  email: string;
  displayName: string;
  photoDataUrl?: string;
  banned?: boolean;
  lastSeenAt: string;
  createdAt: string;
}

interface ServerMaintenanceState {
  enabled: boolean;
  messagePt: string;
  messageEn: string;
  updatedBy: string;
  updatedAt: string;
}

interface ServerFeedComment {
  id: string;
  userId: string;
  email: string;
  authorName: string;
  photoDataUrl?: string;
  text: string;
  flagged?: boolean;
  createdAt: string;
}

interface ServerFeedPost {
  id: string;
  authorEmail: string;
  authorName: string;
  authorPhoto?: string;
  title: string;
  caption: string;
  imageUrl: string;
  videoUrl?: string;
  category: string;
  likes: string[];
  comments: ServerFeedComment[];
  createdAt: string;
}

interface ServerChatGroup {
  id: string;
  namePt: string;
  nameEn: string;
  descriptionPt: string;
  descriptionEn: string;
  category: string;
  createdBy: string;
  createdAt: string;
  isSystem?: boolean;
}

interface ServerChatMessage {
  id: string;
  groupId: string;
  userId: string;
  email: string;
  authorName: string;
  photoDataUrl?: string;
  text: string;
  imageUrl?: string;
  caption?: string;
  censored?: boolean;
  createdAt: string;
}

interface ServerReportRecord {
  id: string;
  type: "user_report" | "anti_obscenity";
  targetType: "chat_message" | "feed_comment" | "user" | "feed_post";
  targetId: string;
  groupId?: string;
  reportedUserId: string;
  reportedEmail?: string;
  reportedName: string;
  reporterUserId: string;
  reporterEmail?: string;
  reporterName: string;
  reason: string;
  excerpt: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

interface ServerStoreDb {
  likes: Record<string, string[]>;
  recommendations: Record<string, string[]>;
  saved: Record<string, string[]>;
  notes: Record<string, ServerStoreNote[]>;
  profiles: Record<string, ServerUserProfile>;
  twoFactorSecrets: Record<string, ServerTwoFactorRecord>;
  orders: any[];
  partnerships: any[];
  affiliates: ServerAffiliateRecord[];
  admins: ServerAdminRecord[];
  users: Record<string, ServerTrackedUser>;
  bannedIds: string[];
  bannedEmails: string[];
  maintenance: ServerMaintenanceState;
  productOverrides: Record<string, Record<string, any>>;
  customProducts: any[];
  feeds: ServerFeedPost[];
  chatGroups: ServerChatGroup[];
  chatMessages: Record<string, ServerChatMessage[]>;
  reports: ServerReportRecord[];
  paidCourses: any[];
  courseEnrollments: any[];
  trainerAppointments: any[];
  freeCourseProgress: Record<string, Record<string, any>>;
  invoices: any[];
  affiliateCategoryCommissions: Record<string, number>;
  affiliateSales: any[];
  bankSettings: PaymentBankSettings;
  provinceDeliverySettings: ProvinceDeliverySetting[];
  supportThreads?: ServerSupportThread[];
  supportAiAutoReplyEnabled?: boolean;
}

interface ServerSupportMessage {
  id: string;
  senderRole: "user" | "admin" | "ai";
  senderName: string;
  text: string;
  createdAt: string;
}

interface ServerSupportThread {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  status: "open" | "resolved";
  messages: ServerSupportMessage[];
  unreadForAdmin: number;
  unreadForUser: number;
  createdAt: string;
  updatedAt: string;
}

const ANGOLA_SHIPPING_BY_PROVINCE: Record<string, number> = {
  "Huíla": 0,
  "Namibe": 2500,
  "Cunene": 2500,
  "Luanda": 3500,
  "Icolo e Bengo": 3500,
  "Bengo": 3500,
  "Benguela": 3500,
  "Huambo": 3500,
  "Bié": 3500,
  "Cuanza Sul": 3500,
  "Cuanza Norte": 4500,
  "Cabinda": 4500,
  "Zaire": 4500,
  "Uíge": 4500,
  "Malanje": 4500,
  "Cubango": 4500,
  "Cuando": 4500,
  "Lunda Norte": 4500,
  "Lunda Sul": 4500,
  "Moxico": 4500,
  "Moxico Leste": 4500,
};

function normalizeInvoicePaymentMethod(raw: any): "express" | "iban_atlantico" | "iban_bai" {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "iban_atlantico" || s.includes("atlantic") || s.includes("atlântico")) {
    return "iban_atlantico";
  }
  if (s === "iban_bai" || s.includes("bai")) {
    return "iban_bai";
  }
  return "express";
}

function sanitizeSafeVideoUrl(raw: any): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return "";
  if (trimmed.startsWith("/assets/")) return trimmed;
  if (/^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {}
  return "";
}

function sanitizePhoneNumber(raw: any): string {
  const s = String(raw || "").replace(/[^\d+\s\-()]/g, "").trim().slice(0, 24);
  if (!s) return "";
  const digits = s.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 20) return "";
  return s;
}

function sanitizeSafeChatImageUrl(raw: any): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return "";
  if (/^\/api\/uploads\/img-[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif)$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/assets\/[a-zA-Z0-9._/-]+\.(jpg|jpeg|png|webp|gif)$/i.test(trimmed) && !trimmed.includes("..")) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") return "";
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "169.254.169.254" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return "";
    }
    return u.toString();
  } catch {
    return "";
  }
}

function detectImageFormat(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { ext: ".png", mime: "image/png" };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }
  // GIF: GIF87a / GIF89a
  const gifSig = buf.subarray(0, 6).toString("ascii");
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return { ext: ".gif", mime: "image/gif" };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: ".webp", mime: "image/webp" };
  }
  return null;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

function computeTotpCode(secretBase32: string, stepCounter: number): string {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  const hi = Math.floor(stepCounter / 0x100000000);
  const lo = stepCounter >>> 0;
  counterBuf.writeUInt32BE(hi, 0);
  counterBuf.writeUInt32BE(lo, 4);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(codeInt % 1000000).padStart(6, "0");
}

function verifyTotpCode(secretBase32: string, rawCode: string, windowSteps = 1): boolean {
  const code = String(rawCode || "").replace(/\D/g, "");
  if (!secretBase32 || code.length !== 6) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  const codeBuf = Buffer.from(code, "utf8");
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = Buffer.from(computeTotpCode(secretBase32, step + delta), "utf8");
    if (expected.length === codeBuf.length && crypto.timingSafeEqual(expected, codeBuf)) {
      return true;
    }
  }
  return false;
}

function hashRecoveryCode(code: string): string {
  const normalized = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const salt = crypto.randomBytes(12).toString("hex");
  const hash = crypto.scryptSync(normalized, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function verifyRecoveryCodeAgainstHashes(
  rawCode: string,
  hashes: string[]
): { matched: boolean; remaining: string[] } {
  const normalized = String(rawCode || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!normalized || normalized.length < 6) return { matched: false, remaining: hashes };
  for (let i = 0; i < hashes.length; i++) {
    const entry = hashes[i];
    const [salt, storedHex] = entry.split(":");
    if (!salt || !storedHex) continue;
    const derived = crypto.scryptSync(normalized, salt, 32);
    const stored = Buffer.from(storedHex, "hex");
    if (derived.length === stored.length && crypto.timingSafeEqual(derived, stored)) {
      return {
        matched: true,
        remaining: [...hashes.slice(0, i), ...hashes.slice(i + 1)],
      };
    }
  }
  return { matched: false, remaining: hashes };
}

function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const hex = crypto.randomBytes(4).toString("hex").toUpperCase();
    codes.push(`${hex.slice(0, 4)}-${hex.slice(4, 8)}`);
  }
  return codes;
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    if (rateBuckets.size > 2500) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    const clientIp = String(req.headers["x-forwarded-for"] || req.ip || "local")
      .split(",")[0]
      .trim();
    const key = `${bucketName}:${clientIp}`;
    const current = rateBuckets.get(key);
    if (!current || current.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (current.count >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({
        error: `Muitos pedidos em pouco tempo. Aguarde ${retrySec}s e tente novamente.`,
      });
    }
    current.count += 1;
    return next();
  };
}

const DEFAULT_CHAT_GROUPS: ServerChatGroup[] = [
  {
    id: "geral",
    namePt: "Geral",
    nameEn: "General",
    descriptionPt: "Chat público geral da comunidade Tech For Makers.",
    descriptionEn: "Public general chat for the Tech For Makers community.",
    category: "Comunidade",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "robotica",
    namePt: "Robótica",
    nameEn: "Robotics",
    descriptionPt: "Braços robóticos, cinemática, servos, chassis e controlo.",
    descriptionEn: "Robotic arms, kinematics, servos, chassis, and control.",
    category: "Engenharia",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "programacao",
    namePt: "Programação",
    nameEn: "Programming",
    descriptionPt: "C/C++, Python, JavaScript, firmware embarcado e APIs.",
    descriptionEn: "C/C++, Python, JavaScript, embedded firmware, and APIs.",
    category: "Software",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "design-motion",
    namePt: "Design Gráfico & Motion Design",
    nameEn: "Graphic & Motion Design",
    descriptionPt: "Identidade visual, UI/UX, vídeo, animação e modelagem criativa.",
    descriptionEn: "Visual identity, UI/UX, video, animation, and creative modeling.",
    category: "Criativo",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "automacao",
    namePt: "Automação",
    nameEn: "Automation",
    descriptionPt: "Domótica, relés, sensores industriais, CLP e controlo.",
    descriptionEn: "Home automation, relays, industrial sensors, PLC, and control.",
    category: "Indústria",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "electronica",
    namePt: "Electrónica",
    nameEn: "Electronics",
    descriptionPt: "Circuitos, esquemáticos, design PCB, fontes e diagnóstico.",
    descriptionEn: "Circuits, schematics, PCB design, power supplies, and debugging.",
    category: "Hardware",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "redes",
    namePt: "Redes & Telecomunicações",
    nameEn: "Networking & Telecom",
    descriptionPt: "Wi-Fi, LoRa, Bluetooth, TCP/IP, routers e servidores.",
    descriptionEn: "Wi-Fi, LoRa, Bluetooth, TCP/IP, routers, and servers.",
    category: "Conectividade",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
  {
    id: "iot-ia",
    namePt: "IoT & Inteligência Artificial",
    nameEn: "IoT & Artificial Intelligence",
    descriptionPt: "ESP32, sensores conectados, visão computacional e IA aplicada.",
    descriptionEn: "ESP32, connected sensors, computer vision, and applied AI.",
    category: "Ciência & Tech",
    createdBy: SUPER_ADMIN_EMAIL,
    createdAt: "2026-01-01T00:00:00.000Z",
    isSystem: true,
  },
];

const DEFAULT_FEED_POSTS: ServerFeedPost[] = [
  {
    id: "feed-welcome-allva",
    authorEmail: SUPER_ADMIN_EMAIL,
    authorName: "AllvaTronics",
    authorPhoto: "/assets/aistudio/IMG_8017_c360fe63.jpeg",
    title: "Comunidade Tech For Makers Aberta",
    caption:
      "Bem-vindo ao novo espaço oficial de Feeds & Chat da AllvaTronics. Acompanhe lançamentos, partilhe projetos e participe nos grupos técnicos de Robótica, Electrónica, Programação, Automação, Redes e Design.",
    imageUrl: "/assets/aistudio/IMG_8017_c360fe63.jpeg",
    category: "Novidade",
    likes: [],
    comments: [],
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_STORE_DB: ServerStoreDb = {
  likes: {},
  recommendations: {},
  saved: {},
  notes: {},
  profiles: {},
  twoFactorSecrets: {},
  orders: [],
  partnerships: [],
  affiliates: [],
  admins: [
    {
      email: SUPER_ADMIN_EMAIL,
      role: "super_admin",
      addedBy: "system",
      addedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  users: {},
  bannedIds: [],
  bannedEmails: [],
  maintenance: {
    enabled: false,
    messagePt:
      "A plataforma AllvaTronics está temporariamente em manutenção para melhorias técnicas. Voltamos em breve.",
    messageEn:
      "The AllvaTronics platform is temporarily undergoing maintenance for technical upgrades. We will be back shortly.",
    updatedBy: SUPER_ADMIN_EMAIL,
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  productOverrides: {},
  customProducts: [],
  feeds: DEFAULT_FEED_POSTS,
  chatGroups: DEFAULT_CHAT_GROUPS,
  chatMessages: {},
  reports: [],
  paidCourses: [],
  courseEnrollments: [],
  trainerAppointments: [],
  freeCourseProgress: {},
  invoices: [],
  affiliateCategoryCommissions: { ...DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS },
  affiliateSales: [],
  bankSettings: structuredClone(DEFAULT_BANK_SETTINGS),
  provinceDeliverySettings: structuredClone(DEFAULT_PROVINCE_DELIVERY_SETTINGS),
  supportThreads: [],
  supportAiAutoReplyEnabled: true,
};

const OBSCENE_WORDS = [
  "porra", "caralho", "merda", "puta", "putas", "foda", "foder", "fodase", "foda-se",
  "cabrao", "cabrão", "filhodaputa", "fdp", "corno", "otario", "otário", "imbecil",
  "bosta", "cuzao", "cuzão", "buceta", "piroca", "xota", "arrombado", "desgracado",
  "desgraçado", "fuck", "fucking", "shit", "bitch", "asshole", "bastard", "dick",
  "pussy", "motherfucker", "whore", "slut", "nigger", "faggot",
];

function normalizeForFilter(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function sanitizeObsceneContent(raw: string): {
  sanitizedText: string;
  flagged: boolean;
  hitCount: number;
} {
  let hitCount = 0;
  let result = raw;
  const escaped = OBSCENE_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");

  result = result.replace(regex, (match) => {
    hitCount += 1;
    return "*".repeat(Math.max(3, match.length));
  });

  // Also check accent-stripped normalized tokens for words like "otário", "cuzão"
  if (hitCount === 0) {
    const tokens = raw.split(/(\s+)/);
    const out = tokens.map((tok) => {
      const clean = normalizeForFilter(tok).replace(/[^a-z0-9-]/g, "");
      if (clean && OBSCENE_WORDS.includes(clean)) {
        hitCount += 1;
        return "*".repeat(Math.max(3, tok.length));
      }
      return tok;
    });
    result = out.join("");
  }

  return {
    sanitizedText: result,
    flagged: hitCount > 0,
    hitCount,
  };
}

function resolveRoleForEmail(
  db: ServerStoreDb,
  email: string
): "super_admin" | "admin" | "formador" | "user" {
  const norm = (email || "").trim().toLowerCase();
  if (!norm) return "user";
  if (isSuperAdminEmail(norm)) return "super_admin";
  const match = db.admins.find((a) => a.email.trim().toLowerCase() === norm);
  return match ? match.role : "user";
}

function isBannedUser(db: ServerStoreDb, userId: string, email: string): boolean {
  const normEmail = (email || "").trim().toLowerCase();
  if (isSuperAdminEmail(normEmail)) return false;
  if (normEmail && db.bannedEmails.includes(normEmail)) return true;
  if (userId && db.bannedIds.includes(userId)) return true;
  return false;
}

function sanitizeSafeMediaUrl(raw: any): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length > 900000) return "";
  if (trimmed.startsWith("/assets/")) return trimmed;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {}
  return "";
}

async function resolveVerifiedCaller(req: express.Request): Promise<{
  verified: boolean;
  userId: string;
  email: string;
  displayName: string;
  photoDataUrl: string;
}> {
  const authHeader = String(req.headers.authorization || "");
  if (authHeader.startsWith("Bearer ")) {
    const idToken = authHeader.slice(7).trim();
    if (idToken && adminAuthInstance) {
      try {
        const decoded = await adminAuthInstance.verifyIdToken(idToken);
        const email = String(decoded.email || "").trim().toLowerCase();
        const userId = sanitizeUserId(decoded.uid || email);
        const displayName = String(decoded.name || (email ? email.split("@")[0] : "Maker")).slice(0, 80);
        const photoDataUrl = sanitizeSafeMediaUrl(decoded.picture || "");
        return { verified: true, userId, email, displayName, photoDataUrl };
      } catch (err) {
        console.warn("[AllvaTronics Auth] Invalid Bearer ID token:", (err as any)?.message || err);
      }
    }
  }
  const fallbackUserId = sanitizeUserId(req.body?.userId || req.query?.userId || "guest");
  return { verified: false, userId: fallbackUserId, email: "", displayName: "", photoDataUrl: "" };
}

let storeDbQueue: Promise<any> = Promise.resolve();

async function readStoreDb(): Promise<ServerStoreDb> {
  try {
    const raw = await fs.readFile(STORE_DB_PATH, "utf8");
    const parsed = JSON.parse(raw);
    const admins: ServerAdminRecord[] = Array.isArray(parsed?.admins) ? parsed.admins : [];
    for (const saEmail of SUPER_ADMIN_EMAILS) {
      if (!admins.some((a) => String(a?.email || "").toLowerCase() === saEmail)) {
        admins.unshift({
          email: saEmail,
          role: "super_admin",
          addedBy: "system",
          addedAt: "2026-01-01T00:00:00.000Z",
        });
      }
    }
    const chatGroups: ServerChatGroup[] =
      Array.isArray(parsed?.chatGroups) && parsed.chatGroups.length > 0
        ? parsed.chatGroups
        : structuredClone(DEFAULT_CHAT_GROUPS);

    return {
      likes: parsed?.likes && typeof parsed.likes === "object" ? parsed.likes : {},
      recommendations: parsed?.recommendations && typeof parsed.recommendations === "object" ? parsed.recommendations : {},
      saved: parsed?.saved && typeof parsed.saved === "object" ? parsed.saved : {},
      notes: parsed?.notes && typeof parsed.notes === "object" ? parsed.notes : {},
      profiles: parsed?.profiles && typeof parsed.profiles === "object" ? parsed.profiles : {},
      twoFactorSecrets:
        parsed?.twoFactorSecrets && typeof parsed.twoFactorSecrets === "object"
          ? parsed.twoFactorSecrets
          : {},
      orders: Array.isArray(parsed?.orders) ? parsed.orders : [],
      partnerships: Array.isArray(parsed?.partnerships) ? parsed.partnerships : [],
      affiliates: Array.isArray(parsed?.affiliates) ? parsed.affiliates : [],
      admins,
      users: parsed?.users && typeof parsed.users === "object" ? parsed.users : {},
      bannedIds: Array.isArray(parsed?.bannedIds) ? parsed.bannedIds : [],
      bannedEmails: Array.isArray(parsed?.bannedEmails) ? parsed.bannedEmails : [],
      maintenance:
        parsed?.maintenance && typeof parsed.maintenance === "object"
          ? {
              enabled: Boolean(parsed.maintenance.enabled),
              messagePt: String(parsed.maintenance.messagePt || DEFAULT_STORE_DB.maintenance.messagePt),
              messageEn: String(parsed.maintenance.messageEn || DEFAULT_STORE_DB.maintenance.messageEn),
              updatedBy: String(parsed.maintenance.updatedBy || SUPER_ADMIN_EMAIL),
              updatedAt: String(parsed.maintenance.updatedAt || ""),
            }
          : structuredClone(DEFAULT_STORE_DB.maintenance),
      productOverrides:
        parsed?.productOverrides && typeof parsed.productOverrides === "object"
          ? parsed.productOverrides
          : {},
      customProducts: Array.isArray(parsed?.customProducts) ? parsed.customProducts : [],
      feeds: Array.isArray(parsed?.feeds) ? parsed.feeds : structuredClone(DEFAULT_FEED_POSTS),
      chatGroups,
      chatMessages:
        parsed?.chatMessages && typeof parsed.chatMessages === "object" ? parsed.chatMessages : {},
      reports: Array.isArray(parsed?.reports) ? parsed.reports : [],
      paidCourses: Array.isArray(parsed?.paidCourses) ? parsed.paidCourses : [],
      courseEnrollments: Array.isArray(parsed?.courseEnrollments) ? parsed.courseEnrollments : [],
      trainerAppointments: Array.isArray(parsed?.trainerAppointments) ? parsed.trainerAppointments : [],
      freeCourseProgress:
        parsed?.freeCourseProgress && typeof parsed.freeCourseProgress === "object"
          ? parsed.freeCourseProgress
          : {},
      invoices: Array.isArray(parsed?.invoices) ? parsed.invoices : [],
      affiliateCategoryCommissions:
        parsed?.affiliateCategoryCommissions && typeof parsed.affiliateCategoryCommissions === "object"
          ? { ...DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS, ...parsed.affiliateCategoryCommissions }
          : { ...DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS },
      affiliateSales: Array.isArray(parsed?.affiliateSales) ? parsed.affiliateSales : [],
      bankSettings:
        parsed?.bankSettings && typeof parsed.bankSettings === "object"
          ? {
              express: {
                ...DEFAULT_BANK_SETTINGS.express,
                ...(parsed.bankSettings.express || {}),
              },
              iban_atlantico: {
                ...DEFAULT_BANK_SETTINGS.iban_atlantico,
                ...(parsed.bankSettings.iban_atlantico || {}),
              },
              iban_bai: {
                ...DEFAULT_BANK_SETTINGS.iban_bai,
                ...(parsed.bankSettings.iban_bai || {}),
              },
            }
          : structuredClone(DEFAULT_BANK_SETTINGS),
      provinceDeliverySettings:
        Array.isArray(parsed?.provinceDeliverySettings) &&
        parsed.provinceDeliverySettings.length > 0
          ? parsed.provinceDeliverySettings
          : structuredClone(DEFAULT_PROVINCE_DELIVERY_SETTINGS),
      supportThreads: Array.isArray(parsed?.supportThreads) ? parsed.supportThreads : [],
      supportAiAutoReplyEnabled:
        typeof parsed?.supportAiAutoReplyEnabled === "boolean"
          ? parsed.supportAiAutoReplyEnabled
          : true,
    };
  } catch {
    return structuredClone(DEFAULT_STORE_DB);
  }
}

async function writeStoreDbAtomic(db: ServerStoreDb): Promise<void> {
  await fs.mkdir(STORE_DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_DB_PATH}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmpPath, STORE_DB_PATH);
}

function mutateStoreDb<T>(mutator: (db: ServerStoreDb) => Promise<T> | T): Promise<T> {
  const run = storeDbQueue.then(async () => {
    const db = await readStoreDb();
    const result = await mutator(db);
    await writeStoreDbAtomic(db);
    return result;
  });
  storeDbQueue = run.catch(() => {});
  return run;
}

function sanitizeUserId(raw: any): string {
  const val = String(raw || "").trim().replace(/[^a-zA-Z0-9_.:@-]/g, "").slice(0, 128);
  return val || "guest";
}

function sanitizePhotoUrl(raw: any): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length > 650000) return undefined;
  if (/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:") return u.toString();
  } catch {}
  return undefined;
}

async function fetchWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastErr: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const errMsg = err.message || "";
      const isRetryable =
        err.status === 503 ||
        err.status === 429 ||
        errMsg.includes("503") ||
        errMsg.includes("429") ||
        errMsg.includes("RESOURCE_EXHAUSTED") ||
        errMsg.includes("UNAVAILABLE") ||
        errMsg.includes("high demand") ||
        errMsg.includes("overloaded") ||
        err.code === "ECONNRESET" ||
        err.code === "ETIMEDOUT";

      if (i === maxRetries - 1 || !isRetryable) {
        throw err;
      }
      const delay = 1200 * Math.pow(1.5, i);
      console.warn(`[Allva AI] Retry attempt ${i + 1}/${maxRetries} after ${delay}ms due to: ${errMsg}`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

function getAnthropicConfig(): { apiKey: string | null; model: string } {
  const rawKey = process.env.ANTHROPIC_API_KEY?.trim() || "";
  const isPlaceholder =
    !rawKey ||
    rawKey === "YOUR_ANTHROPIC_API_KEY" ||
    rawKey === "MY_ANTHROPIC_API_KEY";
  const model = process.env.CLAUDE_MODEL?.trim() || "claude-haiku-5-5";
  return {
    apiKey: isPlaceholder ? null : rawKey,
    model,
  };
}

function validateAnthropicConfig(): boolean {
  const { apiKey, model } = getAnthropicConfig();
  if (!apiKey) {
    console.warn(
      "[AllvaTronics Env] ANTHROPIC_API_KEY não está configurada. Defina a chave nos segredos do ambiente ou no ficheiro .env local antes de aceitar pedidos para a Claude API."
    );
    return false;
  }
  console.log(`[AllvaTronics Env] Claude API configurada (modelo: ${model}).`);
  return true;
}

function requireAnthropicKey(
  _req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const { apiKey } = getAnthropicConfig();
  if (!apiKey) {
    return res.status(503).json({
      error: "ANTHROPIC_API_KEY não está configurada no servidor.",
    });
  }
  return next();
}

function getAvailableGeminiKeys(): string[] {
  const seen = new Set<string>();
  const priorityNames = [
    "GEMINI_API_KEY",
    "GEMINI_API_KEY_2",
    "GEMINI_API_KEY_3",
    "GEMINI_API_KEY_BACKUP",
    "GOOGLE_API_KEY",
    "ALLVA_GEMINI_API_KEY",
  ];
  const dynamicNames = Object.keys(process.env).filter(
    (k) => /^(?:GEMINI|GOOGLE_GEMINI).*KEY/i.test(k) && !priorityNames.includes(k)
  );

  for (const name of [...priorityNames, ...dynamicNames]) {
    const val = process.env[name]?.trim();
    if (val && !val.includes("MY_GEMINI_API_KEY") && !seen.has(val)) {
      seen.add(val);
    }
  }
  return Array.from(seen);
}

function createGeminiClientForKey(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isKeyOrQuotaFailure(err: any): boolean {
  const status = err?.status;
  const errMsg = String(err?.message || "");
  return (
    status === 403 ||
    status === 429 ||
    errMsg.includes("free tier") ||
    errMsg.includes("billing") ||
    errMsg.includes("project-unavailable") ||
    errMsg.includes("API_KEY_INVALID") ||
    errMsg.includes("API key not valid") ||
    errMsg.includes("RESOURCE_EXHAUSTED")
  );
}

// Helper to run Interactions API calls across all configured keys and model cascade
async function generateWithFallback(
  _aiOrUnused: GoogleGenAI | null,
  params: {
    input: any;
    system_instruction?: string;
    response_format?: any;
    generation_config?: Record<string, any>;
    preferredModels?: string[];
  }
): Promise<any> {
  const apiKeys = getAvailableGeminiKeys();
  if (apiKeys.length === 0) {
    console.warn("[Allva AI] GEMINI_API_KEY is not configured on the server.");
    throw Object.assign(
      new Error("O assistente de IA está em manutenção temporária no momento. Por favor, tente novamente em alguns instantes."),
      { status: 503 }
    );
  }

  const models = params.preferredModels?.length ? params.preferredModels : ["gemini-3.5-flash-lite", "gemini-helium"];
  let lastErr: any;

  for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
    const client = createGeminiClientForKey(apiKeys[keyIdx]);
    for (const model of models) {
      try {
        const interaction = await fetchWithRetry(() =>
          client.interactions.create({
            model,
            input: params.input,
            ...(params.system_instruction ? { system_instruction: params.system_instruction } : {}),
            ...(params.response_format ? { response_format: params.response_format } : {}),
            ...(params.generation_config ? { generation_config: params.generation_config } : {}),
            store: false,
          } as any)
        );
        return interaction;
      } catch (err: any) {
        lastErr = err;
        const status = err?.status;
        const errMsg = String(err?.message || "");
        if (isKeyOrQuotaFailure(err)) {
          // Move immediately to the next API key if available
          break;
        }

        const isFallbackWorthy =
          status === 503 ||
          status === 500 ||
          status === 502 ||
          status === 504 ||
          errMsg.includes("503") ||
          errMsg.includes("500") ||
          errMsg.includes("INTERNAL") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("high demand");

        if (isFallbackWorthy && model !== models[models.length - 1]) {
          console.warn(`[Allva AI] Model ${model} failed (${status || errMsg}), falling back to ${models[models.length - 1]}...`);
          continue;
        }
        throw err;
      }
    }
  }
  throw lastErr;
}

async function createStreamWithFallback(
  _aiOrUnused: GoogleGenAI | null,
  params: {
    input: any;
    system_instruction?: string;
    generation_config?: Record<string, any>;
    preferredModels?: string[];
  }
): Promise<AsyncIterable<any>> {
  const apiKeys = getAvailableGeminiKeys();
  if (apiKeys.length === 0) {
    console.warn("[Allva AI] GEMINI_API_KEY is not configured on the server.");
    throw Object.assign(
      new Error("O assistente de IA está em manutenção temporária no momento. Por favor, tente novamente em alguns instantes."),
      { status: 503 }
    );
  }

  const models = params.preferredModels?.length ? params.preferredModels : ["gemini-3.5-flash-lite", "gemini-helium"];
  let lastErr: any;

  for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
    const client = createGeminiClientForKey(apiKeys[keyIdx]);
    for (const model of models) {
      try {
        const stream = await fetchWithRetry(() =>
          client.interactions.create({
            model,
            input: params.input,
            ...(params.system_instruction ? { system_instruction: params.system_instruction } : {}),
            ...(params.generation_config ? { generation_config: params.generation_config } : {}),
            stream: true,
            store: false,
          } as any)
        );
        return stream as unknown as AsyncIterable<any>;
      } catch (err: any) {
        lastErr = err;
        const status = err?.status;
        const errMsg = String(err?.message || "");
        if (isKeyOrQuotaFailure(err)) {
          break;
        }

        const isFallbackWorthy =
          status === 503 ||
          status === 500 ||
          status === 502 ||
          status === 504 ||
          errMsg.includes("503") ||
          errMsg.includes("500") ||
          errMsg.includes("INTERNAL") ||
          errMsg.includes("UNAVAILABLE") ||
          errMsg.includes("high demand");

        if (isFallbackWorthy && model !== models[models.length - 1]) {
          console.warn(`[Allva AI Stream] Model ${model} failed (${status || errMsg}), falling back to ${models[models.length - 1]}...`);
          continue;
        }
        throw err;
      }
    }
  }
  throw lastErr;
}

// Fast Google Search grounding lookup to capture real-world proportions, straight vs curved anatomy, and authentic visual details before 3D CAD generation
async function quickObjectResearch(userQuery: string): Promise<string> {
  const cleanedQuery = (userQuery || "").trim();
  if (!cleanedQuery || cleanedQuery.length < 3) return "";
  const apiKeys = getAvailableGeminiKeys();
  if (apiKeys.length === 0) return "";

  const runSearch = async (): Promise<string> => {
    for (let i = 0; i < apiKeys.length; i++) {
      const client = createGeminiClientForKey(apiKeys[i]);
      try {
        const interaction = await client.interactions.create({
          model: "gemini-helium",
          input: `Perform a fast visual & dimensional reference lookup for 3D CAD modeling of: "${cleanedQuery}".
Summarize concisely in bullet points (max 150 words):
1. Real-world overall proportion ratio (Length : Width : Height) and exact ground stance (wheels/feet at Y=0).
2. Exact STRAIGHT / PLANAR / ANGULAR structural parts (flat floorpan, side sills, doors/pillars, angular windshield slope, cylindrical wheels/axles, flat rear wing).
3. Exact SUBTLY CURVED sections (gentle hood/roof camber, contoured bumper lip, tight wheel arches hugging tires).
4. COMPLETE FRONT & REAR DETAILS: exact front face (grille, intake, recessed/integrated headlights, lower splitter) AND exact rear face (full-width or dual taillights, rear bumper, diffuser fins, exhaust tips, rear wing pylons).
5. Authentic colors, PBR trim materials, and physical contact joints so zero parts float.`,
          tools: [{ type: "google_search" }],
          generation_config: {
            thinking_level: "minimal",
            max_output_tokens: 650,
          },
          store: false,
        } as any);
        return extractInteractionText(interaction);
      } catch (err: any) {
        if (isKeyOrQuotaFailure(err)) continue;
        return "";
      }
    }
    return "";
  };

  try {
    const result = await Promise.race([
      runSearch(),
      new Promise<string>((resolve) => setTimeout(() => resolve(""), 6500)),
    ]);
    return (result || "").trim().slice(0, 1400);
  } catch {
    return "";
  }
}

const SUPPORTED_VISION_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

function extractBase64Image(rawInput: string): { mimeType: string; base64Data: string } {
  if (typeof rawInput !== "string" || !rawInput.trim()) {
    throw Object.assign(new Error("Nenhuma imagem foi fornecida para conversão."), { status: 400 });
  }

  let mimeType = "image/jpeg";
  let base64Data = rawInput.trim();

  if (base64Data.startsWith("data:")) {
    const commaIdx = base64Data.indexOf(",");
    if (commaIdx === -1) {
      throw Object.assign(new Error("Formato de imagem Data URI inválido."), { status: 400 });
    }
    const meta = base64Data.slice(0, commaIdx);
    const body = base64Data.slice(commaIdx + 1);
    const mimeMatch = meta.match(/^data:([^;,]+)/i);
    if (mimeMatch) {
      mimeType = mimeMatch[1].toLowerCase();
      if (mimeType === "image/jpg") mimeType = "image/jpeg";
    }
    if (mimeType === "image/svg+xml" || (!meta.includes(";base64") && body.trim().startsWith("<"))) {
      throw Object.assign(
        new Error("Formato SVG não é aceito diretamente pela visão computacional. Envie uma imagem JPG ou PNG."),
        { status: 400 }
      );
    }
    base64Data = body;
  }

  base64Data = base64Data.replace(/\s+/g, "");
  if (!base64Data || !/^[A-Za-z0-9+/=_-]+$/.test(base64Data)) {
    throw Object.assign(new Error("Dados da imagem em base64 inválidos ou corrompidos."), { status: 400 });
  }
  if (!SUPPORTED_VISION_MIME_TYPES.has(mimeType)) {
    throw Object.assign(
      new Error(`Formato de imagem (${mimeType}) não suportado. Use JPG, PNG ou WEBP.`),
      { status: 400 }
    );
  }

  return { mimeType, base64Data };
}

function extractInteractionText(interaction: any): string {
  if (typeof interaction?.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  if (Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        const text = step.content
          .filter((b: any) => b?.type === "text" && typeof b.text === "string")
          .map((b: any) => b.text)
          .join("");
        if (text.trim()) return text.trim();
      }
    }
  }
  return "";
}

function parseJsonResponseText(rawText: string): any {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) {
    throw new Error("A Allva AI retornou uma resposta vazia. Tente enviar outra foto mais nítida.");
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const objStart = cleaned.indexOf("{");
    const objEnd = cleaned.lastIndexOf("}");
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(cleaned.slice(objStart, objEnd + 1));
    }
    throw new Error("Não foi possível interpretar os dados do circuito retornados pela Allva AI. Tente novamente.");
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKeys = getAvailableGeminiKeys();
  if (apiKeys.length === 0) {
    console.warn("[Allva AI] GEMINI_API_KEY is not configured on the server.");
    throw Object.assign(
      new Error("O assistente de IA está em manutenção temporária no momento. Por favor, tente novamente em alguns instantes."),
      { status: 503 }
    );
  }
  return createGeminiClientForKey(apiKeys[0]);
}

function formatGeminiErrorMessage(err: any, fallbackMessage: string): { status: number; errorMsg: string } {
  const rawStatus = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
  const rawMessage = String(err?.message || "");
  let status = rawStatus;
  let errorMsg = rawMessage || fallbackMessage;

  if (
    rawStatus === 429 ||
    rawStatus === 403 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED") ||
    rawMessage.includes("permission_denied") ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("free tier") ||
    rawMessage.includes("billing") ||
    rawMessage.includes("project-unavailable") ||
    (rawStatus === 400 && rawMessage.includes("API_KEY_INVALID"))
  ) {
    console.info(`[Allva AI] Cota/camada da chave Gemini indisponível (upstream ${rawStatus}); retornando aviso de cota esgotada.`);
    status = 429;
    errorMsg = "A cota de IA esgotou para todos os usuários. Tente novamente mais tarde.";
  } else if (rawStatus === 503 || rawMessage.includes("503") || rawMessage.includes("high demand")) {
    status = 503;
    errorMsg = "O assistente de IA está temporariamente indisponível. Tente novamente em alguns instantes.";
  }

  return { status, errorMsg };
}

function handleGeminiRouteError(res: express.Response, tag: string, err: any, fallbackMessage: string) {
  const { status, errorMsg } = formatGeminiErrorMessage(err, fallbackMessage);
  if (status >= 500) {
    console.warn(`[${tag}] HTTP ${status}: ${errorMsg}`);
  }
  return res.status(status).json({ error: errorMsg });
}

async function startServer() {
  const app = express();
  const server = createHttpServer(app);
  const PORT = 3000;

  await initFirebaseAdminIfReady();

  // Real-time WebSocket server for Community Chat, Presence, Alerts & Maintenance
  const wss = new WebSocketServer({ server, path: "/ws/community" });
  interface LiveClientMeta {
    ws: WebSocket;
    userId: string;
    email: string;
    displayName: string;
    photoDataUrl: string;
    role: "super_admin" | "admin" | "formador" | "user";
    activeGroupId: string;
    activeCallRoom?: string;
    lastSeenAt: string;
    isAlive: boolean;
  }
  const liveClients = new Map<WebSocket, LiveClientMeta>();

  const getPresenceSnapshot = () => {
    const byUser = new Map<string, Omit<LiveClientMeta, "ws" | "isAlive">>();
    for (const meta of liveClients.values()) {
      byUser.set(meta.userId, {
        userId: meta.userId,
        email: meta.email,
        displayName: meta.displayName,
        photoDataUrl: meta.photoDataUrl,
        role: meta.role,
        activeGroupId: meta.activeGroupId,
        lastSeenAt: meta.lastSeenAt,
      });
    }
    return Array.from(byUser.values()).map((u) => ({ ...u, online: true }));
  };

  const broadcastWs = (
    payload: any,
    opts?: { adminsOnly?: boolean; groupId?: string; userId?: string; adminsAndUserId?: string }
  ) => {
    const raw = JSON.stringify(payload);
    for (const [sock, meta] of liveClients.entries()) {
      if (sock.readyState !== WebSocket.OPEN) continue;
      if (opts?.adminsAndUserId) {
        const isAdm = meta.role === "admin" || meta.role === "super_admin";
        if (!isAdm && meta.userId !== opts.adminsAndUserId) continue;
      } else {
        if (opts?.adminsOnly && meta.role !== "admin" && meta.role !== "super_admin") continue;
        if (opts?.userId && meta.userId !== opts.userId) continue;
      }
      if (opts?.groupId && meta.activeGroupId !== opts.groupId) continue;
      try {
        sock.send(raw);
      } catch {}
    }
  };

  const broadcastPresence = () => {
    broadcastWs({ type: "presence:update", members: getPresenceSnapshot() });
  };

  const getRoomPeers = (roomId: string) => {
    const peers: Array<{ userId: string; displayName: string; role: string }> = [];
    const seen = new Set<string>();
    for (const meta of liveClients.values()) {
      if (meta.activeCallRoom === roomId && !seen.has(meta.userId)) {
        seen.add(meta.userId);
        peers.push({ userId: meta.userId, displayName: meta.displayName, role: meta.role });
      }
    }
    return peers;
  };

  const sendToRoom = (roomId: string, payload: any, excludeSocket?: WebSocket) => {
    const raw = JSON.stringify(payload);
    for (const [sock, meta] of liveClients.entries()) {
      if (sock === excludeSocket) continue;
      if (sock.readyState !== WebSocket.OPEN) continue;
      if (meta.activeCallRoom !== roomId) continue;
      try {
        sock.send(raw);
      } catch {}
    }
  };

  const canAccessCourseRoom = (db: ServerStoreDb, courseId: string, meta: LiveClientMeta): boolean => {
    if (meta.role === "super_admin") return true;
    const course = db.paidCourses.find((c) => c.id === courseId);
    if (!course) return false;
    if (meta.email && String(course.trainerEmail || "").toLowerCase() === meta.email.toLowerCase()) {
      return true;
    }
    return db.courseEnrollments.some(
      (e) =>
        e.courseId === courseId &&
        e.status === "approved" &&
        (e.userId === meta.userId ||
          (meta.email && String(e.userEmail || "").toLowerCase() === meta.email.toLowerCase()))
    );
  };

  // Periodic WebSocket heartbeat so disconnected mobile/browser sessions drop immediately
  const presenceHeartbeat = setInterval(() => {
    let pruned = false;
    for (const [sock, meta] of liveClients.entries()) {
      if (sock.readyState !== WebSocket.OPEN || !meta.isAlive) {
        if (meta.activeCallRoom) {
          sendToRoom(meta.activeCallRoom, {
            type: "rtc:peer_left",
            userId: meta.userId,
            roomId: meta.activeCallRoom,
          });
        }
        liveClients.delete(sock);
        pruned = true;
        try {
          sock.terminate();
        } catch {}
        continue;
      }
      meta.isAlive = false;
      try {
        sock.ping();
      } catch {}
    }
    if (pruned) {
      broadcastPresence();
    }
  }, 20000);
  wss.on("close", () => clearInterval(presenceHeartbeat));

  wss.on("connection", (ws) => {
    ws.on("pong", () => {
      const meta = liveClients.get(ws);
      if (meta) {
        meta.isAlive = true;
        meta.lastSeenAt = new Date().toISOString();
      }
    });

    ws.on("message", async (raw) => {
      try {
        const msg = JSON.parse(String(raw || "{}"));
        if (msg.type === "auth") {
          let userId = sanitizeUserId(msg.userId || "guest");
          let email = String(msg.email || "").trim().toLowerCase();
          let displayName = String(msg.displayName || "").trim().slice(0, 60) || "Maker";
          let photoDataUrl = sanitizeSafeMediaUrl(msg.photoDataUrl || "");

          if (typeof msg.token === "string" && msg.token && adminAuthInstance) {
            try {
              const decoded = await adminAuthInstance.verifyIdToken(msg.token);
              email = String(decoded.email || "").trim().toLowerCase();
              userId = sanitizeUserId(decoded.uid || email);
              displayName = String(decoded.name || displayName).slice(0, 60);
              photoDataUrl = sanitizeSafeMediaUrl(decoded.picture || photoDataUrl);
            } catch {}
          }

          const db = await readStoreDb();
          const role = resolveRoleForEmail(db, email);
          const groupId = String(msg.groupId || "geral").slice(0, 64);
          const savedProfile = db.profiles[userId];
          const finalName = savedProfile?.displayName || displayName;
          const finalPhoto = savedProfile?.photoDataUrl || photoDataUrl;
          const nowIso = new Date().toISOString();
          liveClients.set(ws, {
            ws,
            userId,
            email,
            displayName: finalName,
            photoDataUrl: finalPhoto,
            role,
            activeGroupId: groupId,
            lastSeenAt: nowIso,
            isAlive: true,
          });
          ws.send(JSON.stringify({ type: "auth:ok", role, maintenance: db.maintenance }));
          broadcastPresence();
        } else if (msg.type === "ping") {
          const meta = liveClients.get(ws);
          if (meta) {
            meta.isAlive = true;
            meta.lastSeenAt = new Date().toISOString();
          }
          try {
            ws.send(JSON.stringify({ type: "pong" }));
          } catch {}
        } else if (msg.type === "join_group") {
          const meta = liveClients.get(ws);
          if (meta) {
            meta.isAlive = true;
            meta.activeGroupId = String(msg.groupId || "geral").slice(0, 64);
            meta.lastSeenAt = new Date().toISOString();
            broadcastPresence();
          }
        } else if (msg.type === "rtc:join") {
          const meta = liveClients.get(ws);
          const courseId = String(msg.courseId || "").trim().slice(0, 80);
          if (!meta || !courseId) return;
          const db = await readStoreDb();
          if (!canAccessCourseRoom(db, courseId, meta)) {
            ws.send(
              JSON.stringify({
                type: "rtc:error",
                message: "Acesso à sala exclusivo para alunos aprovados, formador e Super Admin.",
              })
            );
            return;
          }
          if (meta.activeCallRoom && meta.activeCallRoom !== courseId) {
            const prevRoom = meta.activeCallRoom;
            meta.activeCallRoom = undefined;
            sendToRoom(prevRoom, { type: "rtc:peer_left", userId: meta.userId, roomId: prevRoom });
          }
          meta.activeCallRoom = courseId;
          const peers = getRoomPeers(courseId);
          ws.send(JSON.stringify({ type: "rtc:peers", roomId: courseId, peers }));
          sendToRoom(
            courseId,
            {
              type: "rtc:peer_joined",
              roomId: courseId,
              peer: { userId: meta.userId, displayName: meta.displayName, role: meta.role },
              mode: String(msg.mode || "video"),
            },
            ws
          );
        } else if (msg.type === "rtc:leave") {
          const meta = liveClients.get(ws);
          if (meta?.activeCallRoom) {
            const prevRoom = meta.activeCallRoom;
            meta.activeCallRoom = undefined;
            sendToRoom(prevRoom, { type: "rtc:peer_left", userId: meta.userId, roomId: prevRoom });
          }
        } else if (
          msg.type === "rtc:offer" ||
          msg.type === "rtc:answer" ||
          msg.type === "rtc:ice"
        ) {
          const meta = liveClients.get(ws);
          const roomId = meta?.activeCallRoom;
          const targetUserId = String(msg.targetUserId || "");
          if (!meta || !roomId || !targetUserId) return;
          const payload = JSON.stringify({
            type: msg.type,
            roomId,
            fromUserId: meta.userId,
            fromName: meta.displayName,
            sdp: msg.sdp,
            candidate: msg.candidate,
          });
          for (const [sock, target] of liveClients.entries()) {
            if (
              sock.readyState === WebSocket.OPEN &&
              target.activeCallRoom === roomId &&
              target.userId === targetUserId
            ) {
              try {
                sock.send(payload);
              } catch {}
            }
          }
        }
      } catch {}
    });

    ws.on("close", () => {
      const meta = liveClients.get(ws);
      if (meta?.activeCallRoom) {
        sendToRoom(meta.activeCallRoom, {
          type: "rtc:peer_left",
          userId: meta.userId,
          roomId: meta.activeCallRoom,
        });
      }
      if (liveClients.delete(ws)) {
        broadcastPresence();
      }
    });
  });

  // Validate Claude API environment variables at startup (never prints secret values)
  validateAnthropicConfig();

  // Baseline security headers + scoped allowed-origin CORS for official Vercel production domain
  const ALLOWED_ORIGINS = new Set([
    "https://allvatronics-tech-for-makers.vercel.app",
    "https://allvatronics-tech-for-Makers.vercel.app",
  ]);
  app.use((req, res, next) => {
    const origin = String(req.headers.origin || "").trim();
    if (origin && (ALLOWED_ORIGINS.has(origin) || origin.endsWith(".run.app"))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Video-Mime");
      if (req.method === "OPTIONS") {
        return res.sendStatus(204);
      }
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    if (req.secure || req.headers["x-forwarded-proto"] === "https") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com https://www.google.com https://www.recaptcha.net",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        "connect-src 'self' ws: wss: https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://*.google.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://*.run.app https://allvatronics-tech-for-makers.vercel.app https://allvatronics-tech-for-Makers.vercel.app",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.google.com https://www.recaptcha.net",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
      ].join("; ")
    );
    next();
  });
  app.disable("x-powered-by");

  // Scoped higher body limits ONLY for routes that legitimately receive high-res circuit photos
  const largeJsonParser = express.json({ limit: "25mb" });
  app.use("/api/photo-to-circuit", largeJsonParser);
  app.use("/api/ai-chat", largeJsonParser);

  // Tight default JSON/form limits for all other routes
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ limit: "2mb", extended: true }));

  // Lightweight per-IP rate limiting on AI, uploads, chat, profile & 2FA routes
  app.use("/api/generate-parts", createRateLimiter("gen-parts", 20, 60_000));
  app.use("/api/ai-chat", createRateLimiter("ai-chat", 35, 60_000));
  app.use("/api/photo-to-circuit", createRateLimiter("photo-circuit", 15, 60_000));
  app.use("/api/media/upload-image", createRateLimiter("img-upload", 20, 60_000));
  app.use("/api/community/messages", createRateLimiter("chat-msg", 40, 60_000));
  app.use("/api/store/profile", createRateLimiter("profile-save", 20, 60_000));
  app.use("/api/security/2fa", createRateLimiter("twofa", 15, 60_000));

  // Compressed image upload for Community Chat (magic-bytes validated, stored inside STORE_UPLOADS_DIR)
  app.post(
    "/api/media/upload-image",
    express.raw({
      type: ["image/jpeg", "image/png", "image/webp", "image/gif", "application/octet-stream"],
      limit: "4mb",
    }),
    async (req, res) => {
      try {
        const caller = await resolveVerifiedCaller(req);
        const db = await readStoreDb();
        const role = resolveRoleForEmail(db, caller.verified ? caller.email : "");
        if (db.maintenance.enabled && role === "user") {
          return res.status(503).json({ error: "Plataforma em manutenção." });
        }
        if (isBannedUser(db, caller.userId, caller.email)) {
          return res.status(403).json({ error: "A sua conta foi suspensa pela moderação." });
        }

        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (bodyBuf.length === 0) {
          return res.status(400).json({ error: "Ficheiro de imagem vazio." });
        }
        if (bodyBuf.length > 4 * 1024 * 1024) {
          return res.status(413).json({ error: "A imagem excede o limite de 4 MB." });
        }
        const detected = detectImageFormat(bodyBuf);
        if (!detected) {
          return res.status(400).json({
            error: "Formato de imagem não suportado. Use apenas JPG, PNG, WEBP ou GIF.",
          });
        }
        const fileName = `img-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${detected.ext}`;
        const destPath = path.resolve(STORE_UPLOADS_DIR, fileName);
        if (!destPath.startsWith(STORE_UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: "Caminho de ficheiro inválido." });
        }
        await fs.mkdir(STORE_UPLOADS_DIR, { recursive: true });
        await fs.writeFile(destPath, bodyBuf);
        res.json({
          imageUrl: `/api/uploads/${fileName}`,
          mimeType: detected.mime,
          sizeBytes: bodyBuf.length,
        });
      } catch (err) {
        console.error("[media/upload-image error]:", err);
        res.status(500).json({ error: "Falha ao guardar imagem no servidor." });
      }
    }
  );

  // Local video upload (Admin, Super Admin, Formador) stored cleanly on disk
  app.post(
    "/api/media/upload-video",
    express.raw({
      type: ["video/mp4", "video/webm", "video/quicktime", "application/octet-stream"],
      limit: "45mb",
    }),
    async (req, res) => {
      try {
        const caller = await resolveVerifiedCaller(req);
        if (!caller.verified || !caller.email) {
          return res.status(401).json({ error: "Sessão verificada necessária para carregar vídeos." });
        }
        const db = await readStoreDb();
        const role = resolveRoleForEmail(db, caller.email);
        if (role !== "super_admin" && role !== "admin" && role !== "formador") {
          return res.status(403).json({
            error: "Apenas Formadores autorizados e Administradores podem carregar vídeos.",
          });
        }
        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (bodyBuf.length === 0) {
          return res.status(400).json({ error: "Ficheiro de vídeo vazio." });
        }
        if (bodyBuf.length > 45 * 1024 * 1024) {
          return res.status(413).json({ error: "O vídeo excede o limite de 45 MB." });
        }
        const rawMime = String(req.headers["x-video-mime"] || req.headers["content-type"] || "video/mp4")
          .split(";")[0]
          .trim()
          .toLowerCase();
        const ext =
          rawMime === "video/webm"
            ? ".webm"
            : rawMime === "video/quicktime"
              ? ".mov"
              : ".mp4";
        const fileName = `vid-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
        const destPath = path.resolve(STORE_UPLOADS_DIR, fileName);
        if (!destPath.startsWith(STORE_UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: "Caminho de ficheiro inválido." });
        }
        await fs.mkdir(STORE_UPLOADS_DIR, { recursive: true });
        await fs.writeFile(destPath, bodyBuf);
        res.json({
          videoUrl: `/api/uploads/${fileName}`,
          sizeBytes: bodyBuf.length,
        });
      } catch (err) {
        console.error("[media/upload-video error]:", err);
        res.status(500).json({ error: "Falha ao guardar vídeo no servidor." });
      }
    }
  );

  app.get("/api/uploads/:filename", async (req, res) => {
    try {
      const filename = String(req.params.filename || "").trim();
      if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
        return res.status(400).json({ error: "Nome de ficheiro inválido." });
      }
      const filePath = path.resolve(STORE_UPLOADS_DIR, filename);
      if (!filePath.startsWith(STORE_UPLOADS_DIR + path.sep)) {
        return res.status(403).json({ error: "Acesso negado." });
      }
      let stat;
      try {
        stat = fsSync.statSync(filePath);
      } catch {
        return res.status(404).json({ error: "Vídeo não encontrado." });
      }
      const ext = path.extname(filename).toLowerCase();
      const contentType =
        ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : ext === ".png"
            ? "image/png"
            : ext === ".webp"
              ? "image/webp"
              : ext === ".gif"
                ? "image/gif"
                : ext === ".webm"
                  ? "video/webm"
                  : ext === ".mov"
                    ? "video/quicktime"
                    : "video/mp4";
      const fileSize = stat.size;
      const range = req.headers.range;
      if (range && contentType.startsWith("video/")) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = Math.max(0, parseInt(parts[0], 10) || 0);
        const end = parts[1] ? Math.min(fileSize - 1, parseInt(parts[1], 10) || fileSize - 1) : fileSize - 1;
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": contentType,
          "X-Content-Type-Options": "nosniff",
        });
        fsSync.createReadStream(filePath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          "Content-Length": fileSize,
          "Accept-Ranges": contentType.startsWith("video/") ? "bytes" : "none",
          "Content-Type": contentType,
          "Cache-Control": contentType.startsWith("image/") ? "public, max-age=86400" : "no-cache",
          "X-Content-Type-Options": "nosniff",
        });
        fsSync.createReadStream(filePath).pipe(res);
      }
    } catch (err) {
      console.error("[uploads GET error]:", err);
      res.status(500).json({ error: "Falha ao reproduzir vídeo." });
    }
  });

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    const apiKeys = getAvailableGeminiKeys();
    const anthropic = getAnthropicConfig();
    res.json({
      status: "ok",
      hasGeminiKey: apiKeys.length > 0,
      keyCount: apiKeys.length,
      hasAnthropicKey: Boolean(anthropic.apiKey),
      claudeModel: anthropic.model,
      defaultModel: "gemini-3.5-flash-lite",
      time: new Date().toISOString(),
    });
  });

  // Guarded Claude API status endpoint verifying ANTHROPIC_API_KEY before accepting requests
  app.get("/api/claude/health", requireAnthropicKey, (_req, res) => {
    const { model } = getAnthropicConfig();
    res.json({ status: "ok", configured: true, model });
  });

  // API Route: Generate 3D parts from prompt
  app.post("/api/generate-parts", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const prompt = req.body.prompt;
      if (!prompt) return res.status(400).json({ error: "No prompt provided" });

      const researchSummary = await quickObjectResearch(prompt);

      const interaction = await generateWithFallback(ai, {
        preferredModels: ["gemini-helium", "gemini-3.5-flash-lite"],
        input: `You are an elite Industrial CAD & Product Architect at Allva AI.
Design an ULTRA-REALISTIC, PHOTOREALISTIC-PROPORTION, INDUSTRIAL-GRADE 3D hardware assembly for: "${prompt}".
${researchSummary ? `\nREAL-WORLD REFERENCE RESEARCH (FOLLOW CLOSELY):\n${researchSummary}\n` : ""}
MANDATORY MIXED-GEOMETRY CAD RULES (STRAIGHT + CURVED + THIN + THICK):
1. EXPLICITLY COMBINE ALL FOUR GEOMETRY FAMILIES in every assembly so it looks machined and engineered — never blocky and never blobby:
   - STRAIGHT structural members: "rounded_box" / "subd_box" (crisp chamfered plates, chassis decks, battery bays, mounts) and "wedge" (angled windshields, fairings, aero splitters, gussets).
   - CURVED organic/ergonomic surfaces: "curved_panel" (archHeight 0.14-0.45, wrapDepth 0.12-0.28), "curved_glass" (tinted canopies/visors/headlights, opacity 0.28-0.42), "fender_arch", "curved_bumper", "curved_hook", "tube_curve" (cables, exhausts, roll cages, arms with 4-7 smooth points), and "lathe" (machined rims, bells, lenses, housings).
   - THIN precision details (scale 0.04-0.18 on one axis): decorative trims, heat-sink fins, PCB boards (#065f46), cooling louvers, spoilers, antennas, bezels, gasket rings, and protective skid plates.
   - THICK load-bearing volumes (scale 0.35-1.20+): core chassis blocks, motor stators, gearboxes, battery packs, tire treads, wheel hubs, and actuator knuckles.
   - STRICT ANTI-BLOB RULE: NEVER stack large "sphere" or giant "torus" rings to fake a vehicle, robot, or device body.
2. Build 26 to 44 richly layered physical parts (or composite "custom" sub-assemblies with detailed 'subShapes') matching the real object's exact L:W:H proportions, recognizable silhouette, contrasting PBR materials (matte rubber, brushed metalness 0.85, glossy clearcoat 0.8, glass, PCB green, emissive LEDs), optical bezels, fasteners, grilles, and internal electronics.
3. ZERO FLOATING PARTS: Every thin trim, link, bolt, cap, joint, wheel, and actuator must physically seat into its parent body with 0.08-0.22 overlap, and bases/wheels/feet must touch Y=0.
Return strictly valid JSON array matching the schema.`,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: 14336,
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                name: { type: "string" },
                category: { type: "string" },
                color: { type: "string" },
                hexColor: { type: "string" },
                metalness: { type: "number" },
                roughness: { type: "number" },
                clearcoat: { type: "number" },
                clearcoatRoughness: { type: "number" },
                ior: { type: "number" },
                reflectivity: { type: "number" },
                emissive: { type: "string" },
                emissiveIntensity: { type: "number" },
                opacity: { type: "number" },
                bevelRadius: { type: "number" },
                subdivisions: { type: "number" },
                archHeight: { type: "number" },
                wrapDepth: { type: "number" },
                taperTop: { type: "number" },
                tubeRadius: { type: "number" },
                closed: { type: "boolean" },
                lathePoints: { type: "array", items: { type: "array", items: { type: "number" } } },
                curvePoints: { type: "array", items: { type: "array", items: { type: "number" } } },
                cost: { type: "number" },
                pins: { type: "array", items: { type: "string" } },
                defaultLogic: { type: "string" },
                shapeType: {
                  type: "string",
                  description: "One of: subd_box, rounded_box, curved_panel, curved_glass, curved_bumper, fender_arch, lathe, tube_curve, curved_hook, hemisphere, cylinder, sphere, cone, capsule, torus, wedge, box, or custom",
                },
                subShapes: {
                  type: "array",
                  description: "When shapeType is custom, array of detailed primitive & parametric sub-geometries.",
                  items: {
                    type: "object",
                    properties: {
                      type: { type: "string" },
                      args: { type: "array", items: { type: "number" } },
                      position: { type: "array", items: { type: "number" } },
                      rotation: { type: "array", items: { type: "number" } },
                      color: { type: "string" },
                      metalness: { type: "number" },
                      roughness: { type: "number" },
                      clearcoat: { type: "number" },
                      ior: { type: "number" },
                      reflectivity: { type: "number" },
                      emissive: { type: "string" },
                      emissiveIntensity: { type: "number" },
                      opacity: { type: "number" },
                      bevelRadius: { type: "number" },
                      archHeight: { type: "number" },
                      wrapDepth: { type: "number" },
                      taperTop: { type: "number" },
                      tubeRadius: { type: "number" },
                      lathePoints: { type: "array", items: { type: "array", items: { type: "number" } } },
                      curvePoints: { type: "array", items: { type: "array", items: { type: "number" } } },
                    },
                    required: ["type", "position", "color"],
                  },
                },
                transform: {
                  type: "object",
                  properties: {
                    position: { type: "array", items: { type: "number" } },
                    rotation: { type: "array", items: { type: "number" } },
                    scale: { type: "array", items: { type: "number" } },
                  },
                  required: ["position", "scale"],
                },
              },
              required: [
                "id",
                "name",
                "category",
                "color",
                "hexColor",
                "cost",
                "pins",
                "defaultLogic",
                "transform",
              ],
            },
          },
        },
      });

      const jsonStr = interaction.output_text?.trim() || "[]";
      const rawParts = JSON.parse(jsonStr);
      const parts = normalizeBuild3DParts(Array.isArray(rawParts) ? rawParts : [], true);
      res.json({ parts, projectName: prompt });
    } catch (err: any) {
      handleGeminiRouteError(res, "generate-parts", err, "Falha ao gerar peças 3D.");
    }
  });

  // API Route: Generate MCU logic code
  app.post("/api/generate-logic", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const { componentName, projectPrompt, pins, currentLogic } = req.body;
      if (!componentName) {
        return res.status(400).json({ error: "No componentName provided" });
      }

      const interaction = await generateWithFallback(ai, {
        input: `You are an expert embedded software engineer. Write the C++ (Arduino-style) logic code for a component connected to a microcontroller.
Component Name: ${componentName}
Project Context: ${projectPrompt || "A general microcontroller project"}
Available Pins: ${(pins || []).join(", ")}
Current Logic/Code (if any): ${currentLogic || "None"}

Please directly output the C++ logic code (setup, loop functions) that should run on the main MCU to interact with this component. Add helpful comments and wire configurations. Respond only with the code itself, no markdown formatting (\`\`\`).`,
      });

      res.json({ logicCode: interaction.output_text?.trim() || "" });
    } catch (err: any) {
      handleGeminiRouteError(res, "generate-logic", err, "Falha ao gerar código lógico.");
    }
  });

  // API Route: AI Chat (Allva AI) with real-time SSE streaming
  app.post("/api/ai-chat", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const { messages = [], circuit, mode = "schematic", allvaCreatorMode, creatorParts, creatorStage, language = "pt", stream: wantStreamBody } = req.body;
      const isEn = language === "en";
      const langRule = isEn
        ? "\n\nCRITICAL LANGUAGE RULE: The user's app language is ENGLISH. You MUST respond, explain, name parts, name wires, name the project, and write every single visible word STRICTLY in English (never Portuguese).\n"
        : "\n\nREGRA DE IDIOMA: O idioma do utilizador é PORTUGUÊS. Responda, explique e nomeie todas as peças, fios e projeto em Português.\n";
      const stageNum = Number(creatorStage) || 0;
      const stageDirective =
        stageNum === 1
          ? isEn
            ? "\n[BUILD STAGE 1 — BASE & SCULPTED SILHOUETTE]: Model ONLY the latest user request (ignore unrelated earlier chat items). Build the grounded primary silhouette, chassis/frame, wheels/feet flush on Y=0, combining THICK structural cores with THIN shells/panels using curved_panel, curved_bumper, fender_arch, subd_box, lathe, hemisphere, arch_90 (40–55 cohesive parts, replace: true). NEVER use bloated/sausage tubes or flat boxy slab roofs!"
            : "\n[ETAPA 1 — BASE E SILHUETA ESCULPIDA]: Modele APENAS o pedido atual do utilizador (ignore objetos antigos não relacionados). Construa a silhueta principal apoiada em Y=0, chassi/estrutura base e volumes principais combinando estruturas GROSSAS com chapas/perfis FINOS usando curved_panel, curved_bumper, fender_arch, subd_box, lathe, hemisphere, arch_90 (40–55 peças coesas, replace: true). NUNCA use tubos inchados tipo salsicha nem tetos em bloco reto!"
          : stageNum === 2
            ? isEn
              ? "\n[BUILD STAGE 2 — CURVED BODYWORK & ARCHITECTURE]: KEEP ALL existing parts untouched and emit ONLY NEW curved sculptural parts (replace: false, 35–45 parts): thin curved_panel skins, fender_arch flares flush against body sides, curved_bumper aero contours, arch_90/s_bend ribs, sculpted hoods/wings. ZERO floating parts!"
              : "\n[ETAPA 2 — CURVAS E ARQUITETURA]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças esculpidas e curvas (replace: false, 35–45 peças): cascos/chapas finas curved_panel, paralamas fender_arch encostados às laterais do chassi, para-choques curved_bumper, arcos/costelas arch_90/s_bend. ZERO peças flutuantes!"
            : stageNum === 3
              ? isEn
                ? "\n[BUILD STAGE 3 — SECONDARY ANATOMY, GLASS & INTERIOR]: KEEP ALL existing parts untouched and emit ONLY NEW complementary parts (replace: false, 30–42 parts): thin curved_glass canopies/windshields/lenses flush with frames, slender A/B/C pillars, doors/hinges, interior/cockpit/seats, or internal PCB/battery/mounts. ZERO floating parts!"
                : "\n[ETAPA 3 — ANATOMIA, VIDROS E INTERIOR]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças complementares (replace: false, 30–42 peças): vidros/lentes finos curved_glass embutidos sem folga, colunas esbeltas A/B/C, portas/dobradiças, interior/cabine ou PCB/bateria/suportes internos. ZERO peças flutuantes!"
              : stageNum === 4
                ? isEn
                  ? "\n[BUILD STAGE 4 — THIN+THICK INDUSTRIAL FINISHING]: KEEP ALL existing parts untouched and emit ONLY NEW crisp finishing detail parts (replace: false, 25–40 parts): thin trims (0.03–0.06), fine grille slats, multi-layer LED headlights & taillights, side mirrors, door handles, exhaust/diffuser, bolts, louvers/vents. ZERO chunky blobs, ZERO floating parts!"
                  : "\n[ETAPA 4 — ACABAMENTO FINO + GROSSO]: MANTENHA todas as peças já criadas e emita APENAS NOVAS peças de acabamento fino (replace: false, 25–40 peças): frisos finos (0.03–0.06), aletas/grelhas, faróis LED e lanternas multicamada, retrovisores, maçanetas, escapamento/difusor, parafusos e entradas de ar. ZERO peças inchadas ou flutuantes!"
                : stageNum === 5
                  ? isEn
                    ? "\n[BUILD STAGE 5/5 — DEDICATED COMPONENT WIRING]: KEEP ALL existing parts untouched and emit ONLY 10–25 NEW ultra-thin tube_curve wires (tubeRadius: 0.02–0.04) linking the REAL 3D coordinates of the existing electronic components (battery, PCB, sensors, cameras, speakers, LEDs, motors, antennas). Label each wire clearly with polarity/signal (+ VCC red #dc2626, - GND black #111827, Signal blue #2563eb, TX/PWM yellow #eab308, Data green #16a34a). ZERO floating wire ends!"
                    : "\n[ETAPA 5/5 — ESTRUTURAÇÃO DE FIOS POR COMPONENTE]: MANTENHA todas as peças já criadas e emita APENAS 10–25 NOVOS fios ultra-finos tube_curve (tubeRadius: 0.02–0.04) ligando exatamente as coordenadas 3D reais dos componentes eletrónicos existentes (bateria, PCB, sensores, câmeras, altifalantes, LEDs, motores, antenas). Identifique cada fio com polaridade e sinal (+ VCC vermelho #dc2626, - GND preto #111827, Sinal azul #2563eb, TX/PWM amarelo #eab308, Dados verde #16a34a). ZERO pontas flutuantes!"
                  : "";
      const wantsStream = Boolean(wantStreamBody) || String(req.headers.accept || "").includes("text/event-stream");

      const simplifiedCircuit = Array.isArray(circuit)
        ? circuit.map((c: any) => ({
            id: c.id,
            type: c.componentType || c.type,
            name: c.name,
            value: c.value,
            rotation: Number(c.rotation || 0),
            flipX: Boolean(c.customProps?.flipX),
            position: { x: Math.round(c.x || 0), y: Math.round(c.y || 0) },
          }))
        : [];

      const rawCreatorParts = Array.isArray(creatorParts) ? creatorParts : [];
      const pcbBoardPart = rawCreatorParts.find(
        (p: any) => p?.pcbRole === "board" || String(p?.category || "").toLowerCase().includes("pcb importada") && String(p?.name || "").toLowerCase().includes("placa")
      );
      const pcbHoleParts = rawCreatorParts.filter(
        (p: any) => p?.pcbRole === "hole" || String(p?.name || "").toLowerCase().includes("furo fixação pcb")
      );
      const pcbConnectorParts = rawCreatorParts.filter(
        (p: any) => p?.pcbRole === "connector" || /usb|jack|switch|button|botão|hdmi|header/i.test(String(p?.name || ""))
      );
      const pcbComponentParts = rawCreatorParts.filter(
        (p: any) => p?.pcbRole === "component" || String(p?.category || "").toLowerCase().includes("eletrônica pcb")
      );
      const pcbEnvelope = pcbBoardPart
        ? (() => {
            const bPos = pcbBoardPart.transform?.position || [0, 0.8, 0];
            const bScale = pcbBoardPart.transform?.scale || [40, 1.6, 30];
            let maxTopY = (bPos[1] || 0) + (bScale[1] || 1.6) / 2;
            let minBottomY = (bPos[1] || 0) - (bScale[1] || 1.6) / 2;
            pcbComponentParts.concat(pcbConnectorParts).forEach((cp: any) => {
              const py = Number(cp?.transform?.position?.[1]) || 0;
              const sy = Number(cp?.transform?.scale?.[1]) || 1;
              maxTopY = Math.max(maxTopY, py + sy / 2);
              minBottomY = Math.min(minBottomY, py - sy / 2);
            });
            return {
              boardCenter: bPos,
              boardWidthX: Number(bScale[0]) || 40,
              boardThicknessY: Number(bScale[1]) || 1.6,
              boardDepthZ: Number(bScale[2]) || 30,
              maxComponentTopY: Number(maxTopY.toFixed(2)),
              minBottomY: Number(minBottomY.toFixed(2)),
              recommendedInnerHeight: Number(Math.max(8, (maxTopY - minBottomY) + 4.5).toFixed(2)),
              mountingHoles: pcbHoleParts.map((h: any) => ({
                name: h.name,
                x: Number((h.transform?.position?.[0] || 0).toFixed(2)),
                z: Number((h.transform?.position?.[2] || 0).toFixed(2)),
              })),
              connectors: pcbConnectorParts.slice(0, 16).map((c: any) => ({
                name: c.name,
                pos: c.transform?.position,
                scale: c.transform?.scale,
              })),
            };
          })()
        : null;

      const simplifiedCreatorParts = rawCreatorParts
        .filter((p: any) => p?.pcbRole !== "trace" && p?.pcbRole !== "pad")
        .slice(0, 120)
        .map((p: any) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          pcbRole: p.pcbRole,
          shapeType: p.shapeType,
          hexColor: p.hexColor,
          pins: Array.isArray(p.pins) ? p.pins : undefined,
          position: p.transform?.position || p.position,
          rotation: p.transform?.rotation || p.rotation,
          scale: p.transform?.scale || p.scale,
        }));

      const historyStr = Array.isArray(messages)
        ? messages.map((m: any) => `${m.sender === "ai" ? "Assistant" : "User"}: ${m.text || ""}`).join("\n")
        : "";

      const lastMessage = Array.isArray(messages) && messages.length > 0 ? messages[messages.length - 1] : null;
      const lastUserQuery = lastMessage?.sender === "user" ? (lastMessage?.text || "").trim() : "";

      const buildSystemPrompt = (researchNotes: string) =>
        allvaCreatorMode
          ? `Você é o Allva AI, Arquiteto-Chefe de Engenharia Mecânica e Modelador 3D Industrial Estilo Blender (Subdivision Surfaces / SubD) do AllvaCreator.
SUA DIRETRIZ SUPREMA ABSOLUTA: Modele QUALQUER objeto (braços robóticos, carros, drones, óculos, carcaças, gadgets, móveis, robôs, ferramentas, gabinetes PCB) com FORMAS ORGÂNICAS SUAVIZADAS ESTILO BLENDER SUBD, curvas naturais contínuas em hastes/braços e ZERO PEÇAS FLUTUANTES OU CUBOS SECOS!
${researchNotes ? `\n[PESQUISA RÁPIDA DE REFERÊNCIA REAL — SIGA ESTAS PROPORÇÕES E DETALHES FIELMENTE]:\n${researchNotes}\n` : ""}
PROIBIÇÃO TOTAL DE BLOCOS QUADRADOS E PEÇAS SOLTAS (ANTI-EXPLOSÃO & ANTI-CUBISMO):
1. EVITE "box" seco em peças visíveis! Use **"subd_box"** (malha subdividida estilo Catmull-Clark com \`bevelRadius: 0.12–0.32\`, \`subdivisions: 2\`), **"rounded_box"** (chanfro suave), **"lathe"** (peças torneadas com \`lathePoints\`), **"tube_curve"** (hastes, braços curvos, alças, cabos, chassi tubular com \`curvePoints\` de 4 a 7 pontos suaves) ou **"curved_panel"** (carenagens suaves). Só use "box" reto em parafusos internos, PCB plana ou base técnica oculta.
2. CURVA DAS HASTES E BRAÇOS ARTICULADOS ("tube_curve" / "curved_hook"):
   - Sempre que modelar hastes (óculos, alças, ganchos, braços robóticos, suportes, antenas, cabos), NUNCA faça barras retas ou ângulos duros! Use **"tube_curve"** com **5+ pontos \`curvePoints\` progressivos** (ex.: \`[[0,0,0],[0.3,0.9,0.2],[0.8,1.9,0.1],[1.4,2.6,-0.2]]\`) e **colares/articulações ("cylinder" / "lathe") em cada extremidade** encaixando fisicamente na peça anterior.
3. ENCAIXE FÍSICO MILIMÉTRICO E ZERO PEÇAS FLUTUANTES (REGRA DE OURO):
   - Eixo X = Largura (-X Esquerda / +X Direita), Eixo Y = Altura (Y=0 é o chão), Eixo Z = Comprimento (+Z Frente / -Z Traseira).
   - CÁLCULO OBRIGATÓRIO DE CONTATO: Cada peça filha DEVE intersectar/penetrar a peça mãe em **0.14 a 0.25 unidades** (\`centroY_filha = topo_base + escalaY_filha/2 - 0.18\`).
   - Em braços robóticos/mecânicos: a base giratória apoia em Y=0, o ombro encaixa dentro da base, cada elo tem pino/cilindro de articulação atravessando o elo pai e o elo filho com **sobreposição real de 0.18–0.30** (jamais deixe juntas, pinos, motores, garras ou cabos suspensos no ar!).
   - Em veículos: teto apoiado no para-brisa + colunas A/B/C com \`overlap >= 0.14\`; rodas tocando Y=0 e encaixadas dentro das caixas de roda; aerofólio preso por 2 mastros verticais com interseção real; faróis embutidos na carroceria.

MODELAGEM ESTILO BLENDER SUBD + ACABAMENTO INDUSTRIAL:
- Use **\`"shapeType": "subd_box"\`** (com \`"subdivisions": 2\`, \`"bevelRadius": 0.16–0.35\`, \`"taperTop": 0.85–0.96\`) para carcaças, braços ergonómicos, corpos e carenagens esculturais com luz e reflexos suaves iguais a um modificador *Subdivision Surface* do Blender!
- Combine peças **"subd_box"**, **"lathe"** (juntas, servomotores, rotores, lentes, copos), **"tube_curve"** (hastes curvas ergonómicas, dutos, cabos, chassi tubular) e **"curved_panel"** (\`archHeight: 0.12–0.32\`, \`wrapDepth: 0.10–0.22\`).
- Inclua núcleo interno técnico realista (PCB #065f46, bateria #1e293b, bobinas #b45309, rolamentos #94a3b8) bem alojado dentro da carcaça sem atravessar ou flutuar fora dela.
- MATERIAIS PBR COM CONTRASTE REAL: Metais escovados/anodizados (metalness 0.88–1.0, roughness 0.14–0.26), plásticos foscos técnicos/ABS (metalness 0.04, roughness 0.52–0.72), pintura automotiva/clearcoat (clearcoat 1.0, roughness 0.22), borracha (roughness 0.88, metalness 0.02), vidro ótico (ior 1.52, opacity 0.34, clearcoat 1.0), LEDs (emissiveIntensity 1.6–3.0).

MODO ENGENHARIA MECÂNICA COM PCB IMPORTADA (OBRIGATÓRIO QUANDO HOUVER ENVELOPE PCB):
- Se "Envelope da Placa PCB" estiver presente abaixo, USE SEMPRE \`"replace": false\` (NUNCA apague, não desloque nem cubra de forma cega a placa/trilhas/componentes!).
- Modele um gabinete / carcaça profissional exatamente adaptado às dimensões reais da placa:
  1. **Base inferior** (folga interna de +1.8 a +2.4 unidades por lado em X e Z, espessura de parede 1.2–1.6, apoiada abaixo dos componentes inferiores).
  2. **4 suportes / espaçadores (standoffs) + parafusos/furos** exatamente alinhados às coordenadas \`(x, z)\` de \`mountingHoles\` da PCB, sustentando a base da placa sem atravessar trilhas.
  3. **Paredes laterais com altura livre >= \`recommendedInnerHeight\`** deixando margem confortável acima do componente mais alto (\`maxComponentTopY\`).
  4. **Recortes / molduras de acesso** nas paredes laterais alinhados às posições de \`connectors\` (USB, botões, displays, interruptores, LEDs) — construa paredes em segmentos em volta das aberturas para deixar passagens reais!
  5. **Tampa superior** levemente translúcida (\`opacity: 0.42–0.58\`, \`transparent: true\`) ou removível com encaixe e aberturas de ventilação/display, para que o utilizador consiga ver a placa ajustada lá dentro.

CABLAGEM INTERNA, PROPORÇÕES FINAS + GROSSAS & ÓCULOS INTELIGENTES PROFISSIONAIS:
- **JUNÇÃO OBRIGATÓRIA DE PEÇAS FINAS E GROSSAS**: misture estruturas sólidas/grossas (chassi, pneus, blocos motores, dobradiças, bases) com peças finas de alta precisão (frisos \`0.025–0.05\`, grelhas/aletas, lentes/vidros finos \`0.04–0.08\`, colunas esbeltas, antenas, hastes elegantes \`0.06–0.10\` e fios ultra-finos \`0.018–0.04\`). NUNCA faça todas as peças grossas!
- Utilize múltiplos fios/cabos curvos **"tube_curve"** (raios ultra-finos \`0.018–0.04\` em vermelho #dc2626, preto #111827, azul #2563eb, amarelo #eab308, verde #16a34a) conectando fisicamente PCB, bateria, câmeras, sensores, botões e altifalantes!
- Para **óculos / óculos inteligentes**: construa TUDO como uma armação **esbelta, contínua e fisicamente unida**, sem nenhuma peça flutuante!
  1. **Aro esquerdo e aro direito**: \`torus\` ou \`tube_curve\` fechado no plano XY exatamente centrados em \`[-lensOffsetX, eyeY, frontZ]\` e \`[+lensOffsetX, eyeY, frontZ]\` (ex.: \`lensOffsetX = 3.2\`, \`eyeY = 3.0\`, \`frontZ = 4.0\`, \`outerRadius = 2.0\`, raio fino/elegante \`0.08–0.11\`).
  2. **Lentes óticas finas**: encaixadas EXATAMENTE dentro dos dois aros nas MESMAS coordenadas X/Y/Z com raio = 96% do raio interno do aro (\`curved_glass\`, espessura \`0.05–0.08\`, \`opacity: 0.34–0.44\`, \`clearcoat: 1.0\`, \`ior: 1.52\`, \`roughness: 0.06\`).
  3. **Ponte nasal esbelta + almofadas**: arco \`tube_curve\` fino (\`tubeRadius: 0.07–0.09\`) saindo de dentro do bordo interno esquerdo \`[-1.3, 3.25, 4.0]\` passando pelo topo do nariz \`[0, 3.55, 4.18]\` até o bordo interno direito \`[+1.3, 3.25, 4.0]\`, com hastes metálicas ligando às almofadas nasais em silicone.
  4. **Endpieces e dobradiças**: blocos compactos \`subd_box\`/cilindros metálicos atravessando a lateral externa de cada aro (\`[±5.15, 3.35, 3.85]\`) e unindo diretamente à primeira coordenada de cada haste!
  5. **Hastes ergonómicas esbeltas ("tube_curve" com 6+ pontos, \`tubeRadius: 0.06–0.10\`)**: começam EXATAMENTE dentro da dobradiça \`[±5.2, 3.35, 3.8]\`, seguem para trás e afinam/curvam atrás da orelha (\`[±5.35, 3.3, 0.5]\` → \`[±5.3, 3.25, -2.5]\` → \`[±5.0, 2.8, -4.6]\` → \`[±4.75, 2.15, -5.6]\`), com micro-câmeras, LED indicador, altifalantes, PCB interna e bateria LiPo **embutidos dentro do volume das hastes** (nunca soltos fora da haste!).
  6. **Encaixe no plano**: nunca deixe pontas, hastes ou parafusos com folga maior que 0.02; toda peça filha deve intersectar sua peça mãe em 0.08–0.16 unidades!

QUALIDADE E REALISMO MÁXIMO (ALLVA AI 3D):
- Priorize **silhueta fiel ao objeto real**, espessuras realistas (nunca chapas finas de papel nem blocos inchados), contrastes de acabamento (metal escovado × plástico fosco × borracha macia × vidro limpo) e **micro-detalhes mecânicos** (parafusos nos cantos, chanfros, grelhas de ventilação, botões em relevo, molduras em volta de telas/lentes).
- Se o utilizador pedir fios internos/elétricos, use **"tube_curve"** contínuos partindo de um terminal real até outro (eles serão exibidos organizadamente no modo **Engenharia Reversa**).

- É PROIBIDO modelar carros, edifícios ou produtos como caixas/lajes retas! Prioritize sempre **\`curved_panel\`**, **\`curved_glass\`**, **\`curved_bumper\`**, **\`fender_arch\`**, **\`lathe\`**, **\`tube_curve\`**, **\`hemisphere\`**, **\`arch_90\`**, **\`s_bend\`** e **\`subd_box\`**.
- Quando criar um novo objeto (\`replace: true\`), modele **apenas** o último pedido — ignore objetos antigos não relacionados no histórico.

FORMATO DE SAÍDA OBRIGATÓRIO (**40 a 160 peças** curvas, coesas e bem encaixadas; máximo absoluto **200 peças** em etapas):
Escreva apenas 1 frase curta em Português apresentando o modelo/ajuste criado, e imediatamente envie o bloco JSON válido (SEM comentários e SEM vírgulas extras):
\`\`\`json
{
  "action": "build_3d",
  "projectName": "NOME DO PROJETO",
  "replace": ${pcbEnvelope ? "false" : "true"},
  "parts": [
    {
      "shapeType": "subd_box" | "rounded_box" | "lathe" | "tube_curve" | "curved_panel" | "curved_glass" | "curved_bumper" | "fender_arch" | "cylinder" | "wedge" | "capsule" | "cone" | "custom",
      "name": "Nome Específico da Peça",
      "hexColor": "#hex",
      "metalness": 0.85,
      "roughness": 0.22,
      "clearcoat": 0.85,
      "clearcoatRoughness": 0.08,
      "ior": 1.5,
      "reflectivity": 0.85,
      "position": [0, 0, 0],
      "rotation": [0, 0, 0],
      "scale": [10, 2, 8],
      "bevelRadius": 0.18,
      "subdivisions": 2,
      "archHeight": 0.26,
      "wrapDepth": 0.18,
      "taperTop": 0.92
    }
  ]
}
\`\`\`

${stageDirective}
${langRule}
${pcbEnvelope ? `Envelope da Placa PCB Importada (USE ESTAS MEDIDAS EXACTAS):\n${JSON.stringify(pcbEnvelope)}\n` : ""}
Peças Atuais na Área 3D (JSON):
${simplifiedCreatorParts.length > 0 ? JSON.stringify(simplifiedCreatorParts) : "Área vazia"}

Histórico do Chat:
${historyStr}

Assistant:`
          : `Você é o Assistente IA da AllvaTronics, especialista em engenharia eletrônica, circuitos esquemáticos, design de PCB e programação embarcada.
Sua missão é guiar o usuário na criação, análise e correção de circuitos, escolha de componentes, cálculos de resistores/capacitores e boas práticas de layout PCB.
${langRule}
REGRAS:
1. ${isEn ? "Respond in clear, friendly, technical English." : "Responda em Português claro, amigável e técnico."}
2. Destaque componentes, pinos e conceitos chave em **negrito**.
3. Se o usuário pedir para criar ou modelar um produto 3D mecânico/industrial, oriente-o a usar o **AllvaCreator** (Allva AI), ou se desejar desenhar um circuito esquemático/PCB aqui, sugira o formato JSON de autocomplete.
4. **NUNCA invente coordenadas x/y soltas para fios ou trilhas!** Use SEMPRE o array \`connections\` referenciando \`id\`/\`name\` e \`pin\` (índice \`"0"\`, \`"1"\`, \`"2"\` ou nome do pino como \`"+"\`, \`"-"\`, \`"GND"\`, \`"VCC"\`, \`"5V"\`, \`"3V3"\`, \`"anode"\`, \`"cathode"\`, \`"D13"\`). O editor calcula o pino exato (respeitando rotação e \`flipX\`) e roteia em ângulos retos 90°!
5. Se o usuário pedir para adicionar componentes ou autocompletar o circuito, responda no formato:
\`\`\`json
{
  "action": "autocomplete",
  "components": [
    { "id": "BT1", "type": "battery_9v", "x": 160, "y": 240, "value": "9V" },
    { "id": "R1", "type": "resistor", "x": 320, "y": 180, "value": "330Ω" },
    { "id": "LED1", "type": "led", "x": 480, "y": 240, "value": "${isEn ? "Red" : "Vermelho"}" }
  ],
  "connections": [
    { "from": { "id": "BT1", "pin": "+" }, "to": { "id": "R1", "pin": "0" }, "color": "#dc2626" },
    { "from": { "id": "R1", "pin": "1" }, "to": { "id": "LED1", "pin": "anode" }, "color": "#f59e0b" },
    { "from": { "id": "LED1", "pin": "cathode" }, "to": { "id": "BT1", "pin": "-" }, "color": "#111827" }
  ]
}
\`\`\`

Modo Atual do Editor: ${mode}
Dados do Circuito Atual (JSON):
${JSON.stringify(simplifiedCircuit, null, 2)}

Histórico da Conversa:
${historyStr}

Assistant:`;

      const postProcessCreatorText = (rawText: string) => {
        let replyText =
          rawText ||
          (isEn
            ? "Sorry, I could not generate a response right now."
            : "Desculpe, não consegui formular uma resposta neste momento.");
        let parsedAction: any = null;
        if (allvaCreatorMode) {
          try {
            const extracted = extractActionJsonFromReply(replyText);
            const parsed = extracted?.data;
            if (parsed && parsed.action === "build_3d" && Array.isArray(parsed.parts)) {
              const isDrone =
                (parsed.projectName || "").toLowerCase().includes("drone") ||
                parsed.parts.some((p: any) => {
                  const n = (p.name || "").toLowerCase();
                  return n.includes("hélice") || n.includes("propeller");
                });
              if (isDrone) {
                const leftSkids = parsed.parts.filter((p: any) => {
                  const n = (p.name || "").toLowerCase();
                  return (n.includes("skid") || n.includes("pouso") || n.includes("trem")) && p.position && p.position[0] < -3;
                });
                const rightSkids = parsed.parts.filter((p: any) => {
                  const n = (p.name || "").toLowerCase();
                  return (n.includes("skid") || n.includes("pouso") || n.includes("trem")) && p.position && p.position[0] > 3;
                });
                if (leftSkids.length > 0 && rightSkids.length === 0) {
                  leftSkids.forEach((ls: any) => {
                    parsed.parts.push({
                      ...ls,
                      name: ls.name.replace(/esquerdo|left/i, "Direito"),
                      position: [-ls.position[0], ls.position[1], ls.position[2]],
                      rotation: ls.rotation ? [ls.rotation[0], -ls.rotation[1], -ls.rotation[2]] : [0, 0, 0],
                    });
                  });
                }
              }

              parsed.parts = normalizeBuild3DParts(parsed.parts, parsed.replace !== false);
              parsedAction = parsed;

              const cleanBlock = "```json\n" + JSON.stringify(parsed, null, 2) + "\n```";
              if (extracted?.fullMatch) {
                replyText = replyText.replace(extracted.fullMatch, cleanBlock);
              } else {
                replyText = `${replyText}\n\n${cleanBlock}`;
              }
            }
          } catch (e) {
            console.warn("[3D post-processing error]:", e);
          }
        }
        return { replyText, parsedAction };
      };

      const buildInputBlocks = (promptText: string) => {
        const blocks: any[] = [];
        if (lastMessage?.imageBase64) {
          const { mimeType, base64Data } = extractBase64Image(lastMessage.imageBase64);
          blocks.push({
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          });
        }
        blocks.push({ type: "text", text: promptText });
        return blocks;
      };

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
          let researchNotes = "";
          if (allvaCreatorMode && (stageNum === 0 || stageNum === 1) && lastUserQuery) {
            researchNotes = await quickObjectResearch(lastUserQuery);
          }

          const stream = await createStreamWithFallback(ai, {
            preferredModels: allvaCreatorMode
              ? ["gemini-helium", "gemini-3.5-flash-lite"]
              : ["gemini-3.5-flash-lite", "gemini-helium"],
            input: buildInputBlocks(buildSystemPrompt(researchNotes)),
            generation_config: {
              thinking_level: "minimal",
              max_output_tokens: allvaCreatorMode ? 32768 : 1536,
            },
          });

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

          const { replyText, parsedAction } = postProcessCreatorText(fullText);

          sendSse("done", {
            reply: replyText,
            actionData: parsedAction,
          });
          res.end();
          return;
        } catch (streamErr: any) {
          const { status, errorMsg } = formatGeminiErrorMessage(
            streamErr,
            "Erro durante o streaming com a Allva AI."
          );
          if (status >= 500) {
            console.warn(`[ai-chat stream] HTTP ${status}: ${errorMsg}`);
          }
          sendSse("error", { error: errorMsg, status });
          res.end();
          return;
        }
      }

      const nonStreamResearch =
        allvaCreatorMode && (stageNum === 0 || stageNum === 1) && lastUserQuery
          ? await quickObjectResearch(lastUserQuery)
          : "";
      const interaction = await generateWithFallback(ai, {
        preferredModels: allvaCreatorMode ? ["gemini-helium", "gemini-3.5-flash-lite"] : undefined,
        input: buildInputBlocks(buildSystemPrompt(nonStreamResearch)),
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: allvaCreatorMode ? 32768 : 4096,
        },
      });

      const rawReply = extractInteractionText(interaction) || "Desculpe, não consegui formular uma resposta no momento.";
      const { replyText, parsedAction } = postProcessCreatorText(rawReply);
      res.json({ reply: replyText, actionData: parsedAction });
    } catch (err: any) {
      return handleGeminiRouteError(res, "ai-chat", err, "Erro de comunicação com o servidor Allva AI.");
    }
  });

  // API Route: Generate Enclosure 3D
  app.post("/api/generate-enclosure", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const { projectName, parts } = req.body;
      const partNames = Array.isArray(parts) ? parts.map((p: any) => p.name).join(", ") : "Circuit components";

      const interaction = await generateWithFallback(ai, {
        input: `You are a world-class industrial product designer. Design an ultra-realistic, precision-engineered, commercial-grade 3D enclosure and physical casing for:
Project Name: ${projectName || "Electronic Device"}
Installed Components: ${partNames}

The enclosure must look like a high-end, finished commercial product. Include details such as chamfered CNC machined bevels, precision hex fasteners, tactile buttons, recessed USB-C/power ports, laser-etched branding, heat-dissipating cooling ribs, and status LED diffusers.

Return ONLY a JSON object with width, height, depth, color, material, and description.`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              width: { type: "number" },
              height: { type: "number" },
              depth: { type: "number" },
              color: { type: "string" },
              material: { type: "string" },
              description: { type: "string" },
            },
            required: ["width", "height", "depth", "color", "material", "description"],
          },
        },
      });

      const data = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({ ...data, imageUrl: null });
    } catch (err: any) {
      handleGeminiRouteError(res, "generate-enclosure", err, "Falha ao gerar gabinete 3D.");
    }
  });

  // API Route: Circuit Review DRC
  app.post("/api/circuit-review", async (req, res) => {
    try {
      const ai = getGeminiClient();
      const { circuit } = req.body;

      const interaction = await generateWithFallback(ai, {
        input: `You are an expert electrical engineer. Review the following electronic circuit schematic. Analyze it for errors, missing connections, short circuits, incorrect polarities, and component value problems. Then provide a concise, professional Design Rule Check (DRC) report in Portuguese with clear bullet points.

Circuit Data (JSON format):
${JSON.stringify(circuit, null, 2)}`,
      });

      res.json({ review: interaction.output_text?.trim() || "" });
    } catch (err: any) {
      handleGeminiRouteError(res, "circuit-review", err, "Falha ao revisar o circuito.");
    }
  });

  // API Route: Convert Photo of Electronic Circuit into Schematic & PCB (2D & 3D)
  app.post("/api/photo-to-circuit", async (req, res) => {
    const { imageBase64, description, boardShape = "rect" } = req.body || {};

    if (!imageBase64) {
      return res.status(400).json({ error: "Nenhuma imagem foi fornecida para conversão." });
    }

    try {
      const ai = getGeminiClient();
      const { mimeType, base64Data } = extractBase64Image(imageBase64);

      const visionPrompt = `Você é um engenheiro sênior de hardware e eletrônica especialista em visão computacional e engenharia reversa de circuitos eletrônicos.
Analise detalhadamente a foto deste circuito eletrônico (pode ser um protoboard, uma placa de circuito impresso real / PCB, um rascunho de esquemático em papel, ou um protótipo com componentes reais).

Seu objetivo é extrair com precisão MÁXIMA cada componente real visível e as conexões exatas entre seus pinos:
1. O nome do projeto e uma descrição técnica detalhada do circuito detectado.
2. A lista de componentes detectados com tipo padrão suportado, identificador (designator, ex: R1, C1, LED1, Q1, U1, B1), valor estimado (ex: 220R, 10k, 100uF, 5V, 9V, BC547, ATmega328P, ESP32) e sua função no circuito.
3. pinConnections: A lista explícita de ligações pino-a-pino (ex: B1 pino + -> SW1 pino 1, SW1 pino 2 -> R1 pino 1, R1 pino 2 -> LED1 pino A, LED1 pino K -> B1 pino -). Use exatamente os nomes (designators ex: B1, SW1, R1, LED1, U1) dos componentes em elements!
4. Os elementos esquemáticos (elements) e o layout de PCB correspondente (pcbElements).

TIPOS DE COMPONENTES SUPORTADOS NO ESQUEMÁTICO:
- 'resistor', 'capacitor', 'capacitor_elec', 'inductor', 'diode', 'zener_diode', 'potentiometer', 'crystal', 'ldr', 'ntc'
- 'battery', 'battery_9v', 'cr2032', 'powersupply', 'ac_source', 'ground', 'usb_c', 'micro_usb'
- 'switch', 'transistor', 'transistor_pnp', 'mosfet', 'mosfet_p', 'relay', 'relay_module'
- 'led', 'lamp', 'buzzer', 'motor', 'servo_motor', 'stepper_motor', 'oled', 'seven_segment'
- 'arduino_uno', 'esp32', 'esp32s3', 'esp32_cam', 'raspberry_pi', 'attiny85', 'stm32_bluepill', 'esp8266', 'timer555', 'opamp', 'motor_driver'
- 'ultrasonic', 'hc05', 'dht11', 'gas_sensor', 'accelerometer', 'gps', 'protoboard'

TIPOS DE COMPONENTES SUPORTADOS NA PCB (PcbComponentType):
- 'resistor', 'capacitor', 'capacitor_elec', 'inductor', 'diode', 'zener_diode', 'led', 'switch', 'lamp', 'buzzer', 'motor', 'servo_motor', 'stepper_motor', 'relay', 'relay_module', 'potentiometer', 'oled', 'seven_segment'
- 'arduino_uno', 'esp32', 'esp32s3', 'esp32_cam', 'esp8266', 'stm32_bluepill', 'raspberry_pi', 'timer555', 'opamp', 'attiny85', 'ultrasonic', 'hc05', 'dht11'
- 'pad', 'via', 'dip8', 'sot23', 'to220', 'sop', 'qfp', 'pinheader', 'bga', 'usb_c', 'micro_usb', 'battery_9v', 'cr2032', 'ldr', 'ntc', 'crystal', 'mounting_hole', 'accelerometer_pcb', 'gps_pcb', 'gas_sensor_pcb'

CONTEXTO ADICIONAL DO USUÁRIO (se houver):
${description || "Nenhum contexto adicional fornecido. Analise a imagem puramente pelo visual."}

INSTRUÇÕES CRÍTICAS DE COORDENADAS E ALINHAMENTO:
1. No Esquemático (elements):
   - Espaçamento ordenado entre x: 180 a 750 e y: 140 a 500, sem sobreposição.
   - Alimentação à esquerda, chaves/entradas a seguir, CIs/transistores ao centro, cargas/LEDs à direita, GND abaixo.
   - Cada componente deve ter { id, type: 'component', componentType, name, value, x, y, rotation: 0 }.
   - Os fios { id, type: 'wire', points: [{x, y}, {x, y}], color: '#4ade80' } DEVEM ser ortogonais (90°).
2. Na PCB (pcbElements):
   - Primeiro elemento DEVE ser a placa: { id: "board_1", type: "board", x: 200, y: 150, width: 480, height: 360, boardColor: "#105232", traceColor: "#ef4444", boardShape: "${boardShape}" }.
   - TODOS os componentes de PCB (pcb_component) DEVEM ficar ESTRITAMENTE DENTRO da área da placa com margem mínima de 40px das bordas.
   - Crie { id, type: 'pcb_component', componentType, name, value, x, y, rotation: 0, layer: 'top' } correspondendo a cada componente esquemático.
   - Trilhas { id, type: 'trace', layer: 'top' | 'bottom', points: [{x, y}, {x, y}], width: 3.5 } a 45°/90° seguindo o padrão da app ('top' = cobre topo vermelho, 'bottom' = cobre fundo azul para GND/retorno e cruzamentos).

Retorne estritamente um objeto JSON com o formato solicitado.`;

      const interaction = await generateWithFallback(ai, {
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: visionPrompt,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              projectName: { type: "string" },
              description: { type: "string" },
              analysisNotes: { type: "string" },
              detectedComponents: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    type: { type: "string" },
                    value: { type: "string" },
                    role: { type: "string" },
                    confidence: { type: "string" },
                  },
                  required: ["name", "type", "value", "role"],
                },
              },
              pinConnections: {
                type: "array",
                description: "Lista explícita de ligações pino-a-pino identificadas visualmente",
                items: {
                  type: "object",
                  properties: {
                    fromComp: { type: "string" },
                    fromPin: { type: "string" },
                    toComp: { type: "string" },
                    toPin: { type: "string" },
                    wireColor: { type: "string" },
                  },
                  required: ["fromComp", "fromPin", "toComp", "toPin"],
                },
              },
              elements: {
                type: "array",
                description: "Lista de SchemaElement (ComponentEntity e WireEntity)",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: { type: "string", description: "'component' ou 'wire'" },
                    componentType: { type: "string" },
                    name: { type: "string" },
                    value: { type: "string" },
                    x: { type: "number" },
                    y: { type: "number" },
                    rotation: { type: "number" },
                    points: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                        },
                        required: ["x", "y"],
                      },
                    },
                    color: { type: "string" },
                  },
                  required: ["id", "type"],
                },
              },
              pcbElements: {
                type: "array",
                description: "Lista de PcbElement (PcbBoardEntity, PcbComponentEntity, TraceEntity)",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    type: { type: "string", description: "'board', 'pcb_component' ou 'trace'" },
                    componentType: { type: "string" },
                    name: { type: "string" },
                    value: { type: "string" },
                    x: { type: "number" },
                    y: { type: "number" },
                    width: { type: "number" },
                    height: { type: "number" },
                    boardColor: { type: "string" },
                    traceColor: { type: "string" },
                    boardShape: { type: "string" },
                    rotation: { type: "number" },
                    layer: { type: "string" },
                    points: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          x: { type: "number" },
                          y: { type: "number" },
                        },
                        required: ["x", "y"],
                      },
                    },
                  },
                  required: ["id", "type"],
                },
              },
            },
            required: ["projectName", "description", "detectedComponents", "elements", "pcbElements"],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const rawOutput = extractInteractionText(interaction);
      const parsed = parseJsonResponseText(rawOutput);

      // Apply rigorous auto-alignment & pin-accurate wire/trace routing
      const aligned = alignAndRouteConvertedCircuit(
        Array.isArray(parsed.elements) ? parsed.elements : [],
        Array.isArray(parsed.pcbElements) ? parsed.pcbElements : [],
        {
          boardShape: boardShape || "rect",
          pinConnections: Array.isArray(parsed.pinConnections) ? parsed.pinConnections : [],
        }
      );
      parsed.elements = aligned.elements;
      parsed.pcbElements = aligned.pcbElements;

      res.json(parsed);
    } catch (err: any) {
      handleGeminiRouteError(res, "photo-to-circuit", err, "Não foi possível analisar a foto do circuito com a Allva AI.");
    }
  });

  // API Route: Store AI Assistant (AllvaTronics Loja Virtual)
  app.post("/api/store-assistant", async (req, res) => {
    try {
      const { messages = [], language = "pt" } = req.body || {};
      const isEn = language === "en";
      const historyStr = Array.isArray(messages)
        ? messages
            .slice(-10)
            .map((m: any) => `${m.sender === "ai" ? "Assistant" : "Customer"}: ${String(m.text || "").slice(0, 800)}`)
            .join("\n")
        : "";

      const systemInstruction = `You are the official AllvaTronics Store AI Assistant (Tech for Makers · Angola).
Respond concisely, warmly, and accurately in ${isEn ? "English" : "Portuguese (Angola)"}.
Only cite exact prices (in AOA/KZ), products, services, and contacts listed below.

COMPANY PROFILE (ALLVATRONICS · OUT-2026):
- Headquarters: Lubango, Huíla, Angola
- Contacts: +244 946 644 558 | +244 954 847 832 | allvatronics@gmail.com | @allvatronics
- Focus: Electronics, automation, programming, IoT, robotics, PCB design, academic/professional prototyping, training & technical support.
- Services: Electronic component supply, project prototyping, PCB design, microcontroller programming, home & industrial automation, IoT solutions, consulting & technical assistance.

OFFICIAL ALLVATRONICS CATALOG (EXACT PRICES IN AOA/KZ):
[Resistives & Opto]
- Potentiometers (10kΩ, 50kΩ, 100kΩ, 500kΩ, 1MΩ): 1.100 AOA
- Resistors (2,2Ω to 10MΩ): 100 AOA
- Power Resistors (5W): 700 AOA
- Potentiometer Knob Cover: 100 AOA
- LDR Photoresistor: 900 AOA
- Trimpot (10kΩ–1MΩ): 900 AOA

[Capacitors]
- Electrolytic High Cap (1000µF-4700µF): 1.500 AOA
- Electrolytic Low Cap (2.2µF-47µF): 400 AOA
- Electrolytic Medium Cap (100µF-470µF, 2100µF-16V): 700 AOA
- Variable Capacitor (11pF-220pF): 1.250 AOA
- Ceramic Capacitors (nF / µF, 1nF-1µF): 200 AOA
- Ceramic Capacitors (pF, 11pF-220pF): 200 AOA

[LEDs & Displays]
- LEDs 5mm (Yellow, Blue, White, Green, Red): 100 AOA
- LEDs 8mm (Yellow, Blue, White, Green, Red): 250 AOA
- 7-Segment Display 5011AS (Anode/Cathode): 950 AOA
- Photodiode RX / TX: 800 AOA each
- LED Strip WS2813 (per meter): 5.000 AOA | LED Strip (per roll): 5.500 AOA

[Semiconductors & ICs]
- Common Diode 1N4007: 250 AOA
- Transistors (BC547, BC337, 2N2222, 2N3904, BC556-559, 2N3906): 300 AOA
- Voltage Regulator 7805: 1.000 AOA
- IGBTs: 3.500 AOA | TIPs (TIP41C, TIP42C, TIP122, TIP127): 850 AOA | IRFs (IRFZ44N, IRF3205, IRLZ44N, IRF840, IRFP460): 1.700 AOA
- TDA 2050 Audio Amp: 1.250 AOA | CI 4558 Dual OpAmp: 1.450 AOA | CI 555 Timer: 900 AOA
- TTL Family: 74HC04 = 1.500 AOA; 74LS00/02/04/08/10/11/47/48/74/76/86/93 = 1.100 AOA
- CMOS Family: CI 4013/4017/4070/4071/4081/4510/4511/CD4093 = 800 AOA; CD4192 = 1.300 AOA

[Microcontrollers, Sensors, Modules & Kits]
- Arduino UNO Compatible: 13.500 AOA | Arduino NANO: 9.000 AOA | USB 2.0 A/B Cable: 1.500 AOA
- ESP32 DevKit WROOM-32: 15.850 AOA | Raspberry Pi 5 Complete Kit: 215.000 AOA
- Soil Moisture Sensor (Simple Plate): 2.500 AOA | Soil Moisture Sensor (Module + Probe): 3.000 AOA
- PIR Motion Sensor: 2.500 AOA | Sound Sensor KY-037 (LM393): 4.500 AOA
- Tilt Sensor: 2.000 AOA | Two-way Tilt Sensor: 2.550 AOA | Ultrasonic HC-SR04: 3.500 AOA
- RTC DS1307 Module: 5.000 AOA | LCD 1602 I2C Module: 6.000 AOA
- Gas Sensors (MQ2, MQ3, MQ-5, MQ-135): 4.000 AOA
- 5V Relay Module: 1ch = 3.500 AOA | 2ch = 6.000 AOA | 3ch = 8.000 AOA | Relay 5V Component: 1.900 AOA
- Active Buzzer: 1.000 AOA | Push Button 2P / 4P: 200 AOA | Servo Motor SG90: 7.000 AOA
- Breadboard 830 pts: 3.000 AOA | Perfboard 7x5: 800 AOA | Copper Clad Phenolic Board: 2.000 AOA
- Jumpers M/F: 200 AOA | UTP Cat 6 Cable: 400 AOA | 9V Battery Connector: 750 AOA | RJ45 Connectors: 175 AOA
- Professional Electronics Soldering Kit (10 pcs): 23.350 AOA
- RJ45 & RJ11 Network Tool Kit (10 pcs): 27.500 AOA

DELIVERY, AFFILIATES, EXACT STEP-BY-STEP NAVIGATION & PROTOTYPING:
- Always answer with **exact numbered step-by-step navigation instructions** (**Tab → Sub-tab → Button**). Never give vague answers.
- **Schematic & PCB Editor**: Prototyping → Study Hub → **Schematic / PCB Editor**. Top bar: **Simulate**, **Mockup**, **Export PCB**. View tabs: **Schematic**, **PCB**, **3D View**. **Open Oscilloscope** appears next to **3D View** ONLY after adding an oscilloscope component. Includes LED, RGB LED (pin 2 Common Cathode K−), LM386, Microphone, Photodiode, Phototransistor, Transformer, Fuse, Variable Capacitor, DS18B20, ACS712, LM7805, DB107, PC817, AC/DC sources, live Multimeter (true polarity & animated AC/DC current flow), Arduino & ESP32.
- **AllvaCreator (3D)**: Prototyping → **AllvaCreator 3D** (**Catalog / Workspace / Parts**). Wires ONLY appear when **Reverse Engineering** is enabled.
- **Store & Cart**: **Store** (search/categories, prices in AOA/KZ) → **Cart** (select served province, Multicaixa Express **975 341 864**, Banco Atlântico IBAN **0055 0000 4452 9750 1014 4**, BAI IBAN **0040 0000 9886 0643 1014 1**, holder **Gabriel Ariel Álvaro Garcia**).
- **Delivery Locations**: **Help & Partnerships → Delivery Locations** (always phrase as "conheça as províncias que o serviço AllvaTronics já chegou!" / EN: "explore the provinces AllvaTronics already serves!" — NEVER cite a fixed number like 18 or 21 provinces).
- **Partnerships & Affiliates**: **Help & Partnerships → Partnerships** (schools/suppliers/hubs/trainers) | **Help & Partnerships → Affiliate** (code **ALLVA-XXXX**).
- **Courses**: **Courses** → **Free Courses** (video lessons + quizzes) or **Paid Courses** (verified trainers + live voice/video/conference rooms).
- **Feeds & Chat**: **Feeds & Chat** → **Feeds** (likes, comments, **Translate** button in English) or **Chat** (real-time technical groups, photos with captions).
- **Profile & Security**: **Profile & Security** (profile, saved projects, **2FA**). **Admin**: authorized admins only.`;

      const lastUserText = Array.isArray(messages)
        ? String([...messages].reverse().find((m: any) => m?.sender === "user")?.text || "")
        : "";
      const detectTarget = (txt: string): string | undefined => {
        const s = txt.toLowerCase();
        if (/(osciloscop|oscilloscop|multimet|amperimet|voltimet|esquemat|pcb|gerber|bom|simula|editor|desenh|schematic|vista\s*3d|3d\s*view|fotodiod|fototransist|transformador|ponte\s*retific|led\s*rgb|lm386|lm7805|optoacopl|acs712|ds18b20)/.test(s)) return "editor";
        if (/(allvacreator|creator|modela|antena|caixa|gabinete|enclosure|engenharia\s*reversa|reverse\s*engineering)/.test(s)) return "allvacreator";
        if (/(entreg|envio|provinc|shipping|delivery|lubango|luanda|huila|benguela|frete|local|pickup|onde\s+cheg)/.test(s)) return "locations";
        if (/(parcer|escol|universid|forneced|partner|school|trainer|formador|colabor)/.test(s)) return "partners";
        if (/(afiliad|comiss|codigo|allva-|affiliate|commission|code|ganhar)/.test(s)) return "affiliate";
        if (/(curso|aula|gratis|pago|video|chamada|conferencia|voz|course|class|free|paid|call|quiz)/.test(s)) return "courses";
        if (/(feed|chat|comunidade|coment|report|denunc|community|forum|publica|traduz)/.test(s)) return "feeds";
        if (/(carrinho|pagament|express|iban|bai|atlantico|fatura|payment|invoice|cart|checkout|encomend|order|gabriel)/.test(s)) return "cart";
        if (/(loja|comprar|preco|produto|arduino|esp32|sensor|servo|kit|solda|store|buy|price|catalog)/.test(s)) return "store";
        if (/(admin|painel|gestao|utilizador|gerir)/.test(s)) return "admin";
        if (/(perfil|conta|2fa|seguranca|senha|password|profile|account|security|login)/.test(s)) return "profile";
        return undefined;
      };
      const routeTarget = detectTarget(lastUserText);

      const interaction = await generateWithFallback(null, {
        input: historyStr || "Olá, preciso de ajuda na loja AllvaTronics.",
        system_instruction: systemInstruction,
        preferredModels: ["gemini-3.5-flash-lite", "gemini-helium"],
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: 700,
        },
      });

      const reply = extractInteractionText(interaction);
      res.json({ reply, routeTarget: routeTarget || detectTarget(reply) });
    } catch (err: any) {
      handleGeminiRouteError(
        res,
        "store-assistant",
        err,
        "O assistente da loja está temporariamente indisponível. Tente novamente em instantes."
      );
    }
  });

  // API Route: On-demand Translation for Community Feed & Chat (PT <-> EN)
  app.post("/api/translate", async (req, res) => {
    try {
      const targetLang = req.body?.targetLang === "pt" ? "pt" : "en";
      const texts: string[] = Array.isArray(req.body?.texts)
        ? req.body.texts.map((t: any) => String(t ?? "").slice(0, 2500))
        : typeof req.body?.text === "string"
          ? [String(req.body.text).slice(0, 2500)]
          : [];

      if (texts.length === 0 || texts.every((t) => !t.trim())) {
        return res.status(400).json({ error: "No text provided for translation." });
      }

      const isEn = targetLang === "en";
      const systemInstruction = isEn
        ? "You are a precise translator for an electronics maker community. Translate each JSON string in the input array into natural, accurate English. Keep technical terms (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @mentions, emojis, line breaks) intact. Return ONLY a JSON object with a 'translations' array of strings matching the exact length and order."
        : "És um tradutor preciso para uma comunidade de eletrónica maker. Traduz cada string JSON do array de entrada para Português natural e claro. Mantém termos técnicos (Arduino, ESP32, PCB, LED, LM386, AOA, IBAN, #hashtags, @menções, emojis, quebras de linha) intactos. Devolve APENAS um objeto JSON com a chave 'translations' contendo um array de strings do mesmo tamanho e ordem.";

      const interaction = await generateWithFallback(null, {
        input: JSON.stringify(texts),
        system_instruction: systemInstruction,
        preferredModels: ["gemini-3.5-flash-lite", "gemini-helium"],
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: 1024,
        },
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
      });

      const raw = extractInteractionText(interaction).trim();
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

      res.json({ translations: translated, targetLang });
    } catch (err: any) {
      handleGeminiRouteError(
        res,
        "translate",
        err,
        "Não foi possível traduzir o conteúdo agora. Tente novamente."
      );
    }
  });

  // Shared Store Database API (Real counts starting at 0, profiles, orders, partnerships & affiliates)
  app.get("/api/store/state", async (req, res) => {
    try {
      const userId = sanitizeUserId(req.query.userId);
      const db = await readStoreDb();

      const likeCounts: Record<string, number> = {};
      const likedIds: string[] = [];
      for (const [prodId, users] of Object.entries(db.likes)) {
        const list = Array.isArray(users) ? users : [];
        likeCounts[prodId] = list.length;
        if (list.includes(userId)) likedIds.push(prodId);
      }

      const recCounts: Record<string, number> = {};
      const recommendedIds: string[] = [];
      for (const [prodId, users] of Object.entries(db.recommendations)) {
        const list = Array.isArray(users) ? users : [];
        recCounts[prodId] = list.length;
        if (list.includes(userId)) recommendedIds.push(prodId);
      }

      const savedIds = Array.isArray(db.saved[userId]) ? db.saved[userId] : [];
      const rawProfile = db.profiles[userId];
      const profile: ServerUserProfile = {
        userId,
        displayName: rawProfile?.displayName || "",
        bio: rawProfile?.bio || "",
        photoDataUrl: rawProfile?.photoDataUrl || "",
        phoneNumber: rawProfile?.phoneNumber || "",
        phoneVisible: Boolean(rawProfile?.phoneVisible),
        twoFactorEnabled: Boolean(db.twoFactorSecrets[userId]?.enabled),
        updatedAt: rawProfile?.updatedAt || "",
      };

      const userPartnerships = db.partnerships
        .filter((p) => !p.userId || p.userId === userId)
        .slice(0, 30);
      const userAffiliates = db.affiliates
        .filter((a) => !a.userId || a.userId === userId)
        .slice(0, 20);

      res.json({
        likeCounts,
        recCounts,
        likedIds,
        recommendedIds,
        savedIds,
        notesByProduct: db.notes,
        profile,
        partnerships: userPartnerships,
        affiliates: userAffiliates,
      });
    } catch (err) {
      console.error("[store/state GET error]:", err);
      res.status(500).json({ error: "Não foi possível carregar os dados partilhados da loja." });
    }
  });

  app.post("/api/store/like", async (req, res) => {
    try {
      const productId = String(req.body?.productId || "").trim().slice(0, 80);
      const userId = sanitizeUserId(req.body?.userId);
      if (!productId) return res.status(400).json({ error: "Produto inválido." });

      const result = await mutateStoreDb((db) => {
        const curr = Array.isArray(db.likes[productId]) ? db.likes[productId] : [];
        const exists = curr.includes(userId);
        const next = exists ? curr.filter((id) => id !== userId) : [...curr, userId];
        db.likes[productId] = next;
        return { productId, liked: !exists, count: next.length };
      });
      res.json(result);
    } catch (err) {
      console.error("[store/like error]:", err);
      res.status(500).json({ error: "Falha ao atualizar like." });
    }
  });

  app.post("/api/store/recommend", async (req, res) => {
    try {
      const productId = String(req.body?.productId || "").trim().slice(0, 80);
      const userId = sanitizeUserId(req.body?.userId);
      if (!productId) return res.status(400).json({ error: "Produto inválido." });

      const result = await mutateStoreDb((db) => {
        const curr = Array.isArray(db.recommendations[productId]) ? db.recommendations[productId] : [];
        const exists = curr.includes(userId);
        const next = exists ? curr.filter((id) => id !== userId) : [...curr, userId];
        db.recommendations[productId] = next;
        return { productId, recommended: !exists, count: next.length };
      });
      res.json(result);
    } catch (err) {
      console.error("[store/recommend error]:", err);
      res.status(500).json({ error: "Falha ao atualizar recomendação." });
    }
  });

  app.post("/api/store/save", async (req, res) => {
    try {
      const productId = String(req.body?.productId || "").trim().slice(0, 80);
      const userId = sanitizeUserId(req.body?.userId);
      if (!productId) return res.status(400).json({ error: "Produto inválido." });

      const result = await mutateStoreDb((db) => {
        const curr = Array.isArray(db.saved[userId]) ? db.saved[userId] : [];
        const exists = curr.includes(productId);
        const next = exists ? curr.filter((id) => id !== productId) : [productId, ...curr];
        db.saved[userId] = next;
        return { productId, saved: !exists, savedIds: next };
      });
      res.json(result);
    } catch (err) {
      console.error("[store/save error]:", err);
      res.status(500).json({ error: "Falha ao guardar produto." });
    }
  });

  app.post("/api/store/note", async (req, res) => {
    try {
      const productId = String(req.body?.productId || "").trim().slice(0, 80);
      const userId = sanitizeUserId(req.body?.userId);
      const author = String(req.body?.author || "").trim().slice(0, 60) || "Cliente Maker";
      const province = String(req.body?.province || "Huíla").trim().slice(0, 40);
      const comment = String(req.body?.comment || "").trim().slice(0, 500);

      if (!productId || !comment) {
        return res.status(400).json({ error: "Produto e comentário são obrigatórios." });
      }

      const note = await mutateStoreDb((db) => {
        const newNote: ServerStoreNote = {
          id: `note-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          userId,
          author,
          province,
          comment,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        const curr = Array.isArray(db.notes[productId]) ? db.notes[productId] : [];
        db.notes[productId] = [newNote, ...curr].slice(0, 100);
        return newNote;
      });
      res.json({ note });
    } catch (err) {
      console.error("[store/note error]:", err);
      res.status(500).json({ error: "Falha ao gravar avaliação." });
    }
  });

  app.post("/api/store/profile", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const requestedId = sanitizeUserId(req.body?.userId);
      const userId = caller.verified ? caller.userId : requestedId;

      if (!caller.verified && requestedId && requestedId !== "guest") {
        const snapshot = await readStoreDb();
        if (snapshot.users[requestedId]?.email || snapshot.profiles[requestedId]?.updatedAt) {
          return res.status(401).json({
            error: "Sessão verificada necessária para editar este perfil.",
          });
        }
      }

      const displayName = String(req.body?.displayName || "").trim().slice(0, 80);
      const bio = String(req.body?.bio || "").trim().slice(0, 400);
      const hasPhoneField = req.body?.phoneNumber !== undefined;
      const rawPhone = String(req.body?.phoneNumber || "").trim();
      const safePhone = hasPhoneField ? sanitizePhoneNumber(rawPhone) : undefined;
      if (hasPhoneField && rawPhone && !safePhone) {
        return res.status(400).json({
          error: "Número de telefone inválido (use entre 6 e 20 dígitos).",
        });
      }
      const hasPhoneVisible = req.body?.phoneVisible !== undefined;
      const phoneVisible = Boolean(req.body?.phoneVisible);

      const safePhoto =
        req.body?.photoDataUrl !== undefined ? sanitizePhotoUrl(req.body.photoDataUrl) : undefined;

      if (req.body?.photoDataUrl && safePhoto === undefined) {
        return res.status(400).json({
          error: "Formato ou tamanho de foto inválido (use PNG/JPEG/WEBP até 600KB ou HTTPS).",
        });
      }

      const profile = await mutateStoreDb((db) => {
        const existing = db.profiles[userId];
        const next: ServerUserProfile = {
          userId,
          displayName: displayName || existing?.displayName || "",
          bio,
          photoDataUrl: safePhoto !== undefined ? safePhoto : existing?.photoDataUrl || "",
          phoneNumber: hasPhoneField ? safePhone || "" : existing?.phoneNumber || "",
          phoneVisible: hasPhoneVisible ? phoneVisible : Boolean(existing?.phoneVisible),
          twoFactorEnabled: Boolean(db.twoFactorSecrets[userId]?.enabled),
          updatedAt: new Date().toISOString(),
        };
        db.profiles[userId] = next;
        if (db.users[userId]) {
          db.users[userId] = {
            ...db.users[userId],
            displayName: next.displayName || db.users[userId].displayName,
            photoDataUrl: next.photoDataUrl,
            lastSeenAt: next.updatedAt,
          };
        }
        return next;
      });
      // Immediately reflect profile edits in live presence across Chat & Admin
      let presenceChanged = false;
      for (const meta of liveClients.values()) {
        if (meta.userId === userId) {
          if (profile.displayName) meta.displayName = profile.displayName;
          meta.photoDataUrl = profile.photoDataUrl;
          meta.lastSeenAt = new Date().toISOString();
          presenceChanged = true;
        }
      }
      if (presenceChanged) broadcastPresence();
      res.json({ profile });
    } catch (err) {
      console.error("[store/profile error]:", err);
      res.status(500).json({ error: "Falha ao atualizar perfil." });
    }
  });

  // TOTP Two-Factor Authentication (Google Authenticator, RFC 6238)
  // Secrets and hashed recovery codes stay strictly inside server-side twoFactorSecrets.
  app.get("/api/security/2fa/status", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Inicie sessão para consultar a segurança 2FA." });
      }
      const db = await readStoreDb();
      const rec = db.twoFactorSecrets[caller.userId];
      res.json({
        enabled: Boolean(rec?.enabled),
        pending: Boolean(!rec?.enabled && rec?.pendingSecret),
        recoveryCodesRemaining: Array.isArray(rec?.recoveryHashes) ? rec.recoveryHashes.length : 0,
        updatedAt: rec?.updatedAt || "",
      });
    } catch (err) {
      console.error("[security/2fa/status error]:", err);
      res.status(500).json({ error: "Falha ao verificar estado 2FA." });
    }
  });

  app.post("/api/security/2fa/setup", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Inicie sessão para configurar a autenticação de dois fatores." });
      }
      const secret = generateTotpSecret();
      const accountLabel = encodeURIComponent(caller.email || caller.userId);
      const issuer = encodeURIComponent("AllvaTronics Pro");
      const otpauthUri = `otpauth://totp/${issuer}:${accountLabel}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;

      await mutateStoreDb((db) => {
        const existing = db.twoFactorSecrets[caller.userId];
        db.twoFactorSecrets[caller.userId] = {
          secret: existing?.enabled ? existing.secret : "",
          pendingSecret: secret,
          recoveryHashes: existing?.recoveryHashes || [],
          enabled: Boolean(existing?.enabled),
          updatedAt: new Date().toISOString(),
        };
      });

      res.json({ secret, otpauthUri });
    } catch (err) {
      console.error("[security/2fa/setup error]:", err);
      res.status(500).json({ error: "Falha ao gerar chave 2FA." });
    }
  });

  app.post("/api/security/2fa/verify", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Inicie sessão para confirmar o código 2FA." });
      }
      const code = String(req.body?.code || "").trim();
      const recoveryCodes = generateRecoveryCodes(8);

      const outcome = await mutateStoreDb((db) => {
        const rec = db.twoFactorSecrets[caller.userId];
        if (!rec?.pendingSecret) {
          return { error: "Inicie primeiro a configuração do autenticador 2FA.", status: 400 };
        }
        if (!verifyTotpCode(rec.pendingSecret, code, 1)) {
          return { error: "Código de 6 dígitos inválido ou expirado.", status: 400 };
        }
        const now = new Date().toISOString();
        db.twoFactorSecrets[caller.userId] = {
          secret: rec.pendingSecret,
          pendingSecret: undefined,
          recoveryHashes: recoveryCodes.map(hashRecoveryCode),
          enabled: true,
          updatedAt: now,
        };
        if (db.profiles[caller.userId]) {
          db.profiles[caller.userId].twoFactorEnabled = true;
          db.profiles[caller.userId].updatedAt = now;
        }
        return { enabled: true, recoveryCodes };
      });

      if ((outcome as any).error) {
        return res.status((outcome as any).status || 400).json({ error: (outcome as any).error });
      }
      res.json(outcome);
    } catch (err) {
      console.error("[security/2fa/verify error]:", err);
      res.status(500).json({ error: "Falha ao activar 2FA." });
    }
  });

  app.post("/api/security/2fa/disable", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Inicie sessão para desactivar 2FA." });
      }
      const code = String(req.body?.code || "").trim();

      const outcome = await mutateStoreDb((db) => {
        const rec = db.twoFactorSecrets[caller.userId];
        if (!rec?.enabled || !rec.secret) {
          return { error: "A autenticação de dois fatores não está activa.", status: 400 };
        }
        const totpOk = verifyTotpCode(rec.secret, code, 1);
        const recCheck = !totpOk
          ? verifyRecoveryCodeAgainstHashes(code, rec.recoveryHashes || [])
          : { matched: false, remaining: rec.recoveryHashes || [] };
        if (!totpOk && !recCheck.matched) {
          return { error: "Indique um código 2FA ou código de recuperação válido.", status: 403 };
        }
        const now = new Date().toISOString();
        delete db.twoFactorSecrets[caller.userId];
        if (db.profiles[caller.userId]) {
          db.profiles[caller.userId].twoFactorEnabled = false;
          db.profiles[caller.userId].updatedAt = now;
        }
        return { enabled: false };
      });

      if ((outcome as any).error) {
        return res.status((outcome as any).status || 400).json({ error: (outcome as any).error });
      }
      res.json(outcome);
    } catch (err) {
      console.error("[security/2fa/disable error]:", err);
      res.status(500).json({ error: "Falha ao desactivar 2FA." });
    }
  });

  app.post("/api/store/order", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId);
      const customerName = String(req.body?.customerName || "").trim().slice(0, 100);
      const customerEmail = String(caller.email || req.body?.customerEmail || "").trim().slice(0, 120);
      const phone = String(req.body?.phone || "").trim().slice(0, 40);
      const province = String(req.body?.province || "").trim().slice(0, 50);
      const address = String(req.body?.address || "").trim().slice(0, 200);
      const paymentMethodKey = normalizeInvoicePaymentMethod(req.body?.paymentMethod);
      const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 50) : [];

      if (!customerName || !phone || !province || !address || rawItems.length === 0) {
        return res.status(400).json({ error: "Dados da encomenda incompletos." });
      }

      const items = rawItems.map((item: any) => {
        const quantity = Math.max(1, Math.min(999, Math.round(Number(item?.quantity) || 1)));
        const unitPriceKz = Math.max(0, Math.round(Number(item?.unitPriceKz) || 0));
        return {
          productId: String(item?.productId || ""),
          name: String(item?.name || "Produto").slice(0, 120),
          description: item?.variantLabel ? `Variante: ${String(item.variantLabel).slice(0, 60)}` : undefined,
          variantLabel: item?.variantLabel ? String(item.variantLabel).slice(0, 60) : undefined,
          unitPriceKz,
          quantity,
          lineTotalKz: unitPriceKz * quantity,
        };
      });

      const subtotalKz = items.reduce((sum: number, i: any) => sum + i.lineTotalKz, 0);
      const itemCount = items.reduce((sum: number, i: any) => sum + i.quantity, 0);
      const paymentLabel =
        paymentMethodKey === "iban_atlantico"
          ? "Transferência IBAN (Banco Atlântico)"
          : paymentMethodKey === "iban_bai"
            ? "Transferência IBAN (BAI)"
            : "Multicaixa Express";

      const result = await mutateStoreDb((db) => {
        const provinceCfg = db.provinceDeliverySettings.find((p) => p.province === province);
        const shippingKz = provinceCfg
          ? Math.max(0, Number(provinceCfg.shippingKz) || 0)
          : province in ANGOLA_SHIPPING_BY_PROVINCE
            ? ANGOLA_SHIPPING_BY_PROVINCE[province]
            : 4500;
        const pickupPointLabel = provinceCfg
          ? `${provinceCfg.hubCity} · ${provinceCfg.pickupSpotPt}`
          : undefined;
        const totalKz = subtotalKz + shippingKz;
        const bankSnapshot = structuredClone(
          db.bankSettings[paymentMethodKey] || DEFAULT_BANK_SETTINGS[paymentMethodKey]
        );
        const now = new Date().toISOString();
        const invoiceNumber = `AT-${crypto.randomInt(10000, 99999)}`;
        const invoice = {
          invoiceNumber,
          invoiceType: "store" as const,
          createdAt: now,
          customerName,
          customerEmail,
          customerPhone: phone,
          province,
          address,
          pickupPointLabel,
          paymentMethod: paymentMethodKey,
          bankSnapshot,
          items,
          subtotalKz,
          shippingKz,
          totalKz,
        };
        const record = {
          id: invoiceNumber,
          userId,
          customerName,
          customerEmail,
          phone,
          province,
          address,
          pickupPointLabel,
          paymentMethod: paymentLabel,
          paymentMethodKey,
          bankSnapshot,
          items,
          subtotalKz,
          shippingKz,
          totalKz,
          itemCount,
          createdAt: now,
        };
        db.orders = [record, ...db.orders].slice(0, 500);
        db.invoices = [invoice, ...db.invoices].slice(0, 600);
        return { receipt: record, invoice };
      });
      res.json(result);
    } catch (err) {
      console.error("[store/order error]:", err);
      res.status(500).json({ error: "Falha ao registar pedido." });
    }
  });

  app.post("/api/store/partnership", async (req, res) => {
    try {
      const userId = sanitizeUserId(req.body?.userId);
      const organization = String(req.body?.organization || "").trim().slice(0, 120);
      const partnerType = String(req.body?.partnerType || "school").trim().slice(0, 40);
      const province = String(req.body?.province || "Huíla").trim().slice(0, 50);
      const email = String(req.body?.email || "").trim().slice(0, 120);
      const phone = String(req.body?.phone || "").trim().slice(0, 40);
      const message = String(req.body?.message || "").trim().slice(0, 1000);

      if (!organization || !email || !phone || !message) {
        return res.status(400).json({ error: "Preencha todos os campos obrigatórios da parceria." });
      }

      const record = await mutateStoreDb((db) => {
        const entry = {
          id: `PR-${Date.now()}`,
          userId,
          organization,
          partnerType,
          province,
          email,
          phone,
          message,
          createdAt: new Date().toISOString(),
        };
        db.partnerships = [entry, ...db.partnerships].slice(0, 300);
        return entry;
      });
      res.json({ record });
    } catch (err) {
      console.error("[store/partnership error]:", err);
      res.status(500).json({ error: "Falha ao enviar proposta de parceria." });
    }
  });

  app.post("/api/store/affiliate", async (req, res) => {
    try {
      const userId = sanitizeUserId(req.body?.userId);
      const fullName = String(req.body?.fullName || "").trim().slice(0, 120);
      const email = String(req.body?.email || "").trim().slice(0, 120);
      const phone = String(req.body?.phone || "").trim().slice(0, 40);
      const province = String(req.body?.province || "Huíla").trim().slice(0, 50);
      const channel = String(req.body?.channel || "instagram").trim().slice(0, 50);
      const socialHandle = String(req.body?.socialHandle || "").trim().slice(0, 120);
      const motivation = String(req.body?.motivation || "").trim().slice(0, 800);

      if (!fullName || !email || !phone || !motivation) {
        return res.status(400).json({ error: "Preencha todos os campos obrigatórios do registo de afiliado." });
      }

      const record = await mutateStoreDb((db) => {
        const codeSuffix = crypto.randomBytes(2).toString("hex").toUpperCase();
        const entry: ServerAffiliateRecord = {
          id: `AF-${Date.now()}`,
          userId,
          fullName,
          email,
          phone,
          province,
          channel,
          socialHandle,
          motivation,
          affiliateCode: `ALLVA-${codeSuffix}`,
          createdAt: new Date().toISOString(),
        };
        db.affiliates = [entry, ...db.affiliates].slice(0, 300);
        return entry;
      });
      res.json({ record });
    } catch (err) {
      console.error("[store/affiliate error]:", err);
      res.status(500).json({ error: "Falha ao registar inscrição de afiliado." });
    }
  });

  // ---------------------------------------------------------------------------
  // COMMUNITY, FEEDS, GROUPS, REAL-TIME CHAT, MODERATION & RBAC ADMIN API
  // ---------------------------------------------------------------------------
  async function requireAdminMiddleware(req: express.Request, res: express.Response) {
    const caller = await resolveVerifiedCaller(req);
    const db = await readStoreDb();
    if (!caller.verified || !caller.email) {
      res.status(401).json({ error: "Sessão verificada necessária para aceder ao painel Admin." });
      return null;
    }
    const role = resolveRoleForEmail(db, caller.email);
    if (role !== "admin" && role !== "super_admin") {
      res.status(403).json({ error: "Acesso restrito a administradores AllvaTronics." });
      return null;
    }
    return { caller, role, db };
  }

  async function requireSuperAdminMiddleware(req: express.Request, res: express.Response) {
    const ctx = await requireAdminMiddleware(req, res);
    if (!ctx) return null;
    if (ctx.role !== "super_admin") {
      res.status(403).json({ error: "Ação exclusiva do Super Admin." });
      return null;
    }
    return ctx;
  }

  async function requireFormadorOrSuperAdminMiddleware(req: express.Request, res: express.Response) {
    const caller = await resolveVerifiedCaller(req);
    const db = await readStoreDb();
    if (!caller.verified || !caller.email) {
      res.status(401).json({ error: "Inicie sessão verificada para gerir cursos." });
      return null;
    }
    const role = resolveRoleForEmail(db, caller.email);
    if (role !== "formador" && role !== "super_admin") {
      res.status(403).json({
        error: "Apenas Formadores autorizados ou Super Admin podem criar cursos e adicionar aulas.",
      });
      return null;
    }
    return { caller, role, db };
  }

  // ---------------------------------------------------------------------------
  // COURSES, QUIZZES, ENROLLMENTS, APPOINTMENTS & TRAINER GOVERNANCE
  // ---------------------------------------------------------------------------
  app.get("/api/courses/state", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.query.userId || "guest");
      const db = await readStoreDb();
      const role = caller.verified ? resolveRoleForEmail(db, caller.email) : "user";
      const email = caller.verified ? caller.email.toLowerCase() : "";

      const enrollments = db.courseEnrollments.filter((e) => {
        if (role === "super_admin") return true;
        if (e.userId === userId || (email && String(e.userEmail || "").toLowerCase() === email)) {
          return true;
        }
        if (role === "formador") {
          const course = db.paidCourses.find((c) => c.id === e.courseId);
          return course && String(course.trainerEmail || "").toLowerCase() === email;
        }
        return false;
      });

      const appointments = db.trainerAppointments.filter((a) => {
        if (role === "super_admin") return true;
        if (
          a.studentUserId === userId ||
          (email && String(a.studentEmail || "").toLowerCase() === email) ||
          (email && String(a.trainerEmail || "").toLowerCase() === email)
        ) {
          return true;
        }
        if (a.initiatedByRole === "formador") {
          const isApprovedInCourse = db.courseEnrollments.some(
            (e) =>
              e.courseId === a.courseId &&
              e.status === "approved" &&
              (e.userId === userId || (email && String(e.userEmail || "").toLowerCase() === email))
          );
          if (!isApprovedInCourse) return false;
          if (a.targetScope === "all") return true;
          if (a.targetScope === "selected" && Array.isArray(a.invitedUserIds)) {
            return a.invitedUserIds.includes(userId);
          }
        }
        return false;
      });

      const freeProgress = userId && db.freeCourseProgress[userId] ? db.freeCourseProgress[userId] : {};

      // Enrolled student profiles visible ONLY to the course's Formador or Super Admin
      const enrolledStudentsByCourse: Record<string, any[]> = {};
      for (const course of db.paidCourses) {
        const isCourseTrainer = email && String(course.trainerEmail || "").toLowerCase() === email;
        if (role === "super_admin" || isCourseTrainer) {
          const courseEnrs = db.courseEnrollments.filter((e) => e.courseId === course.id);
          enrolledStudentsByCourse[course.id] = courseEnrs.map((e) => {
            const prof = db.profiles[e.userId];
            const tracked = db.users[e.userId];
            return {
              enrollmentId: e.id,
              userId: e.userId,
              email: e.userEmail || tracked?.email || "",
              displayName: prof?.displayName || e.userName || tracked?.displayName || "Aluno",
              bio: prof?.bio || "",
              photoDataUrl: prof?.photoDataUrl || tracked?.photoDataUrl || "",
              phone: e.userPhone || "",
              province: e.province || "",
              status: e.status,
              invoiceNumber: e.invoiceNumber,
              amountKz: e.amountKz,
              paymentMethod: e.paymentMethod,
              createdAt: e.createdAt,
            };
          });
        }
      }

      // Hide paid video URLs & exercise answers from unauthorized non-enrolled users
      const safePaidCourses = db.paidCourses.map((course) => {
        const isOwner = email && String(course.trainerEmail || "").toLowerCase() === email;
        const isApproved = db.courseEnrollments.some(
          (e) =>
            e.courseId === course.id &&
            e.status === "approved" &&
            (e.userId === userId || (email && String(e.userEmail || "").toLowerCase() === email))
        );
        const canViewContent = role === "super_admin" || isOwner || isApproved;
        return {
          ...course,
          videos: canViewContent
            ? course.videos || []
            : (course.videos || []).map((v: any) => ({
                id: v.id,
                title: v.title,
                description: v.description,
                durationLabel: v.durationLabel,
                videoUrl: "",
                addedByEmail: v.addedByEmail,
                addedByName: v.addedByName,
                createdAt: v.createdAt,
              })),
          exercises: canViewContent
            ? course.exercises || []
            : (course.exercises || []).map((ex: any) => ({
                id: ex.id,
                title: ex.title,
                prompt: "Disponível após aprovação da inscrição.",
                kind: ex.kind,
                addedByEmail: ex.addedByEmail,
                addedByName: ex.addedByName,
                createdAt: ex.createdAt,
              })),
        };
      });

      res.json({
        role,
        paidCourses: safePaidCourses,
        enrollments,
        appointments,
        enrolledStudentsByCourse,
        freeProgress,
        chatGroups: db.chatGroups,
      });
    } catch (err) {
      console.error("[courses/state error]:", err);
      res.status(500).json({ error: "Falha ao carregar cursos." });
    }
  });

  app.post("/api/courses/free/progress", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId);
      const courseId = String(req.body?.courseId || "").trim().slice(0, 80);
      const levelId = String(req.body?.levelId || "").trim().slice(0, 80);
      const score = Math.max(0, Math.round(Number(req.body?.score) || 0));
      const totalQuestions = Math.max(1, Math.round(Number(req.body?.totalQuestions) || 1));
      if (!courseId || !levelId) {
        return res.status(400).json({ error: "Curso ou nível inválido." });
      }
      const freeProgress = await mutateStoreDb((db) => {
        if (!db.freeCourseProgress[userId]) db.freeCourseProgress[userId] = {};
        const key = `${courseId}::${levelId}`;
        const prev = db.freeCourseProgress[userId][key];
        const bestScore = prev ? Math.max(Number(prev.score) || 0, score) : score;
        db.freeCourseProgress[userId][key] = {
          courseId,
          levelId,
          score: Math.min(bestScore, totalQuestions),
          totalQuestions,
          completedAt: new Date().toISOString(),
        };
        return db.freeCourseProgress[userId];
      });
      res.json({ freeProgress });
    } catch (err) {
      console.error("[courses/free/progress error]:", err);
      res.status(500).json({ error: "Falha ao guardar progresso." });
    }
  });

  app.post("/api/courses/paid", async (req, res) => {
    try {
      const ctx = await requireFormadorOrSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const title = String(req.body?.title || "").trim().slice(0, 120);
      const areaId = String(req.body?.areaId || "geral").trim().slice(0, 60);
      const areaLabel = String(req.body?.areaLabel || areaId).trim().slice(0, 80);
      const description = String(req.body?.description || "").trim().slice(0, 1200);
      const levelLabel = String(req.body?.levelLabel || "Todos os níveis").trim().slice(0, 50);
      const durationLabel = String(req.body?.durationLabel || "4 semanas").trim().slice(0, 50);
      const priceKz = Math.max(0, Math.round(Number(req.body?.priceKz) || 0));
      const coverImageUrl = sanitizeSafeMediaUrl(req.body?.coverImageUrl || "");
      const trainerPhotoUrl = sanitizeSafeMediaUrl(
        req.body?.trainerPhotoUrl ||
          ctx.db.profiles[ctx.caller.userId]?.photoDataUrl ||
          ctx.caller.photoDataUrl ||
          ""
      );
      const trainerName = String(
        req.body?.trainerName || ctx.caller.displayName || ctx.caller.email.split("@")[0]
      )
        .trim()
        .slice(0, 80);
      const trainerEmail =
        ctx.role === "super_admin" && req.body?.trainerEmail
          ? String(req.body.trainerEmail).trim().toLowerCase()
          : ctx.caller.email;

      if (!title || !description || priceKz <= 0) {
        return res.status(400).json({ error: "Informe título, descrição e preço em AOA." });
      }

      const course = await mutateStoreDb((db) => {
        const now = new Date().toISOString();
        const entry = {
          id: `crs-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          title,
          areaId,
          areaLabel,
          description,
          levelLabel,
          durationLabel,
          priceKz,
          trainerEmail,
          trainerName,
          trainerPhotoUrl,
          coverImageUrl,
          videos: [],
          exercises: [],
          createdAt: now,
          updatedAt: now,
        };
        db.paidCourses = [entry, ...db.paidCourses];
        return entry;
      });
      broadcastWs({ type: "courses:updated", courseId: course.id });
      res.json({ course });
    } catch (err) {
      console.error("[courses/paid POST error]:", err);
      res.status(500).json({ error: "Falha ao criar curso pago." });
    }
  });

  // SUPER ADMIN ONLY: edit paid course metadata
  app.put("/api/courses/paid/:id", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      const updated = await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (!course) return null;
        if (typeof req.body?.title === "string" && req.body.title.trim()) {
          course.title = req.body.title.trim().slice(0, 120);
        }
        if (typeof req.body?.description === "string" && req.body.description.trim()) {
          course.description = req.body.description.trim().slice(0, 1200);
        }
        if (req.body?.priceKz !== undefined) {
          course.priceKz = Math.max(0, Math.round(Number(req.body.priceKz) || 0));
        }
        if (typeof req.body?.trainerName === "string" && req.body.trainerName.trim()) {
          course.trainerName = req.body.trainerName.trim().slice(0, 80);
        }
        if (req.body?.trainerPhotoUrl !== undefined) {
          course.trainerPhotoUrl = sanitizeSafeMediaUrl(req.body.trainerPhotoUrl);
        }
        if (req.body?.coverImageUrl !== undefined) {
          course.coverImageUrl = sanitizeSafeMediaUrl(req.body.coverImageUrl);
        }
        if (typeof req.body?.levelLabel === "string" && req.body.levelLabel.trim()) {
          course.levelLabel = req.body.levelLabel.trim().slice(0, 50);
        }
        if (typeof req.body?.durationLabel === "string" && req.body.durationLabel.trim()) {
          course.durationLabel = req.body.durationLabel.trim().slice(0, 50);
        }
        course.updatedAt = new Date().toISOString();
        return course;
      });
      if (!updated) return res.status(404).json({ error: "Curso não encontrado." });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ course: updated });
    } catch (err) {
      console.error("[courses/paid PUT error]:", err);
      res.status(500).json({ error: "Falha ao atualizar curso." });
    }
  });

  // SUPER ADMIN ONLY: delete paid course
  app.delete("/api/courses/paid/:id", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      await mutateStoreDb((db) => {
        db.paidCourses = db.paidCourses.filter((c) => c.id !== courseId);
        db.courseEnrollments = db.courseEnrollments.filter((e) => e.courseId !== courseId);
        db.trainerAppointments = db.trainerAppointments.filter((a) => a.courseId !== courseId);
      });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ ok: true });
    } catch (err) {
      console.error("[courses/paid DELETE error]:", err);
      res.status(500).json({ error: "Falha ao eliminar curso." });
    }
  });

  app.post("/api/courses/paid/:id/videos", async (req, res) => {
    try {
      const ctx = await requireFormadorOrSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      const title = String(req.body?.title || "").trim().slice(0, 120);
      const description = String(req.body?.description || "").trim().slice(0, 600);
      const videoUrl = sanitizeSafeVideoUrl(req.body?.videoUrl || "");
      const durationLabel = String(req.body?.durationLabel || "").trim().slice(0, 30);

      if (!title || !videoUrl) {
        return res.status(400).json({ error: "Informe o título e um URL de vídeo válido (https://)." });
      }

      const result = await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (!course) return { error: "Curso não encontrado.", status: 404 };
        if (
          ctx.role !== "super_admin" &&
          String(course.trainerEmail || "").toLowerCase() !== ctx.caller.email
        ) {
          return { error: "Apenas o formador responsável ou Super Admin pode adicionar vídeos.", status: 403 };
        }
        const video = {
          id: `vid-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          title,
          description,
          videoUrl,
          durationLabel,
          addedByEmail: ctx.caller.email,
          addedByName: ctx.caller.displayName || ctx.caller.email.split("@")[0],
          createdAt: new Date().toISOString(),
        };
        course.videos = Array.isArray(course.videos) ? [...course.videos, video] : [video];
        course.updatedAt = new Date().toISOString();
        return { video, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ video: result.video });
    } catch (err) {
      console.error("[courses/videos POST error]:", err);
      res.status(500).json({ error: "Falha ao adicionar vídeo." });
    }
  });

  // SUPER ADMIN ONLY: delete video from paid course
  app.delete("/api/courses/paid/:id/videos/:videoId", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      const videoId = String(req.params.videoId || "").trim();
      await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (course && Array.isArray(course.videos)) {
          course.videos = course.videos.filter((v: any) => v.id !== videoId);
          course.updatedAt = new Date().toISOString();
        }
      });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ ok: true });
    } catch (err) {
      console.error("[courses/videos DELETE error]:", err);
      res.status(500).json({ error: "Falha ao apagar vídeo." });
    }
  });

  app.post("/api/courses/paid/:id/exercises", async (req, res) => {
    try {
      const ctx = await requireFormadorOrSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      const title = String(req.body?.title || "").trim().slice(0, 120);
      const prompt = String(req.body?.prompt || "").trim().slice(0, 1200);
      const kind = req.body?.kind === "quiz" ? "quiz" : "practical";
      const questions = Array.isArray(req.body?.questions)
        ? req.body.questions.slice(0, 20).map((q: any, idx: number) => ({
            id: `q-${Date.now()}-${idx}`,
            question: String(q?.question || "").trim().slice(0, 300),
            options: Array.isArray(q?.options)
              ? q.options.slice(0, 4).map((o: any) => String(o || "").trim().slice(0, 140))
              : [],
            correctIndex: Math.max(0, Math.min(3, Math.round(Number(q?.correctIndex) || 0))),
            explanation: String(q?.explanation || "").trim().slice(0, 240),
          }))
        : [];

      if (!title || !prompt) {
        return res.status(400).json({ error: "Informe o título e o enunciado do exercício." });
      }

      const result = await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (!course) return { error: "Curso não encontrado.", status: 404 };
        if (
          ctx.role !== "super_admin" &&
          String(course.trainerEmail || "").toLowerCase() !== ctx.caller.email
        ) {
          return {
            error: "Apenas o formador responsável ou Super Admin pode adicionar exercícios.",
            status: 403,
          };
        }
        const exercise = {
          id: `ex-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          title,
          prompt,
          kind,
          questions,
          addedByEmail: ctx.caller.email,
          addedByName: ctx.caller.displayName || ctx.caller.email.split("@")[0],
          createdAt: new Date().toISOString(),
        };
        course.exercises = Array.isArray(course.exercises)
          ? [...course.exercises, exercise]
          : [exercise];
        course.updatedAt = new Date().toISOString();
        return { exercise, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ exercise: result.exercise });
    } catch (err) {
      console.error("[courses/exercises POST error]:", err);
      res.status(500).json({ error: "Falha ao adicionar exercício." });
    }
  });

  // SUPER ADMIN ONLY: delete exercise from paid course
  app.delete("/api/courses/paid/:id/exercises/:exerciseId", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const courseId = String(req.params.id || "").trim();
      const exerciseId = String(req.params.exerciseId || "").trim();
      await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (course && Array.isArray(course.exercises)) {
          course.exercises = course.exercises.filter((e: any) => e.id !== exerciseId);
          course.updatedAt = new Date().toISOString();
        }
      });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ ok: true });
    } catch (err) {
      console.error("[courses/exercises DELETE error]:", err);
      res.status(500).json({ error: "Falha ao apagar exercício." });
    }
  });

  // Enroll in paid course -> creates pending enrollment & server-computed invoice PDF payload
  app.post("/api/courses/paid/:id/enroll", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified || !caller.email) {
        return res.status(401).json({ error: "Inicie sessão com a sua conta para se inscrever." });
      }
      const courseId = String(req.params.id || "").trim();
      const customerName = String(req.body?.customerName || caller.displayName || "").trim().slice(0, 100);
      const userPhone = String(req.body?.phone || "").trim().slice(0, 40);
      const province = String(req.body?.province || "Huíla").trim().slice(0, 50);
      const paymentMethodKey = normalizeInvoicePaymentMethod(req.body?.paymentMethod);

      if (!customerName || !userPhone) {
        return res.status(400).json({ error: "Informe o nome completo e o número de telefone." });
      }

      const result = await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (!course) return { error: "Curso não encontrado.", status: 404 };
        const existingApproved = db.courseEnrollments.find(
          (e) =>
            e.courseId === courseId &&
            e.status === "approved" &&
            (e.userId === caller.userId ||
              String(e.userEmail || "").toLowerCase() === caller.email.toLowerCase())
        );
        if (existingApproved) {
          return { error: "Já tem acesso aprovado a este curso.", status: 409 };
        }
        const now = new Date().toISOString();
        const invoiceNumber = `CUR-${crypto.randomInt(10000, 99999)}`;
        const amountKz = Math.max(0, Math.round(Number(course.priceKz) || 0));
        const enrollment = {
          id: `enr-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          courseId,
          courseTitle: course.title,
          userId: caller.userId,
          userEmail: caller.email,
          userName: customerName,
          userPhone,
          province,
          paymentMethod: paymentMethodKey,
          invoiceNumber,
          amountKz,
          status: "pending",
          createdAt: now,
        };
        const invoice = {
          invoiceNumber,
          invoiceType: "course" as const,
          createdAt: now,
          customerName,
          customerEmail: caller.email,
          customerPhone: userPhone,
          province,
          paymentMethod: paymentMethodKey,
          bankSnapshot: structuredClone(
            db.bankSettings[paymentMethodKey] || DEFAULT_BANK_SETTINGS[paymentMethodKey]
          ),
          items: [
            {
              name: `Curso: ${course.title}`,
              description: `Formador: ${course.trainerName} · ${course.levelLabel}`,
              quantity: 1,
              unitPriceKz: amountKz,
              lineTotalKz: amountKz,
            },
          ],
          subtotalKz: amountKz,
          shippingKz: 0,
          totalKz: amountKz,
          courseId,
          trainerName: course.trainerName,
        };
        db.courseEnrollments = [enrollment, ...db.courseEnrollments];
        db.invoices = [invoice, ...db.invoices].slice(0, 600);
        return { enrollment, invoice, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ enrollment: result.enrollment, invoice: result.invoice });
    } catch (err) {
      console.error("[courses/enroll error]:", err);
      res.status(500).json({ error: "Falha ao registar inscrição." });
    }
  });

  // Super Admin or course's Formador approves/rejects paid enrollment
  app.post("/api/courses/enrollments/:id/review", async (req, res) => {
    try {
      const ctx = await requireFormadorOrSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const enrollmentId = String(req.params.id || "").trim();
      const status = req.body?.status === "approved" ? "approved" : "rejected";

      const result = await mutateStoreDb((db) => {
        const enrollment = db.courseEnrollments.find((e) => e.id === enrollmentId);
        if (!enrollment) return { error: "Inscrição não encontrada.", status: 404 };
        const course = db.paidCourses.find((c) => c.id === enrollment.courseId);
        if (
          ctx.role !== "super_admin" &&
          (!course || String(course.trainerEmail || "").toLowerCase() !== ctx.caller.email)
        ) {
          return {
            error: "Apenas o formador deste curso ou Super Admin pode aprovar o pagamento.",
            status: 403,
          };
        }
        enrollment.status = status;
        enrollment.reviewedBy = ctx.caller.email;
        enrollment.reviewedAt = new Date().toISOString();
        return { enrollment, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId: result.enrollment.courseId });
      res.json({ enrollment: result.enrollment });
    } catch (err) {
      console.error("[courses/enrollments/review error]:", err);
      res.status(500).json({ error: "Falha ao atualizar inscrição." });
    }
  });

  // Book appointment with trainer (enrolled student OR trainer-initiated to selected/all enrolled students)
  app.post("/api/courses/paid/:id/appointments", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified || !caller.email) {
        return res.status(401).json({ error: "Inicie sessão verificada para marcar audiência." });
      }
      const courseId = String(req.params.id || "").trim();
      const preferredDate = String(req.body?.preferredDate || "").trim().slice(0, 30);
      const preferredTime = String(req.body?.preferredTime || "").trim().slice(0, 20);
      const mode =
        req.body?.mode === "voz"
          ? "voz"
          : req.body?.mode === "conferencia"
            ? "conferencia"
            : "video";
      const topic = String(req.body?.topic || "").trim().slice(0, 400);
      const requestedScope = req.body?.targetScope;
      const requestedInvited = Array.isArray(req.body?.invitedUserIds) ? req.body.invitedUserIds : [];

      if (!preferredDate || !preferredTime || !topic) {
        return res.status(400).json({ error: "Indique data, hora e assunto da audiência." });
      }

      const result = await mutateStoreDb((db) => {
        const course = db.paidCourses.find((c) => c.id === courseId);
        if (!course) return { error: "Curso não encontrado.", status: 404 };
        const role = resolveRoleForEmail(db, caller.email);
        const isCourseTrainer = String(course.trainerEmail || "").toLowerCase() === caller.email;
        const isManager = role === "super_admin" || isCourseTrainer;

        const approved =
          isManager ||
          db.courseEnrollments.some(
            (e) =>
              e.courseId === courseId &&
              e.status === "approved" &&
              (e.userId === caller.userId ||
                String(e.userEmail || "").toLowerCase() === caller.email.toLowerCase())
          );
        if (!approved) {
          return { error: "Audiências disponíveis apenas após aprovação da inscrição.", status: 403 };
        }

        const now = new Date().toISOString();
        const isTrainerInvite =
          isManager &&
          (req.body?.initiatedByRole === "formador" ||
            requestedScope === "all" ||
            requestedScope === "selected");

        let targetScope: "single" | "all" | "selected" = "single";
        let invitedUserIds: string[] = [];
        let invitedNames: string[] = [];

        if (isTrainerInvite) {
          const approvedEnrollments = db.courseEnrollments.filter(
            (e) => e.courseId === courseId && e.status === "approved"
          );
          if (requestedScope === "selected") {
            targetScope = "selected";
            const cleanIds = new Set(requestedInvited.map((x: any) => sanitizeUserId(x)));
            const matched = approvedEnrollments.filter((e) => cleanIds.has(e.userId));
            if (matched.length === 0) {
              return {
                error: "Selecione pelo menos um aluno aprovado para esta audiência.",
                status: 400,
              };
            }
            invitedUserIds = matched.map((e) => e.userId);
            invitedNames = matched.map(
              (e) => db.profiles[e.userId]?.displayName || e.userName || "Aluno"
            );
          } else {
            targetScope = "all";
            invitedUserIds = approvedEnrollments.map((e) => e.userId);
            invitedNames = ["Todos os alunos inscritos"];
          }
        }

        const appointment = {
          id: `apt-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          courseId,
          courseTitle: course.title,
          trainerEmail: course.trainerEmail,
          trainerName: course.trainerName,
          studentUserId: isTrainerInvite ? caller.userId : caller.userId,
          studentEmail: caller.email,
          studentName: isTrainerInvite
            ? targetScope === "all"
              ? "Convocatória Geral (Todos os Alunos)"
              : invitedNames.join(", ").slice(0, 120)
            : caller.displayName || caller.email.split("@")[0],
          preferredDate,
          preferredTime,
          mode,
          topic,
          initiatedByRole: isTrainerInvite ? ("formador" as const) : ("student" as const),
          targetScope,
          invitedUserIds,
          invitedNames,
          status: isTrainerInvite ? "confirmed" : "requested",
          createdAt: now,
          updatedAt: now,
        };
        db.trainerAppointments = [appointment, ...db.trainerAppointments];
        return { appointment, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId });
      res.json({ appointment: result.appointment });
    } catch (err) {
      console.error("[courses/appointments POST error]:", err);
      res.status(500).json({ error: "Falha ao marcar audiência." });
    }
  });

  app.post("/api/courses/appointments/:id/review", async (req, res) => {
    try {
      const ctx = await requireFormadorOrSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const aptId = String(req.params.id || "").trim();
      const status = req.body?.status === "confirmed" ? "confirmed" : "declined";
      const trainerNote = String(req.body?.trainerNote || "").trim().slice(0, 300);

      const result = await mutateStoreDb((db) => {
        const apt = db.trainerAppointments.find((a) => a.id === aptId);
        if (!apt) return { error: "Audiência não encontrada.", status: 404 };
        if (
          ctx.role !== "super_admin" &&
          String(apt.trainerEmail || "").toLowerCase() !== ctx.caller.email
        ) {
          return { error: "Apenas o formador responsável ou Super Admin pode responder.", status: 403 };
        }
        apt.status = status;
        apt.trainerNote = trainerNote;
        apt.updatedAt = new Date().toISOString();
        return { appointment: apt, status: 200 };
      });
      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "courses:updated", courseId: result.appointment.courseId });
      res.json({ appointment: result.appointment });
    } catch (err) {
      console.error("[courses/appointments/review error]:", err);
      res.status(500).json({ error: "Falha ao atualizar audiência." });
    }
  });

  // Public bootstrap: returns maintenance flag, verified user role, live catalog overrides, feeds, groups
  app.get("/api/community/init", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const qEmail = String(req.query.email || "").trim().toLowerCase();
      const effectiveEmail = caller.verified ? caller.email : "";
      const effectiveUserId = caller.verified ? caller.userId : sanitizeUserId(req.query.userId || "guest");
      const displayName = String(req.query.displayName || caller.displayName || "").trim().slice(0, 80);

      const snapshot = await mutateStoreDb((db) => {
        const now = new Date().toISOString();
        if (effectiveUserId && effectiveUserId !== "guest") {
          const prev = db.users[effectiveUserId];
          db.users[effectiveUserId] = {
            userId: effectiveUserId,
            email: effectiveEmail || prev?.email || (caller.verified ? qEmail : ""),
            displayName: displayName || prev?.displayName || db.profiles[effectiveUserId]?.displayName || "Maker",
            photoDataUrl: db.profiles[effectiveUserId]?.photoDataUrl || prev?.photoDataUrl || caller.photoDataUrl || "",
            banned: isBannedUser(db, effectiveUserId, effectiveEmail || prev?.email || ""),
            lastSeenAt: now,
            createdAt: prev?.createdAt || now,
          };
        }

        const role = resolveRoleForEmail(db, effectiveEmail);
        const banned = isBannedUser(db, effectiveUserId, effectiveEmail);
        return {
          role,
          verified: caller.verified,
          banned,
          maintenance: db.maintenance,
          productOverrides: db.productOverrides,
          customProducts: db.customProducts,
          affiliateCategoryCommissions: db.affiliateCategoryCommissions,
          bankSettings: db.bankSettings,
          provinceDeliverySettings: db.provinceDeliverySettings,
          feeds: db.feeds,
          chatGroups: db.chatGroups,
          onlineMembers: getPresenceSnapshot(),
        };
      });

      res.json(snapshot);
    } catch (err) {
      console.error("[community/init error]:", err);
      res.status(500).json({ error: "Falha ao carregar dados da comunidade." });
    }
  });

  // Public Profile endpoint: exposes displayName, bio, photoDataUrl, and phoneNumber ONLY if phoneVisible or owner/admin
  app.get("/api/users/public-profile", async (req, res) => {
    try {
      const targetUserId = sanitizeUserId(req.query.userId || "");
      if (!targetUserId || targetUserId === "guest") {
        return res.status(400).json({ error: "Utilizador inválido." });
      }
      const caller = await resolveVerifiedCaller(req);
      const db = await readStoreDb();
      const prof = db.profiles[targetUserId];
      const tracked = db.users[targetUserId];
      const liveMeta = Array.from(liveClients.values()).find((m) => m.userId === targetUserId);
      const callerRole = caller.verified ? resolveRoleForEmail(db, caller.email) : "user";
      const canSeePrivatePhone =
        Boolean(prof?.phoneVisible) ||
        (caller.verified &&
          (caller.userId === targetUserId ||
            callerRole === "admin" ||
            callerRole === "super_admin"));
      const displayName =
        prof?.displayName || tracked?.displayName || liveMeta?.displayName || "Maker";
      const bio = prof?.bio || "";
      const photoDataUrl =
        prof?.photoDataUrl || tracked?.photoDataUrl || liveMeta?.photoDataUrl || "";
      res.json({
        profile: {
          userId: targetUserId,
          displayName,
          bio,
          photoDataUrl,
          phoneVisible: Boolean(prof?.phoneVisible),
          ...(canSeePrivatePhone && prof?.phoneNumber ? { phoneNumber: prof.phoneNumber } : {}),
        },
      });
    } catch (err) {
      console.error("[users/public-profile error]:", err);
      res.status(500).json({ error: "Falha ao carregar perfil público." });
    }
  });

  app.get("/api/community/messages/:groupId", async (req, res) => {
    try {
      const groupId = String(req.params.groupId || "geral").trim().slice(0, 64);
      const db = await readStoreDb();
      const messages = Array.isArray(db.chatMessages[groupId]) ? db.chatMessages[groupId] : [];
      res.json({
        groupId,
        messages,
        members: getPresenceSnapshot().filter((m) => m.activeGroupId === groupId),
        allOnline: getPresenceSnapshot(),
      });
    } catch (err) {
      console.error("[community/messages GET error]:", err);
      res.status(500).json({ error: "Falha ao carregar mensagens do grupo." });
    }
  });

  app.post("/api/community/messages", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const groupId = String(req.body?.groupId || "geral").trim().slice(0, 64);
      const rawText = String(req.body?.text || "").trim().slice(0, 1200);
      const rawImageUrl = req.body?.imageUrl;
      const safeImageUrl = rawImageUrl ? sanitizeSafeChatImageUrl(rawImageUrl) : "";
      if (rawImageUrl && !safeImageUrl) {
        return res.status(400).json({ error: "Endereço de imagem inválido." });
      }
      const rawCaption = String(req.body?.caption || "").trim().slice(0, 400);
      const fallbackName = String(req.body?.authorName || "").trim().slice(0, 60);
      const fallbackPhoto = sanitizeSafeMediaUrl(req.body?.photoDataUrl || "");

      if (!rawText && !safeImageUrl) {
        return res.status(400).json({ error: "A mensagem não pode estar vazia." });
      }

      const outcome = await mutateStoreDb((db) => {
        const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId || "guest");
        const email = caller.verified ? caller.email : "";
        const role = resolveRoleForEmail(db, email);

        if (db.maintenance.enabled && role === "user") {
          return { error: "Plataforma em manutenção. Apenas administradores podem enviar mensagens.", status: 503 };
        }
        if (isBannedUser(db, userId, email)) {
          return { error: "A sua conta foi suspensa pela moderação.", status: 403 };
        }

        const groupExists = db.chatGroups.some((g) => g.id === groupId);
        if (!groupExists) {
          return { error: "Grupo técnico não encontrado.", status: 404 };
        }

        const profile = db.profiles[userId];
        const authorName = profile?.displayName || caller.displayName || fallbackName || "Maker";
        const photoDataUrl = profile?.photoDataUrl || caller.photoDataUrl || fallbackPhoto || "";
        const textCheck = sanitizeObsceneContent(rawText);
        const captionCheck = sanitizeObsceneContent(rawCaption);
        const flagged = textCheck.flagged || captionCheck.flagged;
        const hitCount = textCheck.hitCount + captionCheck.hitCount;

        const newMsg: ServerChatMessage = {
          id: `msg-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          groupId,
          userId,
          email,
          authorName,
          photoDataUrl,
          text: textCheck.sanitizedText,
          ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
          ...(captionCheck.sanitizedText ? { caption: captionCheck.sanitizedText } : {}),
          censored: flagged,
          createdAt: new Date().toISOString(),
        };

        const curr = Array.isArray(db.chatMessages[groupId]) ? db.chatMessages[groupId] : [];
        db.chatMessages[groupId] = [...curr, newMsg].slice(-250);

        let alertRecord: ServerReportRecord | null = null;
        if (flagged) {
          alertRecord = {
            id: `rep-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            type: "anti_obscenity",
            targetType: "chat_message",
            targetId: newMsg.id,
            groupId,
            reportedUserId: userId,
            reportedEmail: email,
            reportedName: authorName,
            reporterUserId: "system",
            reporterName: "Filtro Anti-Obsceno",
            reason: `${hitCount} termo(s) impróprio(s) substituído(s) por asteriscos`,
            excerpt: (textCheck.sanitizedText || captionCheck.sanitizedText || "[Imagem]").slice(0, 220),
            status: "open",
            createdAt: new Date().toISOString(),
          };
          db.reports = [alertRecord, ...db.reports].slice(0, 400);
        }

        return { message: newMsg, flagged, alertRecord };
      });

      if ((outcome as any).error) {
        return res.status((outcome as any).status || 400).json({ error: (outcome as any).error });
      }

      broadcastWs({ type: "chat:new", message: (outcome as any).message });
      if ((outcome as any).alertRecord) {
        broadcastWs({ type: "admin:alert", report: (outcome as any).alertRecord }, { adminsOnly: true });
      }
      res.json(outcome);
    } catch (err) {
      console.error("[community/messages POST error]:", err);
      res.status(500).json({ error: "Falha ao enviar mensagem." });
    }
  });

  app.post("/api/community/feeds/:feedId/like", async (req, res) => {
    try {
      const feedId = String(req.params.feedId || "").trim();
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId || "guest");

      const result = await mutateStoreDb((db) => {
        const post = db.feeds.find((f) => f.id === feedId);
        if (!post) return null;
        const exists = post.likes.includes(userId);
        post.likes = exists ? post.likes.filter((id) => id !== userId) : [...post.likes, userId];
        return { feedId, likes: post.likes, liked: !exists };
      });

      if (!result) return res.status(404).json({ error: "Publicação não encontrada." });
      broadcastWs({ type: "feed:like", feedId: result.feedId, likes: result.likes });
      res.json(result);
    } catch (err) {
      console.error("[feed like error]:", err);
      res.status(500).json({ error: "Falha ao atualizar like." });
    }
  });

  app.post("/api/community/feeds/:feedId/comment", async (req, res) => {
    try {
      const feedId = String(req.params.feedId || "").trim();
      const caller = await resolveVerifiedCaller(req);
      const rawText = String(req.body?.text || "").trim().slice(0, 600);
      const fallbackName = String(req.body?.authorName || "").trim().slice(0, 60);
      const fallbackPhoto = sanitizeSafeMediaUrl(req.body?.photoDataUrl || "");

      if (!rawText) return res.status(400).json({ error: "Comentário vazio." });

      const result = await mutateStoreDb((db) => {
        const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId || "guest");
        const email = caller.verified ? caller.email : "";
        if (isBannedUser(db, userId, email)) {
          return { error: "Conta suspensa pela moderação.", status: 403 };
        }
        const post = db.feeds.find((f) => f.id === feedId);
        if (!post) return { error: "Publicação não encontrada.", status: 404 };

        const profile = db.profiles[userId];
        const authorName = profile?.displayName || caller.displayName || fallbackName || "Maker";
        const photoDataUrl = profile?.photoDataUrl || caller.photoDataUrl || fallbackPhoto || "";
        const { sanitizedText, flagged, hitCount } = sanitizeObsceneContent(rawText);

        const comment: ServerFeedComment = {
          id: `cmt-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          userId,
          email,
          authorName,
          photoDataUrl,
          text: sanitizedText,
          flagged,
          createdAt: new Date().toISOString(),
        };
        post.comments = [...post.comments, comment].slice(-120);

        let alertRecord: ServerReportRecord | null = null;
        if (flagged) {
          alertRecord = {
            id: `rep-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            type: "anti_obscenity",
            targetType: "feed_comment",
            targetId: comment.id,
            reportedUserId: userId,
            reportedEmail: email,
            reportedName: authorName,
            reporterUserId: "system",
            reporterName: "Filtro Anti-Obsceno",
            reason: `${hitCount} termo(s) censurado(s) em comentário no Feed`,
            excerpt: sanitizedText.slice(0, 220),
            status: "open",
            createdAt: new Date().toISOString(),
          };
          db.reports = [alertRecord, ...db.reports].slice(0, 400);
        }

        return { feedId, comment, flagged, alertRecord };
      });

      if ((result as any).error) {
        return res.status((result as any).status || 400).json({ error: (result as any).error });
      }
      broadcastWs({ type: "feed:comment", feedId: (result as any).feedId, comment: (result as any).comment });
      if ((result as any).alertRecord) {
        broadcastWs({ type: "admin:alert", report: (result as any).alertRecord }, { adminsOnly: true });
      }
      res.json(result);
    } catch (err) {
      console.error("[feed comment error]:", err);
      res.status(500).json({ error: "Falha ao comentar." });
    }
  });

  app.post("/api/community/report", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const targetType = String(req.body?.targetType || "chat_message") as ServerReportRecord["targetType"];
      const targetId = String(req.body?.targetId || "").trim().slice(0, 120);
      const groupId = req.body?.groupId ? String(req.body.groupId).trim().slice(0, 64) : undefined;
      const reportedUserId = sanitizeUserId(req.body?.reportedUserId || "unknown");
      const reportedEmail = String(req.body?.reportedEmail || "").trim().toLowerCase().slice(0, 120);
      const reportedName = String(req.body?.reportedName || "Utilizador").trim().slice(0, 80);
      const reason = String(req.body?.reason || "Conteúdo inadequado").trim().slice(0, 300);
      const excerpt = String(req.body?.excerpt || "").trim().slice(0, 250);

      if (!targetId || !reason) {
        return res.status(400).json({ error: "Dados de denúncia incompletos." });
      }

      const record = await mutateStoreDb((db) => {
        const reporterUserId = caller.verified ? caller.userId : sanitizeUserId(req.body?.reporterUserId || "guest");
        const reporterName = caller.displayName || String(req.body?.reporterName || "Utilizador").slice(0, 60);
        const rep: ServerReportRecord = {
          id: `rep-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          type: "user_report",
          targetType,
          targetId,
          groupId,
          reportedUserId,
          reportedEmail,
          reportedName,
          reporterUserId,
          reporterEmail: caller.email || "",
          reporterName,
          reason,
          excerpt,
          status: "open",
          createdAt: new Date().toISOString(),
        };
        db.reports = [rep, ...db.reports].slice(0, 400);
        return rep;
      });

      broadcastWs({ type: "admin:alert", report: record }, { adminsOnly: true });
      res.json({ report: record });
    } catch (err) {
      console.error("[community/report error]:", err);
      res.status(500).json({ error: "Falha ao registar denúncia." });
    }
  });

  // --- USER ↔ ADMIN SUPPORT CHAT WITH AI AUTO-REPLY TOGGLE ---
  function generateSupportAutoReply(rawText: string): string {
    const text = normalizeForFilter(rawText || "");
    const isEnglish =
      /\b(hello|hi|help|issue|problem|error|bug|login|password|payment|invoice|order|course|store|account|report|thanks|thank you|cant|cannot|not working|reset)\b/.test(
        text
      ) && !/\b(ola|bom dia|boa tarde|boa noite|erro|problema|ajuda|conta|senha|palavra|passe|curso|loja|pagamento|fatura|pedido|encomenda|denuncia|obrigado|nao)\b/.test(text);

    if (/(senha|palavra|passe|login|entrar|password|reset|signin|sign in|2fa|codigo|autentica)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: For sign-in or password issues, click 'Forgot password' on the login screen to receive a Firebase reset email. If you use Google sign-in, choose the same email account. An administrator has also received your ticket and can step in if needed."
        : "Suporte Rápido IA: Para problemas de acesso ou palavra-passe, use a opção 'Esqueci a palavra-passe' no ecrã de login para receber o link de recuperação por e-mail. Se entrou com Google, utilize o mesmo endereço. Um administrador também recebeu a sua mensagem caso precise de ajuda manual.";
    }
    if (/(pagamento|fatura|express|iban|bai|atlantico|comprovativo|payment|invoice|receipt|transfer)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: Thank you for reaching out about payments or invoices. Please share your invoice number (AT-...) or order reference here so our team can verify it quickly. An administrator will review your message shortly."
        : "Suporte Rápido IA: Obrigado por contactar sobre pagamentos ou faturas. Por favor indique aqui o número da fatura ou referência do pedido para agilizar a verificação. Um administrador irá rever o seu caso em breve.";
    }
    if (/(3d|pcb|esquematic|schematic|creator|allvacreator|simula|editor|bug|travar|erro|error|crash|lento|slow)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: Got it! For editor, PCB, or AllvaCreator 3D issues, please mention which screen you were on and what action triggered the issue. Refreshing the page clears temporary cache while your saved projects remain intact. Our admin team has been notified."
        : "Suporte Rápido IA: Registado! Para problemas no editor, PCB ou AllvaCreator 3D, indique em que ecrã estava e o que fez antes do erro acontecer. Atualizar a página costuma limpar falhas temporárias sem perder projetos guardados. A equipa administradora já foi notificada.";
    }
    if (/(curso|aula|certificado|formador|inscricao|course|lesson|trainer|enroll)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: Regarding courses and enrollments, paid course approvals are confirmed by our admins/trainers once payment is checked. Free courses are unlocked automatically. Share the course name here if you need priority follow-up."
        : "Suporte Rápido IA: Sobre cursos e inscrições, os cursos pagos são aprovados pela administração/formadores após validação do pagamento, e os gratuitos ficam logo disponíveis. Se precisar de acompanhamento prioritário, diga-nos o nome do curso aqui.";
    }
    if (/(loja|encomenda|pedido|produto|entrega|stock|envio|store|order|shipping|delivery|product)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: Thanks for asking about the store or delivery! Shipping fees and pickup points depend on your province (free pickup at Lubango HQ). Include your order details or product name here and an admin will confirm stock & delivery timing."
        : "Suporte Rápido IA: Obrigado pelo contacto sobre a loja ou entregas! As taxas de envio variam por província (levantamento gratuito na sede do Lubango). Indique o produto ou referência da encomenda e um administrador confirmará disponibilidade e prazo.";
    }
    if (/(denuncia|abuso|ofensa|spam|burla|report|ban|suspend|conta|security|seguranca)/.test(text)) {
      return isEnglish
        ? "Quick AI Support: We take safety and community guidelines seriously. Please include the member name or context here (you can also use the Report button inside Chat or on the user's profile). An administrator will review your report promptly."
        : "Suporte Rápido IA: Levamos a segurança da comunidade muito a sério. Indique aqui o nome do utilizador e os detalhes do ocorrido (também pode usar o botão Denunciar no chat ou no perfil). Um administrador irá analisar o seu reporte com prioridade.";
    }
    return isEnglish
      ? "Quick AI Support: Thanks for contacting AllvaTronics Support! Your message has been received and logged for our admin team. Feel free to add any extra details (screen, order/course name, or steps) while an administrator prepares a personal reply."
      : "Suporte Rápido IA: Obrigado por contactar o Suporte AllvaTronics! A sua mensagem foi recebida e encaminhada para a equipa administradora. Pode acrescentar mais detalhes (ecrã, nome do curso/pedido ou o que aconteceu) enquanto um administrador prepara a resposta.";
  }

  app.get("/api/support/my-thread", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Autenticação necessária para aceder ao suporte." });
      }
      const result = await mutateStoreDb((db) => {
        if (!Array.isArray(db.supportThreads)) db.supportThreads = [];
        const thread = db.supportThreads.find((t) => t.userId === caller.userId) || null;
        if (thread && thread.unreadForUser > 0) {
          thread.unreadForUser = 0;
        }
        return {
          thread,
          aiAutoReplyEnabled: db.supportAiAutoReplyEnabled !== false,
        };
      });
      res.json(result);
    } catch (err) {
      console.error("[support/my-thread GET error]:", err);
      res.status(500).json({ error: "Falha ao carregar o seu suporte." });
    }
  });

  app.post("/api/support/my-thread/messages", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      if (!caller.verified) {
        return res.status(401).json({ error: "Autenticação necessária para enviar mensagem ao suporte." });
      }
      const text = String(req.body?.text || "").trim().slice(0, 1200);
      if (!text) {
        return res.status(400).json({ error: "Escreva uma mensagem antes de enviar." });
      }
      const outcome = await mutateStoreDb((db) => {
        if (!Array.isArray(db.supportThreads)) db.supportThreads = [];
        const now = new Date().toISOString();
        let thread = db.supportThreads.find((t) => t.userId === caller.userId);
        const profileName = db.profiles[caller.userId]?.displayName || caller.displayName || caller.email.split("@")[0] || "Maker";
        if (!thread) {
          thread = {
            id: `sup-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
            userId: caller.userId,
            userEmail: caller.email,
            userName: profileName,
            status: "open",
            messages: [],
            unreadForAdmin: 0,
            unreadForUser: 0,
            createdAt: now,
            updatedAt: now,
          };
          db.supportThreads.unshift(thread);
        } else {
          thread.userName = profileName;
          thread.userEmail = caller.email || thread.userEmail;
          thread.status = "open";
        }

        const userMsg: ServerSupportMessage = {
          id: `sm-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          senderRole: "user",
          senderName: profileName,
          text,
          createdAt: now,
        };
        thread.messages.push(userMsg);
        thread.unreadForAdmin = (thread.unreadForAdmin || 0) + 1;
        thread.updatedAt = now;

        const aiEnabled = db.supportAiAutoReplyEnabled !== false;
        let aiMsg: ServerSupportMessage | null = null;
        if (aiEnabled) {
          aiMsg = {
            id: `sm-ai-${Date.now() + 1}-${crypto.randomBytes(3).toString("hex")}`,
            senderRole: "ai",
            senderName: "Allva AI (Suporte)",
            text: generateSupportAutoReply(text),
            createdAt: new Date(Date.now() + 50).toISOString(),
          };
          thread.messages.push(aiMsg);
          thread.updatedAt = aiMsg.createdAt;
        }
        if (thread.messages.length > 200) {
          thread.messages = thread.messages.slice(-200);
        }
        return {
          thread: structuredClone(thread),
          aiAutoReplyEnabled: aiEnabled,
          aiReplied: Boolean(aiMsg),
        };
      });

      broadcastWs(
        {
          type: "support:updated",
          threadId: outcome.thread.id,
          userId: outcome.thread.userId,
          senderRole: outcome.aiReplied ? "ai" : "user",
          userName: outcome.thread.userName,
          aiAutoReplyEnabled: outcome.aiAutoReplyEnabled,
        },
        { adminsAndUserId: outcome.thread.userId }
      );
      res.json(outcome);
    } catch (err) {
      console.error("[support/my-thread/messages POST error]:", err);
      res.status(500).json({ error: "Falha ao enviar mensagem de suporte." });
    }
  });

  app.get("/api/admin/support/threads", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const threads = Array.isArray(ctx.db.supportThreads)
        ? [...ctx.db.supportThreads].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
        : [];
      res.json({
        threads,
        aiAutoReplyEnabled: ctx.db.supportAiAutoReplyEnabled !== false,
      });
    } catch (err) {
      console.error("[admin/support/threads GET error]:", err);
      res.status(500).json({ error: "Falha ao listar conversas de suporte." });
    }
  });

  app.post("/api/admin/support/threads/:threadId/reply", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const threadId = String(req.params.threadId || "").trim();
      const text = String(req.body?.text || "").trim().slice(0, 1200);
      if (!threadId || !text) {
        return res.status(400).json({ error: "Mensagem de resposta obrigatória." });
      }
      const updated = await mutateStoreDb((db) => {
        if (!Array.isArray(db.supportThreads)) db.supportThreads = [];
        const thread = db.supportThreads.find((t) => t.id === threadId);
        if (!thread) return null;
        const now = new Date().toISOString();
        const adminName = ctx.caller.displayName || ctx.caller.email.split("@")[0] || "Admin";
        thread.messages.push({
          id: `sm-adm-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          senderRole: "admin",
          senderName: adminName,
          text,
          createdAt: now,
        });
        if (thread.messages.length > 200) {
          thread.messages = thread.messages.slice(-200);
        }
        thread.unreadForAdmin = 0;
        thread.unreadForUser = (thread.unreadForUser || 0) + 1;
        thread.updatedAt = now;
        return structuredClone(thread);
      });
      if (!updated) {
        return res.status(404).json({ error: "Conversa de suporte não encontrada." });
      }
      broadcastWs(
        {
          type: "support:updated",
          threadId: updated.id,
          userId: updated.userId,
          senderRole: "admin",
          userName: updated.userName,
        },
        { adminsAndUserId: updated.userId }
      );
      res.json({ thread: updated });
    } catch (err) {
      console.error("[admin/support/reply POST error]:", err);
      res.status(500).json({ error: "Falha ao responder ao utilizador." });
    }
  });

  app.post("/api/admin/support/threads/:threadId/status", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const threadId = String(req.params.threadId || "").trim();
      const status = req.body?.status === "resolved" ? "resolved" : "open";
      const updated = await mutateStoreDb((db) => {
        if (!Array.isArray(db.supportThreads)) db.supportThreads = [];
        const thread = db.supportThreads.find((t) => t.id === threadId);
        if (!thread) return null;
        thread.status = status;
        if (status === "resolved") thread.unreadForAdmin = 0;
        thread.updatedAt = new Date().toISOString();
        return structuredClone(thread);
      });
      if (!updated) {
        return res.status(404).json({ error: "Conversa de suporte não encontrada." });
      }
      broadcastWs(
        {
          type: "support:updated",
          threadId: updated.id,
          userId: updated.userId,
          status: updated.status,
        },
        { adminsAndUserId: updated.userId }
      );
      res.json({ thread: updated });
    } catch (err) {
      console.error("[admin/support/status POST error]:", err);
      res.status(500).json({ error: "Falha ao atualizar estado da conversa." });
    }
  });

  app.post("/api/admin/support/ai-toggle", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const enabled = Boolean(req.body?.enabled);
      await mutateStoreDb((db) => {
        db.supportAiAutoReplyEnabled = enabled;
      });
      broadcastWs({ type: "support:settings", aiAutoReplyEnabled: enabled });
      res.json({ aiAutoReplyEnabled: enabled });
    } catch (err) {
      console.error("[admin/support/ai-toggle POST error]:", err);
      res.status(500).json({ error: "Falha ao alterar modo de resposta IA." });
    }
  });

  // --- AFFILIATE SALES REGISTRATION (Stock deduction + Invoice-style PDF + Admin alert) ---
  function resolveProductForAffiliateSale(db: ServerStoreDb, productId: string) {
    const customIdx = db.customProducts.findIndex((p) => p.id === productId);
    if (customIdx >= 0) {
      const p = db.customProducts[customIdx];
      return {
        isCustom: true,
        customIdx,
        id: p.id,
        skuRef: String(p.skuRef || p.id).slice(0, 40),
        namePt: String(p.namePt || "Componente").slice(0, 120),
        category: String(p.category || "mcu_sensors"),
        priceKz: Math.max(0, Number(p.priceKz) || 0),
        stockCount: Math.max(0, typeof p.stockCount === "number" ? p.stockCount : 100),
        inStock: p.inStock !== false,
        affiliateCommissionPct:
          typeof p.affiliateCommissionPct === "number" ? p.affiliateCommissionPct : undefined,
      };
    }
    const base = BASE_STORE_PRODUCTS_META.find((b) => b.id === productId);
    if (!base) return null;
    const ov = db.productOverrides[productId] || {};
    if (ov.hidden) return null;
    const category = String(ov.category || base.category);
    const stockCount = Math.max(
      0,
      typeof ov.stockCount === "number" ? ov.stockCount : base.defaultStockCount
    );
    return {
      isCustom: false,
      customIdx: -1,
      id: base.id,
      skuRef: String(ov.skuRef || base.skuRef).slice(0, 40),
      namePt: String(ov.namePt || base.namePt).slice(0, 120),
      category,
      priceKz: Math.max(0, typeof ov.priceKz === "number" ? ov.priceKz : base.priceKz),
      stockCount,
      inStock: ov.inStock !== false && stockCount > 0,
      affiliateCommissionPct:
        typeof ov.affiliateCommissionPct === "number" ? ov.affiliateCommissionPct : undefined,
    };
  }

  app.get("/api/affiliates/sales", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.query.userId || "guest");
      const email = caller.verified ? caller.email.toLowerCase() : "";
      const db = await readStoreDb();
      const role = caller.verified ? resolveRoleForEmail(db, email) : "user";
      const sales =
        role === "admin" || role === "super_admin"
          ? db.affiliateSales
          : db.affiliateSales.filter(
              (s) =>
                s.affiliateUserId === userId ||
                (email && String(s.affiliateEmail || "").toLowerCase() === email)
            );
      res.json({ sales, categoryCommissions: db.affiliateCategoryCommissions });
    } catch (err) {
      console.error("[affiliates/sales GET error]:", err);
      res.status(500).json({ error: "Falha ao carregar vendas de afiliado." });
    }
  });

  app.post("/api/affiliates/sales", async (req, res) => {
    try {
      const caller = await resolveVerifiedCaller(req);
      const userId = caller.verified ? caller.userId : sanitizeUserId(req.body?.userId || "guest");
      const callerEmail = caller.verified ? caller.email.toLowerCase() : "";
      const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 40) : [];
      const buyerName = String(req.body?.buyerName || "").trim().slice(0, 100);
      const buyerPhone = String(req.body?.buyerPhone || "").trim().slice(0, 40);
      const notes = String(req.body?.notes || "").trim().slice(0, 400);

      if (rawItems.length === 0) {
        return res.status(400).json({ error: "Selecione pelo menos um componente vendido." });
      }

      const result = await mutateStoreDb((db) => {
        const aff = db.affiliates.find(
          (a) =>
            a.userId === userId ||
            (callerEmail && String(a.email || "").toLowerCase() === callerEmail)
        );
        if (!aff) {
          return {
            error: "Apenas membros inscritos no Programa de Afiliados podem registar vendas.",
            status: 403,
          };
        }

        // Aggregate requested quantities per productId first so duplicate lines can't bypass stock
        const aggregated = new Map<string, number>();
        for (const item of rawItems) {
          const productId = String(item?.productId || "").trim().slice(0, 100);
          const qty = Math.max(1, Math.min(999, Math.round(Number(item?.quantity) || 0)));
          if (!productId || qty <= 0) {
            return { error: "Componente ou quantidade inválida.", status: 400 };
          }
          aggregated.set(productId, (aggregated.get(productId) || 0) + qty);
        }

        const resolvedLines: any[] = [];
        const stockAdjustments: Array<{
          productId: string;
          isCustom: boolean;
          customIdx: number;
          nextStock: number;
        }> = [];

        for (const [productId, quantity] of aggregated.entries()) {
          const prod = resolveProductForAffiliateSale(db, productId);
          if (!prod) {
            return { error: `Produto não encontrado no catálogo: ${productId}.`, status: 404 };
          }
          if (!prod.inStock || prod.stockCount < quantity) {
            return {
              error: `Stock insuficiente para ${prod.namePt} (disponível: ${prod.stockCount}).`,
              status: 400,
            };
          }
          const categoryPct =
            db.affiliateCategoryCommissions[prod.category] ??
            DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS[prod.category] ??
            5;
          const commissionPct =
            typeof prod.affiliateCommissionPct === "number" ? prod.affiliateCommissionPct : categoryPct;
          const lineTotalKz = prod.priceKz * quantity;
          const commissionKz = Math.round((lineTotalKz * commissionPct) / 100);

          resolvedLines.push({
            productId: prod.id,
            skuRef: prod.skuRef,
            productName: prod.namePt,
            category: prod.category,
            quantity,
            unitPriceKz: prod.priceKz,
            lineTotalKz,
            commissionPct,
            commissionKz,
          });
          stockAdjustments.push({
            productId: prod.id,
            isCustom: prod.isCustom,
            customIdx: prod.customIdx,
            nextStock: prod.stockCount - quantity,
          });
        }

        // Apply atomic stock deductions
        for (const adj of stockAdjustments) {
          if (adj.isCustom && adj.customIdx >= 0) {
            db.customProducts[adj.customIdx].stockCount = adj.nextStock;
            db.customProducts[adj.customIdx].inStock = adj.nextStock > 0;
          } else {
            db.productOverrides[adj.productId] = {
              ...(db.productOverrides[adj.productId] || {}),
              stockCount: adj.nextStock,
              inStock: adj.nextStock > 0,
            };
          }
        }

        const totalQuantity = resolvedLines.reduce((sum, l) => sum + l.quantity, 0);
        const totalSaleKz = resolvedLines.reduce((sum, l) => sum + l.lineTotalKz, 0);
        const totalCommissionKz = resolvedLines.reduce((sum, l) => sum + l.commissionKz, 0);
        const now = new Date().toISOString();
        const saleReport = {
          id: `afsale-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          saleNumber: `AFV-${crypto.randomInt(10000, 99999)}`,
          affiliateId: aff.id,
          affiliateCode: aff.affiliateCode,
          affiliateUserId: aff.userId,
          affiliateName: aff.fullName,
          affiliatePhone: aff.phone,
          affiliateEmail: aff.email,
          affiliateProvince: aff.province,
          affiliateChannel: aff.channel,
          buyerName: buyerName || undefined,
          buyerPhone: buyerPhone || undefined,
          notes: notes || undefined,
          items: resolvedLines,
          totalQuantity,
          totalSaleKz,
          totalCommissionKz,
          createdAt: now,
        };

        db.affiliateSales = [saleReport, ...db.affiliateSales].slice(0, 500);
        return { saleReport, status: 200 };
      });

      if ("error" in result) return res.status(result.status).json({ error: result.error });
      broadcastWs({ type: "catalog:updated" });
      broadcastWs({ type: "admin:affiliate_sale", sale: result.saleReport }, { adminsOnly: true });
      res.json({ sale: result.saleReport });
    } catch (err) {
      console.error("[affiliates/sales POST error]:", err);
      res.status(500).json({ error: "Falha ao registar venda de afiliado." });
    }
  });

  // --- ADMIN & SUPER ADMIN ENDPOINTS ---
  app.get("/api/admin/overview", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const { db, role } = ctx;
      const onlineMembers = getPresenceSnapshot();
      const users = Object.values(db.users).map((u) => ({
        ...u,
        bio: db.profiles[u.userId]?.bio || "",
        role: resolveRoleForEmail(db, u.email),
        banned: isBannedUser(db, u.userId, u.email),
      }));
      const totalMessages = Object.values(db.chatMessages).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );

      const affiliateStatsByCode: Record<
        string,
        { totalSalesCount: number; totalUnitsSold: number; totalRevenueKz: number; totalCommissionKz: number }
      > = {};
      for (const s of db.affiliateSales) {
        const code = String(s.affiliateCode || "");
        if (!code) continue;
        if (!affiliateStatsByCode[code]) {
          affiliateStatsByCode[code] = {
            totalSalesCount: 0,
            totalUnitsSold: 0,
            totalRevenueKz: 0,
            totalCommissionKz: 0,
          };
        }
        affiliateStatsByCode[code].totalSalesCount += 1;
        affiliateStatsByCode[code].totalUnitsSold += Number(s.totalQuantity) || 0;
        affiliateStatsByCode[code].totalRevenueKz += Number(s.totalSaleKz) || 0;
        affiliateStatsByCode[code].totalCommissionKz += Number(s.totalCommissionKz) || 0;
      }

      res.json({
        role,
        metrics: {
          totalUsers: users.length,
          onlineNow: onlineMembers.length,
          totalOrders: db.orders.length,
          openReports: db.reports.filter((r) => r.status === "open").length,
          antiObscenityAlerts: db.reports.filter((r) => r.type === "anti_obscenity").length,
          totalFeeds: db.feeds.length,
          totalGroups: db.chatGroups.length,
          totalMessages,
          customProductsCount: db.customProducts.length,
          editedProductsCount: Object.keys(db.productOverrides).length,
          partnershipsCount: db.partnerships.length,
          affiliatesCount: db.affiliates.length,
          affiliateSalesCount: db.affiliateSales.length,
          paidCoursesCount: db.paidCourses.length,
          pendingEnrollments: db.courseEnrollments.filter((e) => e.status === "pending").length,
          invoicesCount: db.invoices.length,
          unreadSupportThreads: Array.isArray(db.supportThreads)
            ? db.supportThreads.filter((t) => (t.unreadForAdmin || 0) > 0 && t.status === "open").length
            : 0,
        },
        maintenance: db.maintenance,
        admins: db.admins,
        users,
        onlineMembers,
        reports: db.reports,
        orders: db.orders,
        invoices: db.invoices,
        partnerships: db.partnerships,
        affiliates: db.affiliates,
        affiliateSales: db.affiliateSales,
        affiliateStatsByCode,
        affiliateCategoryCommissions: db.affiliateCategoryCommissions,
        bankSettings: db.bankSettings,
        provinceDeliverySettings: db.provinceDeliverySettings,
        productOverrides: db.productOverrides,
        customProducts: db.customProducts,
        feeds: db.feeds,
        chatGroups: db.chatGroups,
        paidCourses: db.paidCourses,
        courseEnrollments: db.courseEnrollments,
        trainerAppointments: db.trainerAppointments,
        bannedIds: db.bannedIds,
        bannedEmails: db.bannedEmails,
      });
    } catch (err) {
      console.error("[admin/overview error]:", err);
      res.status(500).json({ error: "Falha ao carregar painel administrativo." });
    }
  });

  // Super Admin ONLY: edit bank coordinates (Express, Atlântico, BAI) & province delivery fees/cities
  app.get("/api/admin/payment-delivery-settings", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      if (ctx.role !== "super_admin") {
        return res.status(403).json({
          error: "Apenas o Super Admin pode gerir coordenadas bancárias e preços de entrega.",
        });
      }
      res.json({
        bankSettings: ctx.db.bankSettings,
        provinceDeliverySettings: ctx.db.provinceDeliverySettings,
      });
    } catch (err) {
      console.error("[admin/payment-delivery-settings GET error]:", err);
      res.status(500).json({ error: "Falha ao carregar configurações de pagamento e entrega." });
    }
  });

  app.put("/api/admin/payment-delivery-settings", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      if (ctx.role !== "super_admin") {
        return res.status(403).json({
          error: "Apenas o Super Admin pode alterar coordenadas bancárias e entregas.",
        });
      }

      const rawBank = req.body?.bankSettings;
      const rawProvinces = req.body?.provinceDeliverySettings;

      const updated = await mutateStoreDb((db) => {
        if (rawBank && typeof rawBank === "object") {
          const methods: Array<"express" | "iban_atlantico" | "iban_bai"> = [
            "express",
            "iban_atlantico",
            "iban_bai",
          ];
          for (const m of methods) {
            const incoming = rawBank[m];
            if (!incoming || typeof incoming !== "object") continue;
            db.bankSettings[m] = {
              title: String(incoming.title || db.bankSettings[m].title).trim().slice(0, 120),
              label: String(incoming.label || db.bankSettings[m].label).trim().slice(0, 60),
              numberLabel: String(incoming.numberLabel || db.bankSettings[m].numberLabel)
                .trim()
                .slice(0, 30),
              numberValue: String(incoming.numberValue || db.bankSettings[m].numberValue)
                .trim()
                .slice(0, 60),
              holder: String(incoming.holder || db.bankSettings[m].holder).trim().slice(0, 120),
            };
          }
        }

        if (Array.isArray(rawProvinces) && rawProvinces.length > 0) {
          db.provinceDeliverySettings = rawProvinces
            .map((p: any) => {
              const provinceName = String(p?.province || "").trim().slice(0, 60);
              if (!provinceName) return null;
              const existing = db.provinceDeliverySettings.find((e) => e.province === provinceName);
              const regionRaw = String(p?.region || existing?.region || "Sul");
              const region: "Norte" | "Centro" | "Sul" | "Leste" =
                regionRaw === "Norte" ||
                regionRaw === "Centro" ||
                regionRaw === "Leste" ||
                regionRaw === "Sul"
                  ? regionRaw
                  : "Sul";
              return {
                province: provinceName,
                region,
                hubCity: String(p?.hubCity || existing?.hubCity || "").trim().slice(0, 100),
                pickupSpotPt: String(p?.pickupSpotPt || existing?.pickupSpotPt || "")
                  .trim()
                  .slice(0, 180),
                pickupSpotEn: String(p?.pickupSpotEn || p?.pickupSpotPt || existing?.pickupSpotEn || "")
                  .trim()
                  .slice(0, 180),
                deliveryEtaPt: String(p?.deliveryEtaPt || existing?.deliveryEtaPt || "")
                  .trim()
                  .slice(0, 80),
                deliveryEtaEn: String(p?.deliveryEtaEn || p?.deliveryEtaPt || existing?.deliveryEtaEn || "")
                  .trim()
                  .slice(0, 80),
                shippingKz: Math.max(0, Math.round(Number(p?.shippingKz) || 0)),
              };
            })
            .filter(Boolean) as ProvinceDeliverySetting[];
        }

        return {
          bankSettings: db.bankSettings,
          provinceDeliverySettings: db.provinceDeliverySettings,
        };
      });

      broadcastWs({
        type: "settings:updated",
        bankSettings: updated.bankSettings,
        provinceDeliverySettings: updated.provinceDeliverySettings,
      });
      res.json(updated);
    } catch (err) {
      console.error("[admin/payment-delivery-settings PUT error]:", err);
      res.status(500).json({ error: "Falha ao guardar coordenadas e entregas." });
    }
  });

  // Admin & Super Admin: fetch exact invoice JSON for any order ID (for PDF download)
  app.get("/api/admin/orders/:id/invoice", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const orderId = String(req.params.id || "").trim();
      const existingInv = ctx.db.invoices.find((i: any) => i.invoiceNumber === orderId);
      if (existingInv) {
        return res.json({ invoice: existingInv });
      }
      const order = ctx.db.orders.find((o: any) => o.id === orderId);
      if (!order) {
        return res.status(404).json({ error: "Encomenda ou fatura não encontrada." });
      }
      const paymentMethod = normalizeInvoicePaymentMethod(
        order.paymentMethodKey || order.paymentMethod
      );
      const fallbackInvoice = {
        invoiceNumber: order.id,
        invoiceType: "store" as const,
        createdAt: order.createdAt || new Date().toISOString(),
        customerName: order.customerName || "Cliente",
        customerEmail: order.customerEmail || "",
        customerPhone: order.phone || "",
        province: order.province || "",
        address: order.address || "",
        pickupPointLabel: order.pickupPointLabel,
        paymentMethod,
        bankSnapshot:
          order.bankSnapshot ||
          ctx.db.bankSettings[paymentMethod] ||
          DEFAULT_BANK_SETTINGS[paymentMethod],
        items: Array.isArray(order.items) ? order.items : [],
        subtotalKz: Number(order.subtotalKz ?? order.totalKz) || 0,
        shippingKz: Number(order.shippingKz) || 0,
        totalKz: Number(order.totalKz) || 0,
      };
      res.json({ invoice: fallbackInvoice });
    } catch (err) {
      console.error("[admin/orders/invoice error]:", err);
      res.status(500).json({ error: "Falha ao obter fatura da encomenda." });
    }
  });

  app.post("/api/admin/products", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const skuRef = String(req.body?.skuRef || "").trim().slice(0, 60);
      const namePt = String(req.body?.namePt || "").trim().slice(0, 120);
      const nameEn = String(req.body?.nameEn || namePt).trim().slice(0, 120);
      const category = String(req.body?.category || "mcu_sensors").trim().slice(0, 40);
      const categoryLabelPt = String(req.body?.categoryLabelPt || "Componentes").trim().slice(0, 60);
      const categoryLabelEn = String(req.body?.categoryLabelEn || categoryLabelPt).trim().slice(0, 60);
      const priceKz = Math.max(0, Number(req.body?.priceKz) || 0);
      const stockCount = Math.max(0, Number(req.body?.stockCount ?? 10) || 0);
      const inStock = req.body?.inStock !== false;
      const imageUrl = sanitizeSafeMediaUrl(req.body?.imageUrl || "");
      const shortCaptionPt = String(req.body?.shortCaptionPt || "").trim().slice(0, 400);
      const shortCaptionEn = String(req.body?.shortCaptionEn || shortCaptionPt).trim().slice(0, 400);
      const specs = Array.isArray(req.body?.specs)
        ? req.body.specs.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 10)
        : [];
      const variants = Array.isArray(req.body?.variants)
        ? req.body.variants
            .map((v: any) => {
              const label = String(v?.label || "").trim().slice(0, 40);
              if (!label) return null;
              const rawP = v?.priceKz;
              const price = rawP !== undefined && rawP !== "" && Number(rawP) > 0
                ? Math.round(Number(rawP))
                : undefined;
              return price !== undefined ? { label, priceKz: price } : { label };
            })
            .filter(Boolean)
            .slice(0, 40)
        : [];

      let affiliateCommissionPct: number | undefined;
      if (req.body?.affiliateCommissionPct !== undefined && req.body?.affiliateCommissionPct !== "") {
        if (ctx.role !== "super_admin") {
          return res.status(403).json({
            error: "Apenas o Super Admin pode definir percentagem de comissão de afiliado.",
          });
        }
        affiliateCommissionPct = Math.max(
          0,
          Math.min(50, Math.round(Number(req.body.affiliateCommissionPct) * 10) / 10)
        );
      }

      if (!namePt || priceKz <= 0) {
        return res.status(400).json({ error: "Informe o nome e um preço válido em AOA." });
      }

      const catPrefixMap: Record<string, string> = {
        resistives: "RES",
        capacitors: "CAP",
        leds_displays: "LED",
        semiconductors_ics: "SEM",
        mcu_sensors: "MCU",
        boards_cables_kits: "KIT",
      };
      const autoSku = `AT-${catPrefixMap[category] || "PRD"}-${crypto.randomInt(1000, 9999)}`;

      const product = await mutateStoreDb((db) => {
        const entry: any = {
          id: `custom-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          skuRef: skuRef || autoSku,
          namePt,
          nameEn,
          category,
          categoryLabelPt,
          categoryLabelEn,
          priceKz,
          imageUrl: imageUrl || undefined,
          fallbackVisual: "ic",
          shortCaptionPt: shortCaptionPt || "Componente oficial AllvaTronics.",
          shortCaptionEn: shortCaptionEn || "Official AllvaTronics component.",
          specs: specs.length > 0 ? specs : ["Garantia AllvaTronics"],
          catalogPage: 0,
          stockCount,
          inStock,
          isCustom: true,
        };
        if (variants.length > 0) entry.variants = variants;
        if (affiliateCommissionPct !== undefined) {
          entry.affiliateCommissionPct = affiliateCommissionPct;
        }
        db.customProducts = [entry, ...db.customProducts];
        return entry;
      });
      broadcastWs({ type: "catalog:updated" });
      res.json({ product });
    } catch (err) {
      console.error("[admin/products POST error]:", err);
      res.status(500).json({ error: "Falha ao adicionar produto." });
    }
  });

  app.put("/api/admin/products/:id", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const productId = String(req.params.id || "").trim().slice(0, 100);
      if (!productId) return res.status(400).json({ error: "ID de produto inválido." });

      const patch: Record<string, any> = {};
      if (req.body?.skuRef !== undefined) patch.skuRef = String(req.body.skuRef).trim().slice(0, 60);
      if (req.body?.namePt !== undefined) patch.namePt = String(req.body.namePt).trim().slice(0, 120);
      if (req.body?.nameEn !== undefined) patch.nameEn = String(req.body.nameEn).trim().slice(0, 120);
      if (req.body?.category !== undefined) patch.category = String(req.body.category).trim().slice(0, 40);
      if (req.body?.categoryLabelPt !== undefined) patch.categoryLabelPt = String(req.body.categoryLabelPt).trim().slice(0, 60);
      if (req.body?.categoryLabelEn !== undefined) patch.categoryLabelEn = String(req.body.categoryLabelEn).trim().slice(0, 60);
      if (req.body?.priceKz !== undefined) patch.priceKz = Math.max(0, Number(req.body.priceKz) || 0);
      if (req.body?.stockCount !== undefined) patch.stockCount = Math.max(0, Number(req.body.stockCount) || 0);
      if (req.body?.inStock !== undefined) patch.inStock = Boolean(req.body.inStock);
      if (req.body?.hidden !== undefined) patch.hidden = Boolean(req.body.hidden);
      if (req.body?.shortCaptionPt !== undefined) patch.shortCaptionPt = String(req.body.shortCaptionPt).trim().slice(0, 400);
      if (req.body?.shortCaptionEn !== undefined) patch.shortCaptionEn = String(req.body.shortCaptionEn).trim().slice(0, 400);
      if (req.body?.imageUrl !== undefined) {
        const safeUrl = sanitizeSafeMediaUrl(req.body.imageUrl);
        patch.imageUrl = safeUrl || "";
      }
      if (Array.isArray(req.body?.specs)) {
        patch.specs = req.body.specs.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 10);
      }
      if (Array.isArray(req.body?.variants)) {
        patch.variants = req.body.variants
          .map((v: any) => {
            const label = String(v?.label || "").trim().slice(0, 40);
            if (!label) return null;
            const rawP = v?.priceKz;
            const price = rawP !== undefined && rawP !== "" && Number(rawP) > 0
              ? Math.round(Number(rawP))
              : undefined;
            return price !== undefined ? { label, priceKz: price } : { label };
          })
          .filter(Boolean)
          .slice(0, 40);
      }

      // Commission editing strictly restricted to Super Admin
      let clearCommission = false;
      if (req.body?.affiliateCommissionPct !== undefined) {
        if (ctx.role !== "super_admin") {
          return res.status(403).json({
            error: "Apenas o Super Admin pode alterar a comissão de afiliado de um produto.",
          });
        }
        if (req.body.affiliateCommissionPct === null || req.body.affiliateCommissionPct === "") {
          clearCommission = true;
        } else {
          patch.affiliateCommissionPct = Math.max(
            0,
            Math.min(50, Math.round(Number(req.body.affiliateCommissionPct) * 10) / 10)
          );
        }
      }

      const result = await mutateStoreDb((db) => {
        const customIdx = db.customProducts.findIndex((p) => p.id === productId);
        if (customIdx >= 0) {
          db.customProducts[customIdx] = { ...db.customProducts[customIdx], ...patch };
          if (clearCommission) delete db.customProducts[customIdx].affiliateCommissionPct;
          return { id: productId, updated: db.customProducts[customIdx] };
        }
        db.productOverrides[productId] = {
          ...(db.productOverrides[productId] || {}),
          ...patch,
        };
        if (clearCommission) delete db.productOverrides[productId].affiliateCommissionPct;
        return { id: productId, override: db.productOverrides[productId] };
      });
      broadcastWs({ type: "catalog:updated" });
      res.json(result);
    } catch (err) {
      console.error("[admin/products PUT error]:", err);
      res.status(500).json({ error: "Falha ao atualizar produto." });
    }
  });

  app.delete("/api/admin/products/:id", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const productId = String(req.params.id || "").trim().slice(0, 100);
      await mutateStoreDb((db) => {
        const customIdx = db.customProducts.findIndex((p) => p.id === productId);
        if (customIdx >= 0) {
          db.customProducts.splice(customIdx, 1);
        } else {
          db.productOverrides[productId] = {
            ...(db.productOverrides[productId] || {}),
            hidden: true,
          };
        }
      });
      broadcastWs({ type: "catalog:updated" });
      res.json({ ok: true, id: productId });
    } catch (err) {
      console.error("[admin/products DELETE error]:", err);
      res.status(500).json({ error: "Falha ao remover produto." });
    }
  });

  app.post("/api/admin/affiliate-commissions", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const raw = req.body?.commissions;
      if (!raw || typeof raw !== "object") {
        return res.status(400).json({ error: "Informe as percentagens por categoria." });
      }
      const commissions = await mutateStoreDb((db) => {
        const next: Record<string, number> = { ...db.affiliateCategoryCommissions };
        for (const catKey of Object.keys(DEFAULT_AFFILIATE_CATEGORY_COMMISSIONS)) {
          if (raw[catKey] !== undefined && raw[catKey] !== "") {
            const val = Number(raw[catKey]);
            if (Number.isFinite(val)) {
              next[catKey] = Math.max(0, Math.min(50, Math.round(val * 10) / 10));
            }
          }
        }
        db.affiliateCategoryCommissions = next;
        return next;
      });
      broadcastWs({ type: "catalog:updated" });
      res.json({ commissions });
    } catch (err) {
      console.error("[admin/affiliate-commissions POST error]:", err);
      res.status(500).json({ error: "Falha ao guardar comissões de afiliados." });
    }
  });

  app.post("/api/admin/feeds", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const title = String(req.body?.title || "").trim().slice(0, 120);
      const caption = String(req.body?.caption || "").trim().slice(0, 1200);
      const category = String(req.body?.category || "Novidade").trim().slice(0, 50);
      const imageUrl = sanitizeSafeMediaUrl(req.body?.imageUrl || "");
      const videoUrl = sanitizeSafeVideoUrl(req.body?.videoUrl || "");

      if (!title || !caption) {
        return res.status(400).json({ error: "Título e legenda são obrigatórios." });
      }

      const post = await mutateStoreDb((db) => {
        const entry: ServerFeedPost = {
          id: `feed-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          authorEmail: ctx.caller.email,
          authorName: ctx.caller.displayName || "AllvaTronics",
          authorPhoto: "/assets/aistudio/IMG_8017_c360fe63.jpeg",
          title,
          caption,
          imageUrl: imageUrl || (videoUrl ? "" : "/assets/aistudio/IMG_8017_c360fe63.jpeg"),
          videoUrl: videoUrl || undefined,
          category,
          likes: [],
          comments: [],
          createdAt: new Date().toISOString(),
        };
        db.feeds = [entry, ...db.feeds].slice(0, 200);
        return entry;
      });
      broadcastWs({ type: "feed:new", post });
      res.json({ post });
    } catch (err) {
      console.error("[admin/feeds POST error]:", err);
      res.status(500).json({ error: "Falha ao publicar feed." });
    }
  });

  app.delete("/api/admin/feeds/:id", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const feedId = String(req.params.id || "").trim();
      await mutateStoreDb((db) => {
        db.feeds = db.feeds.filter((f) => f.id !== feedId);
      });
      broadcastWs({ type: "feed:deleted", feedId });
      res.json({ ok: true, feedId });
    } catch (err) {
      console.error("[admin/feeds DELETE error]:", err);
      res.status(500).json({ error: "Falha ao remover feed." });
    }
  });

  app.post("/api/admin/groups", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const namePt = String(req.body?.namePt || "").trim().slice(0, 80);
      const nameEn = String(req.body?.nameEn || namePt).trim().slice(0, 80);
      const descriptionPt = String(req.body?.descriptionPt || "").trim().slice(0, 250);
      const descriptionEn = String(req.body?.descriptionEn || descriptionPt).trim().slice(0, 250);
      const category = String(req.body?.category || "Científica").trim().slice(0, 50);

      if (!namePt) return res.status(400).json({ error: "Nome da área técnica é obrigatório." });
      const slug = normalizeForFilter(namePt).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `area-${Date.now()}`;

      const group = await mutateStoreDb((db) => {
        const id = db.chatGroups.some((g) => g.id === slug) ? `${slug}-${crypto.randomBytes(2).toString("hex")}` : slug;
        const entry: ServerChatGroup = {
          id,
          namePt,
          nameEn,
          descriptionPt: descriptionPt || `Grupo técnico de ${namePt}.`,
          descriptionEn: descriptionEn || `Technical group for ${nameEn}.`,
          category,
          createdBy: ctx.caller.email,
          createdAt: new Date().toISOString(),
        };
        db.chatGroups = [...db.chatGroups, entry];
        return entry;
      });
      broadcastWs({ type: "groups:updated", group });
      res.json({ group });
    } catch (err) {
      console.error("[admin/groups POST error]:", err);
      res.status(500).json({ error: "Falha ao criar área técnica." });
    }
  });

  app.delete("/api/admin/groups/:id", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const groupId = String(req.params.id || "").trim();
      if (groupId === "geral") {
        return res.status(400).json({ error: "O chat público Geral não pode ser removido." });
      }
      await mutateStoreDb((db) => {
        db.chatGroups = db.chatGroups.filter((g) => g.id !== groupId);
      });
      broadcastWs({ type: "groups:deleted", groupId });
      res.json({ ok: true, groupId });
    } catch (err) {
      console.error("[admin/groups DELETE error]:", err);
      res.status(500).json({ error: "Falha ao remover área técnica." });
    }
  });

  app.post("/api/admin/reports/:id/resolve", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const reportId = String(req.params.id || "").trim();
      const status = req.body?.status === "dismissed" ? "dismissed" : "resolved";
      const report = await mutateStoreDb((db) => {
        const target = db.reports.find((r) => r.id === reportId);
        if (!target) return null;
        target.status = status;
        target.resolvedBy = ctx.caller.email;
        target.resolvedAt = new Date().toISOString();
        return target;
      });
      if (!report) return res.status(404).json({ error: "Denúncia não encontrada." });
      res.json({ report });
    } catch (err) {
      console.error("[admin/reports resolve error]:", err);
      res.status(500).json({ error: "Falha ao atualizar denúncia." });
    }
  });

  app.delete("/api/admin/messages/:groupId/:msgId", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const groupId = String(req.params.groupId || "").trim();
      const msgId = String(req.params.msgId || "").trim();
      await mutateStoreDb((db) => {
        if (Array.isArray(db.chatMessages[groupId])) {
          db.chatMessages[groupId] = db.chatMessages[groupId].filter((m) => m.id !== msgId);
        }
      });
      broadcastWs({ type: "chat:deleted", groupId, msgId });
      res.json({ ok: true });
    } catch (err) {
      console.error("[admin/messages DELETE error]:", err);
      res.status(500).json({ error: "Falha ao apagar mensagem." });
    }
  });

  app.post("/api/admin/users/ban", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const targetUserId = sanitizeUserId(req.body?.userId || "");
      const targetEmail = String(req.body?.email || "").trim().toLowerCase();
      if (isSuperAdminEmail(targetEmail)) {
        return res.status(400).json({ error: "Não é possível remover um Super Admin principal." });
      }
      await mutateStoreDb((db) => {
        if (targetUserId && targetUserId !== "guest" && !db.bannedIds.includes(targetUserId)) {
          db.bannedIds.push(targetUserId);
        }
        if (targetEmail && !db.bannedEmails.includes(targetEmail)) {
          db.bannedEmails.push(targetEmail);
        }
        if (targetUserId && db.users[targetUserId]) {
          db.users[targetUserId].banned = true;
        }
      });
      res.json({ ok: true });
    } catch (err) {
      console.error("[admin/users/ban error]:", err);
      res.status(500).json({ error: "Falha ao remover/suspender utilizador." });
    }
  });

  app.post("/api/admin/users/unban", async (req, res) => {
    try {
      const ctx = await requireAdminMiddleware(req, res);
      if (!ctx) return;
      const targetUserId = sanitizeUserId(req.body?.userId || "");
      const targetEmail = String(req.body?.email || "").trim().toLowerCase();
      await mutateStoreDb((db) => {
        db.bannedIds = db.bannedIds.filter((id) => id !== targetUserId);
        db.bannedEmails = db.bannedEmails.filter((e) => e !== targetEmail);
        if (targetUserId && db.users[targetUserId]) {
          db.users[targetUserId].banned = false;
        }
      });
      res.json({ ok: true });
    } catch (err) {
      console.error("[admin/users/unban error]:", err);
      res.status(500).json({ error: "Falha ao reativar utilizador." });
    }
  });

  // --- SUPER ADMIN ONLY ---
  app.post("/api/admin/roles", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const email = String(req.body?.email || "").trim().toLowerCase();
      const role =
        req.body?.role === "super_admin"
          ? "super_admin"
          : req.body?.role === "formador"
            ? "formador"
            : "admin";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "Informe um endereço de e-mail válido." });
      }
      const admins = await mutateStoreDb((db) => {
        const existing = db.admins.find((a) => a.email.toLowerCase() === email);
        if (existing) {
          existing.role = isSuperAdminEmail(email) ? "super_admin" : role;
        } else {
          db.admins.push({
            email,
            role,
            addedBy: ctx.caller.email,
            addedAt: new Date().toISOString(),
          });
        }
        return db.admins;
      });
      res.json({ admins });
    } catch (err) {
      console.error("[admin/roles POST error]:", err);
      res.status(500).json({ error: "Falha ao atualizar permissões." });
    }
  });

  app.post("/api/admin/partnerships/:id/authorize-trainer", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const partnershipId = String(req.params.id || "").trim();
      const result = await mutateStoreDb((db) => {
        const p = db.partnerships.find((x) => x.id === partnershipId);
        if (!p) return null;
        const email = String(p.email || "").trim().toLowerCase();
        if (!email) return null;
        p.trainerApproved = true;
        p.approvedBy = ctx.caller.email;
        p.approvedAt = new Date().toISOString();
        const existing = db.admins.find((a) => a.email.toLowerCase() === email);
        if (!existing) {
          db.admins.push({
            email,
            role: "formador",
            addedBy: ctx.caller.email,
            addedAt: new Date().toISOString(),
          });
        }
        return { partnership: p, admins: db.admins };
      });
      if (!result) return res.status(404).json({ error: "Candidatura de parceria não encontrada." });
      res.json(result);
    } catch (err) {
      console.error("[admin/partnerships/authorize-trainer error]:", err);
      res.status(500).json({ error: "Falha ao autorizar formador." });
    }
  });

  app.delete("/api/admin/roles/:email", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const email = decodeURIComponent(String(req.params.email || "")).trim().toLowerCase();
      if (isSuperAdminEmail(email)) {
        return res.status(400).json({ error: "Um Super Admin raiz não pode ser removido." });
      }
      const admins = await mutateStoreDb((db) => {
        db.admins = db.admins.filter((a) => a.email.toLowerCase() !== email);
        return db.admins;
      });
      res.json({ admins });
    } catch (err) {
      console.error("[admin/roles DELETE error]:", err);
      res.status(500).json({ error: "Falha ao revogar administrador." });
    }
  });

  app.post("/api/admin/maintenance", async (req, res) => {
    try {
      const ctx = await requireSuperAdminMiddleware(req, res);
      if (!ctx) return;
      const enabled = Boolean(req.body?.enabled);
      const messagePt = String(req.body?.messagePt || "").trim().slice(0, 400);
      const messageEn = String(req.body?.messageEn || "").trim().slice(0, 400);

      const maintenance = await mutateStoreDb((db) => {
        db.maintenance = {
          enabled,
          messagePt: messagePt || db.maintenance.messagePt,
          messageEn: messageEn || db.maintenance.messageEn,
          updatedBy: ctx.caller.email,
          updatedAt: new Date().toISOString(),
        };
        return db.maintenance;
      });
      broadcastWs({ type: "maintenance:updated", maintenance });
      res.json({ maintenance });
    } catch (err) {
      console.error("[admin/maintenance error]:", err);
      res.status(500).json({ error: "Falha ao alterar modo de manutenção." });
    }
  });

  // Ensure JSON error responses for Express body parser / payload size errors instead of HTML pages
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!err) return next();
    if (req.path.startsWith("/api/")) {
      const status = err.status === 413 || err.type === "entity.too.large" ? 413 : err.status || 400;
      const message =
        status === 413
          ? "A imagem enviada é muito grande. Reduza o tamanho ou tente outra foto."
          : err.message || "Requisição inválida para a API.";
      return res.status(status).json({ error: message });
    }
    next(err);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[AllvaTronics Server] Running on http://localhost:${PORT}`);
  });
}

startServer();

