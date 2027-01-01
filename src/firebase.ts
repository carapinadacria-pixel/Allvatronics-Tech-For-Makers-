import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  onAuthStateChanged,
  signInWithPopup,
  User,
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  getMultiFactorResolver,
  MultiFactorResolver,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
// Default web config provided for project allvatronics-tech (overridable via VITE_FIREBASE_* env vars)
const DEFAULT_ALLVATRONICS_CONFIG = {
  apiKey: "AIzaSyASMP3ajlixtN593uOOpgo00FvHD2X7LvU",
  authDomain: "allvatronics-tech.firebaseapp.com",
  projectId: "allvatronics-tech",
  storageBucket: "allvatronics-tech.firebasestorage.app",
  messagingSenderId: "472803894046",
  appId: "1:472803894046:web:f1c5346c017abdf1e5df0f",
  firestoreDatabaseId: "ai-studio-allvatronicspro-3a73bc5c-af66-474a-9928-abc951fab138",
};

const env = (import.meta as any).env || {};
const resolvedFirebaseConfig: any = {
  ...DEFAULT_ALLVATRONICS_CONFIG,
  ...(env.VITE_FIREBASE_API_KEY ? { apiKey: env.VITE_FIREBASE_API_KEY } : {}),
  ...(env.VITE_FIREBASE_AUTH_DOMAIN ? { authDomain: env.VITE_FIREBASE_AUTH_DOMAIN } : {}),
  ...(env.VITE_FIREBASE_PROJECT_ID ? { projectId: env.VITE_FIREBASE_PROJECT_ID } : {}),
  ...(env.VITE_FIREBASE_STORAGE_BUCKET ? { storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET } : {}),
  ...(env.VITE_FIREBASE_MESSAGING_SENDER_ID
    ? { messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID }
    : {}),
  ...(env.VITE_FIREBASE_APP_ID ? { appId: env.VITE_FIREBASE_APP_ID } : {}),
  ...(env.VITE_FIREBASE_DATABASE_ID ? { firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID } : {}),
  ...(env.VITE_FIREBASE_MEASUREMENT_ID ? { measurementId: env.VITE_FIREBASE_MEASUREMENT_ID } : {}),
};

const configAny = resolvedFirebaseConfig;
export const activeFirebaseConfig = {
  apiKey: String(configAny.apiKey || '').trim(),
  projectId: String(configAny.projectId || '').trim(),
  firestoreDatabaseId: String(configAny.firestoreDatabaseId || '(default)').trim(),
  measurementId: String(configAny.measurementId || '').trim(),
};
export const isRemixed = configAny?.apiKey?.includes('remixed') || !configAny?.apiKey;

export let app: any = null;
export let db: any = null;
export let auth: any = null;

if (!isRemixed) {
  try {
    const isExistingApp = getApps().length > 0;
    app = isExistingApp ? getApp() : initializeApp(resolvedFirebaseConfig);
    const rawDbId = String(configAny.firestoreDatabaseId || '').trim();
    const dbId = !rawDbId || rawDbId === '(default)' ? undefined : rawDbId;
    const baseFirestoreSettings = {
      experimentalAutoDetectLongPolling: true,
      ignoreUndefinedProperties: true,
    };
    try {
      const persistentSettings =
        typeof window !== 'undefined' && typeof indexedDB !== 'undefined'
          ? {
              ...baseFirestoreSettings,
              localCache: persistentLocalCache({
                tabManager: persistentMultipleTabManager(),
              }),
            }
          : baseFirestoreSettings;
      db = dbId
        ? initializeFirestore(app, persistentSettings, dbId)
        : initializeFirestore(app, persistentSettings);
    } catch {
      try {
        db = dbId
          ? initializeFirestore(app, baseFirestoreSettings, dbId)
          : initializeFirestore(app, baseFirestoreSettings);
      } catch {
        db = dbId ? getFirestore(app, dbId) : getFirestore(app);
      }
    }
    auth = getAuth(app);
    try {
      auth.useDeviceLanguage?.();
    } catch {}
  } catch (e) {
    console.warn("Firebase Init Error", e);
  }
}

let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

/**
 * Safely initializes Firebase Analytics only when supported in the browser
 * and when a measurementId is provided via VITE_FIREBASE_MEASUREMENT_ID.
 */
export const initAnalytics = async (): Promise<Analytics | null> => {
  if (typeof window === 'undefined' || isRemixed || !app || !activeFirebaseConfig.measurementId) {
    return null;
  }
  if (analyticsInstance) return analyticsInstance;
  if (!analyticsInitPromise) {
    analyticsInitPromise = (async () => {
      try {
        const supported = await isSupported();
        if (!supported) return null;
        analyticsInstance = getAnalytics(app);
        return analyticsInstance;
      } catch {
        return null;
      }
    })();
  }
  return analyticsInitPromise;
};

// Validate Firestore configuration & reachability on boot without stalling the UI on Watch streams
async function testConnection() {
  if (isRemixed || !db) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const projectId = String(configAny.projectId || '').trim();
  const apiKey = String(configAny.apiKey || '').trim();
  const targetDb = String(configAny.firestoreDatabaseId || '(default)').trim();
  if (!projectId || !apiKey) return;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 6000) : null;
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(targetDb)}/documents/test/connection?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (res.status === 404) {
      console.info(`Firestore database '${targetDb}' awaiting initialization in project ${projectId}.`);
      return;
    }
    // 200 or 403 (PERMISSION_DENIED) confirms the Firestore backend is live and enforcing rules.
  } catch {
    // Gracefully stay quiet when a browser/proxy temporarily blocks or slows firestore.googleapis.com;
    // authenticated cloud features still connect on demand via the Firestore SDK.
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}

// Ensure auth is at least a valid dummy if not initialized
if (!auth) {
  auth = {
    isDummy: true,
    currentUser: null,
    onAuthStateChanged: (cb: any) => {
      cb(null);
      return () => {};
    }
  };
}

export const googleProvider = !isRemixed ? new GoogleAuthProvider() : null;
if (googleProvider) {
  googleProvider.setCustomParameters({
    prompt: 'select_account'
  });
}

export let cachedAccessToken: string | null = null;
export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};
export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const ensureUserProfile = async (user: User, fallbackName?: string) => {
  if (isRemixed || !db || !user || user.isAnonymous) return;
  try {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);
    const safeName = (
      fallbackName ||
      user.displayName ||
      user.email?.split("@")[0] ||
      user.phoneNumber ||
      "Utilizador"
    ).slice(0, 120);
    const safeEmail = (user.email || "").trim().toLowerCase().slice(0, 320);
    const safePhone = (user.phoneNumber || "").slice(0, 32);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        phoneNumber: safePhone,
        name: safeName,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = snap.data() as Record<string, any>;
      const hasValidCreatedAt = Boolean(existingData?.createdAt);
      const payload: Record<string, any> = {
        uid: user.uid,
        email: safeEmail || String(existingData?.email || ""),
        phoneNumber: safePhone || String(existingData?.phoneNumber || ""),
        name: safeName || String(existingData?.name || "Utilizador"),
        updatedAt: serverTimestamp(),
      };
      if (!hasValidCreatedAt) {
        // Legacy partial docs (only uid + updatedAt) need createdAt to pass schema rules
        await setDoc(userRef, { ...payload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(userRef, payload);
      }
    }
  } catch (err) {
    console.warn("User profile sync warning:", err);
  }
};

export const signInWithGoogle = async (): Promise<User | null> => {
  if (isRemixed || auth?.isDummy) return null;
  if (!googleProvider) throw new Error("Provedor Google não configurado.");
  const result = await signInWithPopup(auth, googleProvider);
  (window as any).guestAuthBypass = false;
  if (result.user) {
    await ensureUserProfile(result.user, result.user.displayName || "Utilizador");
  }
  return result.user;
};

export const formatE164PhoneNumber = (
  rawPhone: string,
  defaultDialCode = '+244'
): string => {
  const trimmed = (rawPhone || '').replace(/[\s()-]/g, '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) {
    return trimmed;
  }
  if (trimmed.startsWith('00')) {
    return `+${trimmed.slice(2)}`;
  }
  const dialDigits = defaultDialCode.replace(/\D/g, '') || '244';
  const localDigits = trimmed.replace(/\D/g, '').replace(/^0+/, '');
  if (!localDigits) return '';
  if (localDigits.startsWith(dialDigits) && localDigits.length >= dialDigits.length + 7) {
    return `+${localDigits}`;
  }
  return `+${dialDigits}${localDigits}`;
};

export const resetPhoneRecaptcha = (containerId = 'recaptcha-container-id') => {
  if (typeof window === 'undefined') return;
  const win = window as any;
  if (win.recaptchaVerifier) {
    try {
      win.recaptchaVerifier.clear();
    } catch {}
    win.recaptchaVerifier = null;
  }
  if (
    containerId === 'recaptcha-container-id' ||
    containerId === 'recaptcha-container'
  ) {
    const el = document.getElementById(containerId);
    if (el) {
      el.innerHTML = '';
    }
  }
};

const createPhoneRecaptchaVerifier = (
  containerId = 'recaptcha-container-id',
  onRecaptchaSolved?: (response: string) => void
) => {
  const authInstance = auth && !auth.isDummy ? auth : getAuth();
  try {
    authInstance.useDeviceLanguage?.();
  } catch {}
  resetPhoneRecaptcha(containerId);
  const win = window as any;
  const recaptchaVerifier = new RecaptchaVerifier(authInstance, containerId, {
    size: 'invisible',
    callback: (response: string) => {
      onRecaptchaSolved?.(response);
    },
  });
  win.recaptchaVerifier = recaptchaVerifier;
  return { authInstance, recaptchaVerifier };
};

export const sendPhoneVerificationCode = async (
  rawPhoneNumber: string,
  containerId = 'recaptcha-container-id',
  onRecaptchaSolved?: (response: string) => void
): Promise<ConfirmationResult | null> => {
  if (isRemixed || auth?.isDummy) return null;
  const phoneNumber = formatE164PhoneNumber(rawPhoneNumber, '+244');
  if (!/^\+[1-9]\d{6,14}$/.test(phoneNumber)) {
    const err: any = new Error('Invalid phone number format');
    err.code = 'auth/invalid-phone-number';
    throw err;
  }

  const { authInstance, recaptchaVerifier } = createPhoneRecaptchaVerifier(
    containerId,
    onRecaptchaSolved
  );

  try {
    const confirmationResult = await signInWithPhoneNumber(
      authInstance,
      phoneNumber,
      recaptchaVerifier
    );
    (window as any).confirmationResult = confirmationResult;
    return confirmationResult;
  } catch (err) {
    resetPhoneRecaptcha(containerId);
    throw err;
  }
};

export const confirmPhoneVerificationCode = async (
  confirmationResult: ConfirmationResult,
  code: string,
  fallbackName?: string
): Promise<User | null> => {
  if (isRemixed || auth?.isDummy) return null;
  const cleanedCode = code.trim();
  const result = await confirmationResult.confirm(cleanedCode);
  (window as any).guestAuthBypass = false;
  if (result.user) {
    await ensureUserProfile(
      result.user,
      fallbackName?.trim() || result.user.phoneNumber || 'Utilizador'
    );
  }
  return result.user;
};

export const startPhoneMfaEnrollment = async (
  user: User,
  rawPhoneNumber: string,
  containerId = 'recaptcha-container-id'
): Promise<string> => {
  const phoneNumber = formatE164PhoneNumber(rawPhoneNumber, '+244');
  if (!/^\+[1-9]\d{6,14}$/.test(phoneNumber)) {
    const err: any = new Error('Invalid phone number format');
    err.code = 'auth/invalid-phone-number';
    throw err;
  }

  const { authInstance, recaptchaVerifier } = createPhoneRecaptchaVerifier(containerId);
  try {
    const multiFactorSession = await multiFactor(user).getSession();
    const phoneInfoOptions = {
      phoneNumber,
      session: multiFactorSession,
    };
    const phoneAuthProvider = new PhoneAuthProvider(authInstance);
    const verificationId = await phoneAuthProvider.verifyPhoneNumber(
      phoneInfoOptions,
      recaptchaVerifier
    );
    return verificationId;
  } catch (err) {
    resetPhoneRecaptcha(containerId);
    throw err;
  }
};

export const completePhoneMfaEnrollment = async (
  user: User,
  verificationId: string,
  verificationCode: string,
  mfaDisplayName = 'Telemóvel (+244)'
): Promise<void> => {
  const cred = PhoneAuthProvider.credential(verificationId, verificationCode.trim());
  const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(cred);
  await multiFactor(user).enroll(multiFactorAssertion, mfaDisplayName);
  await ensureUserProfile(user, user.displayName || user.phoneNumber || 'Utilizador');
};

export const getEnrolledMfaFactors = (user: User | null | undefined) => {
  if (!user || isRemixed || auth?.isDummy) return [];
  try {
    return multiFactor(user).enrolledFactors || [];
  } catch {
    return [];
  }
};

export const extractMfaResolver = (error: any): MultiFactorResolver | null => {
  if (!error || error?.code !== 'auth/multi-factor-auth-required') return null;
  if (isRemixed || auth?.isDummy) return null;
  try {
    return getMultiFactorResolver(auth, error);
  } catch {
    return null;
  }
};

export const startPhoneMfaSignIn = async (
  resolver: MultiFactorResolver,
  hintIndex = 0,
  containerId = 'recaptcha-container-id'
): Promise<string> => {
  const { authInstance, recaptchaVerifier } = createPhoneRecaptchaVerifier(containerId);
  const phoneHints = resolver.hints || [];
  const selectedHint = phoneHints[hintIndex] || phoneHints[0];
  try {
    const phoneInfoOptions = {
      multiFactorHint: selectedHint,
      session: resolver.session,
    };
    const phoneAuthProvider = new PhoneAuthProvider(authInstance);
    return await phoneAuthProvider.verifyPhoneNumber(phoneInfoOptions, recaptchaVerifier);
  } catch (err) {
    resetPhoneRecaptcha(containerId);
    throw err;
  }
};

export const completePhoneMfaSignIn = async (
  resolver: MultiFactorResolver,
  verificationId: string,
  verificationCode: string
): Promise<User | null> => {
  const cred = PhoneAuthProvider.credential(verificationId, verificationCode.trim());
  const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(cred);
  const result = await resolver.resolveSignIn(multiFactorAssertion);
  (window as any).guestAuthBypass = false;
  if (result.user) {
    await ensureUserProfile(
      result.user,
      result.user.displayName || result.user.phoneNumber || 'Utilizador'
    );
  }
  return result.user;
};

export const isGoogleCloudReady = () => {
  if (isRemixed || !db || !auth || auth.isDummy) return false;
  const user = auth.currentUser;
  return Boolean(
    user &&
      !user.isAnonymous &&
      (user.emailVerified || Boolean(user.phoneNumber))
  );
};

// clear token on sign out & ensure signed-in email/password sessions are synced once per session
const syncedSessionUids = new Set<string>();
if (!isRemixed && auth && !auth.isDummy) {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      return;
    }
    if (!user.isAnonymous && user.uid && !syncedSessionUids.has(user.uid)) {
      syncedSessionUids.add(user.uid);
      void ensureUserProfile(user, user.displayName || undefined);
    }
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const user = auth?.currentUser;
  const rawMsg = error instanceof Error ? error.message : String(error);
  const errCode = (error as any)?.code || '';

  const errInfo: FirestoreErrorInfo = {
    error: rawMsg,
    authInfo: {
      userId: user?.uid,
      email: user?.email,
      emailVerified: user?.emailVerified,
      isAnonymous: user?.isAnonymous,
      tenantId: user?.tenantId,
      providerInfo: user?.providerData?.map((p: any) => ({
        providerId: p.providerId,
        email: p.email,
      })) || [],
    },
    operationType,
    path
  };

  const isPermissionError =
    errCode === 'permission-denied' ||
    rawMsg.toLowerCase().includes('permission') ||
    rawMsg.toLowerCase().includes('insufficient');

  if (isPermissionError) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    if (!isRemixed) {
      throw new Error(JSON.stringify(errInfo));
    }
  } else {
    console.warn(`Firestore [${operationType}] at [${path}] connection warning:`, rawMsg);
  }
}
