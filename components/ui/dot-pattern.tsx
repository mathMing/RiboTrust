"use client";

// Adapted from Dillion Verma's Dot Pattern, MIT (see licenses/magic-ui.md).
// https://21st.dev/@dillionverma/components/dot-pattern
// https://magicui.design/r/dot-pattern.json
import { useId, type SVGProps } from "react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

type DotPatternProps = SVGProps<SVGSVGElement> & {
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  cx?: number;
  cy?: number;
  cr?: number;
  glow?: boolean;
};

// One SVG tile keeps the DOM size constant while the 3D viewport resizes.
export function DotPattern({
  width = 22,
  height = 22,
  x = 0,
  y = 0,
  cx = 1,
  cy = 1,
  cr = 0.85,
  className,
  glow = false,
  ...props
}: DotPatternProps) {
  const id = useId();
  const reduceMotion = useReducedMotion();
  const fill = `url(#${id})`;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-slot="dot-pattern"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full text-slate-400/30",
        className,
      )}
      {...props}
    >
      <defs>
        {glow && (
          <radialGradient id={`${id}-gradient`}>
            <stop offset="0%" stopColor="currentColor" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        )}
        <pattern
          id={id}
          patternUnits="userSpaceOnUse"
          x={x + cx - width / 2}
          y={y + cy - height / 2}
          width={width}
          height={height}
        >
          <circle
            cx={width / 2}
            cy={height / 2}
            r={cr}
            fill={glow ? `url(#${id}-gradient)` : "currentColor"}
          />
        </pattern>
      </defs>
      {glow && !reduceMotion ? (
        <motion.rect
          width="100%"
          height="100%"
          fill={fill}
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
      ) : (
        <rect width="100%" height="100%" fill={fill} />
      )}
    </svg>
  );
}
