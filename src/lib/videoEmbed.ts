/**
 * Detects whether the app is currently running inside an AI Studio preview
 * iframe/host where Chrome blocks external YouTube embeds at the browser level.
 */
export function isPreviewIframeHost(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const host = String(window.location.hostname || '').toLowerCase();
    if (
      host.includes('aistudio.google.com') ||
      host.startsWith('ais-dev-') ||
      host.startsWith('ais-pre-') ||
      host.includes('.usercontent.goog') ||
      host.includes('webcontainer-api.io')
    ) {
      return true;
    }

    const referrer = String(document.referrer || '').toLowerCase();
    if (
      referrer.includes('aistudio.google.com') ||
      referrer.includes('ai.studio')
    ) {
      return true;
    }

    const ancestors = (window.location as any)?.ancestorOrigins;
    if (ancestors && typeof ancestors.length === 'number') {
      for (let i = 0; i < ancestors.length; i += 1) {
        const origin = String(ancestors[i] || '').toLowerCase();
        if (origin.includes('aistudio.google.com') || origin.includes('ai.studio')) {
          return true;
        }
      }
    }

    // If framed inside another origin and we cannot safely verify it allows embeds
    if (window.self !== window.top && host.includes('.run.app')) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}
