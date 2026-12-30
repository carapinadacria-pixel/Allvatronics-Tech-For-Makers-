import {
  db,
  auth,
  isRemixed,
  isGoogleCloudReady,
  handleFirestoreError,
  OperationType,
} from "../firebase";
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";

export interface ProjectData {
  id?: string;
  ownerId: string;
  name: string;
  elements?: string;
  pcbElements?: string;
  code?: string;
  blocks?: string;
  parts?: any[];
  wiringConnections?: any[];
  mode?: "beginner" | "pro";
  updateAt?: any;
  updatedAt?: any;
}

const wrapLocalDate = (raw: any) => ({
  toDate: () => {
    if (typeof raw === "string" || typeof raw === "number") {
      const d = new Date(raw);
      return isNaN(d.getTime()) ? new Date() : d;
    }
    if (raw && typeof raw.seconds === "number") {
      return new Date(raw.seconds * 1000);
    }
    return new Date();
  },
});

const readLocalProjects = (ownerId?: string): ProjectData[] => {
  try {
    const lsData = localStorage.getItem("allvatronics_projects");
    const projects = lsData && lsData !== "undefined" ? JSON.parse(lsData) : [];
    const filtered = ownerId
      ? projects.filter((p: any) => p.ownerId === ownerId)
      : projects;
    return filtered.map((p: any) => ({
      ...p,
      updateAt: wrapLocalDate(p.updateAt || p.updatedAt),
    }));
  } catch {
    return [];
  }
};

export const saveProject = async (
  ownerId: string,
  name: string,
  elements: any,
  pcbElements: any,
  projectId?: string,
  code?: string,
  blocks?: any,
  mode?: "beginner" | "pro",
) => {
  const safeName = (name || `Projeto ${new Date().toLocaleDateString()}`).trim().slice(0, 150) || "Projeto Sem Título";
  const serializedElements = JSON.stringify(elements || []);
  const serializedPcb = JSON.stringify(pcbElements || []);
  const serializedCode = typeof code === "string" ? code.slice(0, 100000) : "";
  const serializedBlocks = blocks ? JSON.stringify(blocks).slice(0, 100000) : "";

  const currentUid = auth?.currentUser?.uid || ownerId || "guest_user";
  const cloudEnabled = isGoogleCloudReady() && currentUid !== "guest_user" && Boolean(auth?.currentUser?.uid);

  const writeLocalProject = (pid: string | undefined, ownerForLocal: string): string => {
    const lsData = localStorage.getItem("allvatronics_projects");
    let projects: any[] = [];
    try {
      const parsed = lsData && lsData !== "undefined" ? JSON.parse(lsData) : [];
      projects = Array.isArray(parsed) ? parsed : [];
    } catch {
      projects = [];
    }
    const nowIso = new Date().toISOString();
    const resolvedId = pid || uuidv4();
    const entry = {
      id: resolvedId,
      ownerId: ownerForLocal,
      name: safeName,
      elements: serializedElements,
      pcbElements: serializedPcb,
      code: serializedCode,
      blocks: serializedBlocks,
      mode: mode || "beginner",
      updateAt: nowIso,
    };
    const idx = projects.findIndex((x: any) => x && x.id === resolvedId);
    if (idx >= 0) {
      projects[idx] = entry;
    } else {
      projects.push(entry);
    }
    try {
      localStorage.setItem("allvatronics_projects", JSON.stringify(projects));
    } catch (storageErr) {
      console.warn("localStorage quota exceeded while caching project:", storageErr);
    }
    return resolvedId;
  };

  if (!cloudEnabled) {
    return writeLocalProject(projectId, currentUid);
  }

  // Firestore field size limit is ~1 MiB per document; guard cleanly at 850 KB total
  const approxBytes =
    serializedElements.length +
    serializedPcb.length +
    serializedCode.length +
    serializedBlocks.length;
  if (approxBytes > 850_000) {
    const localId = writeLocalProject(projectId, auth.currentUser.uid);
    console.warn(`[projects] Project exceeds cloud 850KB limit (${approxBytes} bytes); saved locally as ${localId}`);
    return localId;
  }

  const projectsRef = collection(db, "projects");
  const firestorePayload = {
    ownerId: auth.currentUser.uid,
    name: safeName,
    elements: serializedElements,
    pcbElements: serializedPcb,
    code: serializedCode,
    blocks: serializedBlocks,
    mode: mode || "beginner",
  };

  try {
    let savedId = projectId;
    if (projectId && /^[a-zA-Z0-9_\-]+$/.test(projectId) && projectId.length <= 128) {
      const docRef = doc(db, "projects", projectId);
      let existingSnap: any = null;
      try {
        existingSnap = await getDoc(docRef);
      } catch {
        existingSnap = null;
      }
      if (existingSnap?.exists() && existingSnap.data()?.ownerId === auth.currentUser.uid) {
        await updateDoc(docRef, {
          name: safeName,
          elements: serializedElements,
          pcbElements: serializedPcb,
          code: serializedCode,
          blocks: serializedBlocks,
          mode: mode || "beginner",
          updateAt: serverTimestamp(),
        });
      } else if (existingSnap && !existingSnap.exists()) {
        await setDoc(docRef, {
          ...firestorePayload,
          createdAt: serverTimestamp(),
          updateAt: serverTimestamp(),
        });
      } else {
        const createdRef = await addDoc(projectsRef, {
          ...firestorePayload,
          createdAt: serverTimestamp(),
          updateAt: serverTimestamp(),
        });
        savedId = createdRef.id;
      }
    } else {
      const createdRef = await addDoc(projectsRef, {
        ...firestorePayload,
        createdAt: serverTimestamp(),
        updateAt: serverTimestamp(),
      });
      savedId = createdRef.id;
    }

    writeLocalProject(savedId!, auth.currentUser.uid);
    return savedId!;
  } catch (error) {
    // Always preserve user's work locally if cloud write is denied (e.g., unverified email) or offline
    console.warn("[projects] Cloud save failed, saving project locally instead:", error);
    const localId = writeLocalProject(projectId, auth.currentUser.uid);
    return localId;
  }
};

export const getProjects = async (ownerId: string) => {
  if (!isGoogleCloudReady() || !ownerId || ownerId === "guest_user") {
    return readLocalProjects(ownerId || "guest_user");
  }

  const uid = auth.currentUser.uid;
  const q = query(collection(db, "projects"), where("ownerId", "==", uid), limit(50));
  try {
    const querySnapshot = await getDocs(q);
    const projects: ProjectData[] = [];
    querySnapshot.forEach((docSnap) => {
      projects.push({ id: docSnap.id, ...docSnap.data() } as ProjectData);
    });
    projects.sort((a, b) => {
      const ta = a.updateAt?.toDate ? a.updateAt.toDate().getTime() : 0;
      const tb = b.updateAt?.toDate ? b.updateAt.toDate().getTime() : 0;
      return tb - ta;
    });

    // Synchronize local cache for this user so deleted/stale remote IDs are pruned
    try {
      const lsData = localStorage.getItem("allvatronics_projects");
      const allCached = lsData && lsData !== "undefined" ? JSON.parse(lsData) : [];
      const otherOwners = Array.isArray(allCached)
        ? allCached.filter((x: any) => x && x.ownerId !== uid)
        : [];
      const syncedForUser = projects.map((p) => ({
        ...p,
        updateAt: p.updateAt?.toDate ? p.updateAt.toDate().toISOString() : new Date().toISOString(),
      }));
      localStorage.setItem("allvatronics_projects", JSON.stringify([...otherOwners, ...syncedForUser]));
    } catch {}

    return projects;
  } catch (error) {
    console.warn("Firestore getProjects error, checking local storage fallback:", error);
    const localProjects = readLocalProjects(uid);
    if (localProjects.length > 0) return localProjects;
    handleFirestoreError(error, OperationType.LIST, "projects");
    return [];
  }
};

export const deleteProject = async (projectId: string) => {
  // Remove from local cache regardless
  try {
    const lsData = localStorage.getItem("allvatronics_projects");
    let projects = lsData && lsData !== "undefined" ? JSON.parse(lsData) : [];
    projects = projects.filter((x: any) => x.id !== projectId);
    localStorage.setItem("allvatronics_projects", JSON.stringify(projects));
  } catch {}

  if (!isGoogleCloudReady() || !projectId || !/^[a-zA-Z0-9_\-]+$/.test(projectId) || projectId.length > 128) {
    return;
  }

  try {
    const docRef = doc(db, "projects", projectId);
    const snap = await getDoc(docRef);
    // If document does not exist in Firestore (stale cache / already deleted) or belongs to another account, skip remote delete cleanly
    if (!snap.exists() || snap.data()?.ownerId !== auth.currentUser?.uid) {
      return;
    }
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${projectId}`);
    throw error;
  }
};
