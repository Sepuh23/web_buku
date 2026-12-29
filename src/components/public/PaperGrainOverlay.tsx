/**
 * Tekstur serat kertas matte:
 * - Di desktop (>= md): SVG feTurbulence statis ultra-ringan.
 * - Di HP (< md): dimatikan (diganti tile micro-grain CSS statis super ringan) agar GPU Android tidak
 *   merasterisasi ulang SVG filter setiap frame scroll.
 */
export function PaperGrainOverlay() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 md:hidden opacity-[0.025] mobile-paper-tile"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 hidden md:block opacity-[0.03]"
      >
        <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <filter id="suka-cerita-paper-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.78"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect
            width="100%"
            height="100%"
            filter="url(#suka-cerita-paper-grain)"
          />
        </svg>
      </div>
    </>
  );
}
