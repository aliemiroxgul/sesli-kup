import type { CameraSource } from '../camera/camera';
import type { MediaProblem } from '../guide/phrases.voice';

const PROBLEMS: Record<string, MediaProblem> = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'missing',
  OverconstrainedError: 'missing',
  NotReadableError: 'busy',
  AbortError: 'busy',
};

export function mediaProblem(error: unknown): MediaProblem {
  return PROBLEMS[(error as { name?: string } | undefined)?.name ?? ''] ?? 'other';
}

/** Kamera açılmadan önce bilinen engeller. */
export function mediaBlocked(
  secure = globalThis.isSecureContext,
  devices: MediaDevices | undefined = globalThis.navigator?.mediaDevices,
): MediaProblem | undefined {
  if (!secure) return 'insecure';
  return typeof devices?.getUserMedia === 'function' ? undefined : 'unsupported';
}

/**
 * Kamerayı açar. İlk açılışta mikrofon izni de aynı pencerede istenir: görmeyen kullanıcı art arda
 * iki izin penceresiyle uğraşmaz. Mikrofon yoksa ya da izin verilmezse kamera tek başına denenir.
 */
export async function openCamera(source: CameraSource, askMicrophone: boolean): Promise<MediaProblem | undefined> {
  const blocked = mediaBlocked();
  if (blocked) return blocked;
  if (askMicrophone) {
    try {
      const both = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      both.getTracks().forEach((track) => track.stop());
    } catch {
      // Hangisinin reddedildiği buradan anlaşılmaz; kamera aşağıda, mikrofon dinlemede denenir.
    }
  }
  try {
    await source.start();
    return undefined;
  } catch (error) {
    source.stop();
    return mediaProblem(error);
  }
}
