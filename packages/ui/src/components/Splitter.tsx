import { inlineKey, isRtl } from '../keys/direction';
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * Vertical splitter between panels, as a focusable `role="separator"` (WAI-ARIA window
 * splitter). Arrow keys resize by 16 px, Home and End go to the limits; the pointer drags.
 * Without dragging (WCAG 2.5.7) a double click gives the widest panel, and the next one the
 * narrowest.
 */
export function Splitter({
  label,
  hint,
  value,
  min,
  max,
  side,
  onChange,
}: {
  label: string;
  /** Tooltip that tells what the pointer can do. */
  hint?: string;
  /** Width of the panel in px. */
  value: number;
  min: number;
  max: number;
  /**
   * Which side of the splitter the panel is on: `left` panels grow to the right. From right to left
   * the two sides are mirrored: `left` is then the panel at the start, on the right.
   */
  side: 'left' | 'right';
  onChange: (value: number) => void;
}) {
  const drag = useRef<{ x: number; start: number } | null>(null);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const grow = side === 'left' ? 1 : -1;

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 64 : 16;
    const key = inlineKey(event);
    if (key === 'ArrowRight') onChange(clamp(value + grow * step));
    else if (key === 'ArrowLeft') onChange(clamp(value - grow * step));
    else if (event.key === 'Home') onChange(min);
    else if (event.key === 'End') onChange(max);
    else return;
    event.preventDefault();
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start: value };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const moved = (event.clientX - drag.current.x) * (isRtl(event.currentTarget) ? -1 : 1);
    onChange(clamp(drag.current.start + grow * moved));
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      title={hint}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      className={`qe-splitter qe-splitter-${side}`}
      onKeyDown={onKeyDown}
      onDoubleClick={() => {
        onChange(value < max ? max : min);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        drag.current = null;
      }}
    />
  );
}
