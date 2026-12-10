import type { CSSProperties, ReactNode } from "react";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { ParticleSky } from "@/components/ParticleSky";

/** Sky colours per AQI band: clear blue when the air is good, ochre haze and bruised grey when it is not. */
const SKIES: Record<string, { top: string; bottom: string; dust: string }> = {
  good: { top: "#86c6ea", bottom: "#eaf5fb", dust: "#3d6a86" },
  moderate: { top: "#a9cbdc", bottom: "#f3efdf", dust: "#6a6448" },
  sensitive: { top: "#c4c1ad", bottom: "#f2e5cd", dust: "#6f5a37" },
  unhealthy: { top: "#b5a493", bottom: "#ecd8c5", dust: "#5e4434" },
  "very-unhealthy": { top: "#9b8a92", bottom: "#e4d2d4", dust: "#4b3440" },
  hazardous: { top: "#7d6c71", bottom: "#d9c6c3", dust: "#3a2328" },
};

export function SkyHero({
  stationId,
  stationName,
  statusKey,
  statusLabel,
  statusColor,
  advice,
  pm25,
  meta,
  actions,
}: {
  stationId: number;
  stationName: string;
  statusKey: string;
  statusLabel: string;
  statusColor: string;
  advice: string;
  pm25: number;
  meta: ReactNode;
  actions: ReactNode;
}) {
  const sky = SKIES[statusKey] ?? SKIES.moderate;
  const style = {
    "--aw-sky-top": sky.top,
    "--aw-sky-bottom": sky.bottom,
    "--aw-status": statusColor,
  } as CSSProperties;

  return (
    <section className="aw-sky" style={style} aria-labelledby="aw-sky-title">
      <ParticleSky pm25={pm25} tint={sky.dust} />
      {/* key: replay the reveal whenever another area is chosen */}
      <div className="aw-sky-copy" key={stationId}>
        <h1 id="aw-sky-title" className="aw-sky-title">
          <SplitReveal text={stationName} className="aw-sky-place" />
          <span className="aw-sky-sentence">
            <SplitReveal text="đang thở bầu không khí" delay={180} />{" "}
            <span className="aw-sky-status">
              <SplitReveal text={`${statusLabel.toLowerCase()}.`} delay={420} />
            </span>
          </span>
        </h1>
        <p className="aw-sky-advice">{advice}</p>
        <div className="aw-sky-foot">
          <div className="aw-sky-meta">{meta}</div>
          <div className="aw-sky-actions">{actions}</div>
        </div>
      </div>
      <p className="aw-sky-legend">
        Mỗi chấm bụi trên nền trời tỉ lệ với PM2.5 hiện tại: <strong>{pm25.toFixed(1)} µg/m³</strong>
      </p>
    </section>
  );
}
