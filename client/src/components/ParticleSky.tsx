import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * How many dots to draw for a PM2.5 concentration (µg/m³). The dots are an honest picture of
 * the measurement, so this mapping decides what "twice as dusty" looks like on screen.
 */
export function particlesForPm25(pm25: number): number {
  // TODO(human): map PM2.5 (µg/m³) to a particle count for the sky.
  // Temporary placeholder so the hero renders; replace it with your own mapping.
  return Number.isFinite(pm25) ? 60 : 0;
}

type Particle = { x: number; y: number; r: number; depth: number; phase: number; speed: number };

const makeParticle = (): Particle => {
  const depth = 0.25 + Math.random() * 0.75; // 0.25 = far haze, 1 = close to the viewer
  return {
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + depth * 2.8,
    depth,
    phase: Math.random() * Math.PI * 2,
    speed: 0.004 + Math.random() * 0.01,
  };
};

/**
 * Canvas field of drifting dust. Three things move it: a slow float (seamless loop), the mouse
 * (near dots shift more than far ones: parallax) and page scroll. It stops drawing when off-screen
 * or when the tab is hidden, and draws one still frame under reduced motion.
 */
export function ParticleSky({ pm25, tint }: { pm25: number; tint: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const target = useRef(0);
  const tintRef = useRef(tint);
  tintRef.current = tint;
  target.current = Math.max(0, Math.round(particlesForPm25(pm25)));

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = prefersReducedMotion();
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (reduced) draw(0);
    };

    const draw = (time: number) => {
      // Grow or shrink toward the target a few dots per frame, so a station change "settles".
      const list = particles.current;
      const gap = target.current - list.length;
      if (gap > 0) for (let i = 0; i < Math.min(gap, reduced ? gap : 4); i++) list.push(makeParticle());
      else if (gap < 0) list.splice(0, Math.min(-gap, reduced ? -gap : 4));

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      const scroll = window.scrollY;
      context.clearRect(0, 0, width, height);
      context.fillStyle = tintRef.current;
      for (const p of list) {
        const t = time * p.speed * 0.06;
        const drift = reduced ? 0 : Math.sin(t + p.phase) * 14 * p.depth;
        const rise = reduced ? 0 : (t * 4 * p.depth) % (height + 40);
        let x = p.x * width + drift + pointer.x * 22 * p.depth;
        let y = p.y * height - rise - scroll * 0.18 * p.depth + pointer.y * 14 * p.depth;
        x = ((x % width) + width) % width;
        y = ((y % (height + 40)) + height + 40) % (height + 40) - 20;
        context.globalAlpha = 0.22 + p.depth * 0.5;
        context.beginPath();
        context.arc(x, y, p.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const loop = (time: number) => {
      draw(time);
      if (visible && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (!reduced) frame = requestAnimationFrame(loop);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = canvas.getBoundingClientRect();
      pointer.tx = (event.clientX - rect.left) / rect.width - 0.5;
      pointer.ty = (event.clientY - rect.top) / rect.height - 0.5;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    const sizeObserver = new ResizeObserver(resize);
    const onVisibility = () => !document.hidden && visible && start();

    const redraw = () => draw(0);
    canvas.addEventListener("aw-redraw", redraw);
    sizeObserver.observe(canvas);
    observer.observe(canvas);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    resize();
    if (reduced) draw(0);
    else start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("aw-redraw", redraw);
    };
  }, []);

  // Under reduced motion there is no loop, so redraw when the data changes.
  useEffect(() => {
    if (!prefersReducedMotion()) return;
    canvasRef.current?.dispatchEvent(new Event("aw-redraw"));
  }, [pm25, tint]);

  return <canvas ref={canvasRef} className="aw-sky-canvas" aria-hidden="true" />;
}
