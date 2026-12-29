/**
 * Micro-haptic ringan yang 100% aman di iOS Safari & Android.
 * Tidak pernah melempar error pada browser yang tidak mendukung navigator.vibrate.
 */
export function triggerMicroHaptic(durationMs = 8): void {
  if (typeof navigator === "undefined") return;
  try {
    if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Abaikan jika browser membatasi Vibration API
  }
}
