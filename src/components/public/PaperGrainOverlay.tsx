/**
 * Tekstur serat kertas matte statis ultra-ringan:
 * Menggunakan micro-tile CSS murni (tanpa live SVG <feTurbulence> full-viewport)
 * sehingga 0 beban rasterisasi filter GPU saat scroll di HP maupun desktop.
 */
export function PaperGrainOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 opacity-[0.025] md:opacity-[0.03] mobile-paper-tile"
    />
  );
}
