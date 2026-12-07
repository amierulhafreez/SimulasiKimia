export type XRRefSpaceType = 'local-floor' | 'local';

export interface WebXRSupportResult {
  supported: boolean;
  reason?: string;
}

export async function checkWebXRSupport(): Promise<WebXRSupportResult> {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Persekitaran pelayar tidak dikesan.' };
  }
  if (!window.isSecureContext) {
    return {
      supported: false,
      reason: 'WebXR memerlukan sambungan HTTPS yang selamat.',
    };
  }
  const navAny = navigator as any;
  if (!navAny?.xr?.isSessionSupported) {
    return {
      supported: false,
      reason: 'Pelayar ini tidak menyokong WebXR. Sila buka menggunakan Pico Browser atau pelayar VR.',
    };
  }
  try {
    const supported = await navAny.xr.isSessionSupported('immersive-vr');
    if (!supported) {
      return {
        supported: false,
        reason: 'Sesi immersive-vr tidak disokong pada peranti/pelayar ini.',
      };
    }
    return { supported: true };
  } catch {
    return {
      supported: false,
      reason: 'Gagal menyemak sokongan WebXR pada pelayar ini.',
    };
  }
}

export async function startWebXRSession(renderer: any): Promise<{
  session: any;
  referenceSpaceType: XRRefSpaceType;
}> {
  const navAny = navigator as any;
  if (!renderer || !navAny?.xr?.requestSession) {
    throw new Error('WebXR tidak disokong pada pelayar ini.');
  }

  renderer.xr.enabled = true;
  if (typeof renderer.xr.setFramebufferScaleFactor === 'function') {
    renderer.xr.setFramebufferScaleFactor(1.0);
  }

  // Try progressive feature sets so Pico Browser (with or without hand-tracking / floor boundary) never fails
  const featureAttempts: any[] = [
    { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] },
    { optionalFeatures: ['local-floor', 'bounded-floor'] },
    { optionalFeatures: ['local-floor'] },
    {},
  ];

  let session: any = null;
  let lastErr: unknown = null;

  for (const initOpts of featureAttempts) {
    try {
      session = await navAny.xr.requestSession('immersive-vr', initOpts);
      break;
    } catch (err) {
      lastErr = err;
    }
  }

  if (!session) {
    throw lastErr || new Error('Gagal memulakan sesi WebXR.');
  }

  // Negotiate reference space before Three.js setSession() so 3DoF/seated Pico mode falls back cleanly to 'local'
  let referenceSpaceType: XRRefSpaceType = 'local-floor';
  try {
    await session.requestReferenceSpace('local-floor');
    renderer.xr.setReferenceSpaceType('local-floor');
  } catch {
    try {
      await session.requestReferenceSpace('local');
      renderer.xr.setReferenceSpaceType('local');
      referenceSpaceType = 'local';
    } catch (refErr) {
      await session.end().catch(() => {});
      throw refErr;
    }
  }

  await renderer.xr.setSession(session);
  return { session, referenceSpaceType };
}

export function formatWebXRError(err: unknown): string {
  if (!window.isSecureContext) {
    return 'WebXR memerlukan HTTPS. Pastikan URL bermula dengan https://.';
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const name = err instanceof Error ? err.name : '';

  if (name === 'SecurityError') {
    return 'Akses WebXR disekat oleh pelayar. Pastikan kebenaran VR dibenarkan dalam Pico Browser.';
  }
  if (name === 'NotAllowedError') {
    return 'Kebenaran VR ditolak. Sila tekan butang Masuk VR sekali lagi dan benarkan akses.';
  }
  if (name === 'InvalidStateError') {
    return 'Sesi VR lain masih aktif. Tutup tab/sesi VR lain dan cuba semula.';
  }
  if (name === 'NotSupportedError' || msg.toLowerCase().includes('not supported')) {
    return 'Peranti atau mod pelayar semasa tidak menyokong immersive-vr (pastikan Desktop Mode dimatikan di Pico Browser).';
  }
  return msg
    ? `Gagal memasuki mod VR: ${msg}`
    : 'Gagal memasuki mod VR. Pastikan anda menggunakan Pico Browser dengan HTTPS.';
}
