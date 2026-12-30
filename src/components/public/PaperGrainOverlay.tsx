/**
 * Tekstur kertas katun analog berbasis SVG feTurbulence tileable data-URI.
 * Di-cache satu kali sebagai tile 180x180 sehingga ringan di GPU.
 */
export function PaperGrainOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 editorial-paper-grain"
    />
  );
}
