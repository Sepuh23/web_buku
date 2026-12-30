import { getPublicSiteSettings } from "@/lib/queries/public-queries";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PaperGrainOverlay } from "@/components/public/PaperGrainOverlay";
import { PublicMotionShell } from "@/components/public/PublicMotionShell";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getPublicSiteSettings();

  return (
    <PublicMotionShell>
      <div
        id="top"
        className="relative min-h-[100dvh] flex flex-col bg-[var(--bg-paper)] text-ink overflow-x-clip"
      >
        <PaperGrainOverlay />
        <PublicHeader settings={settings} />
        <div className="relative z-10 flex-1">{children}</div>
        <PublicFooter settings={settings} />
      </div>
    </PublicMotionShell>
  );
}
