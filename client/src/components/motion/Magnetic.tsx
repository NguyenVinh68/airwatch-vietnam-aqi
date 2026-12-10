import { useRef, type ReactNode, type PointerEvent } from "react";

/**
 * Magnetic hover: the inner layer leans toward a mouse pointer. Only the inner span moves,
 * so the hit area stays still and the pointer cannot "chase" the button out from under itself.
 */
export function Magnetic({ children, strength = 0.28 }: { children: ReactNode; strength?: number }) {
  const inner = useRef<HTMLSpanElement>(null);
  const move = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== "mouse" || !inner.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) * strength;
    const y = (event.clientY - rect.top - rect.height / 2) * strength;
    inner.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };
  const reset = () => {
    if (inner.current) inner.current.style.transform = "";
  };
  return (
    <span className="aw-magnetic" onPointerMove={move} onPointerLeave={reset}>
      <span className="aw-magnetic-inner" ref={inner}>
        {children}
      </span>
    </span>
  );
}
