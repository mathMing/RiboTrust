import type { Mode } from "@/lib/stage";
import { useId } from "react";

export function Preview({ mode }: { mode: Mode }) {
  const id = useId();
  return (
    <svg
      width="64"
      height="44"
      viewBox="0 0 68 46"
      aria-hidden="true"
      className="mini"
    >
      <defs>
        <linearGradient id={id + "a"} x1="0" x2="0.7" y1="0" y2="1">
          <stop stopColor="#acf9f1" />
          <stop offset=".52" stopColor="#45d8d0" />
          <stop offset="1" stopColor="#1b8687" />
        </linearGradient>
        <linearGradient id={id + "b"} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#094858" />
          <stop offset="1" stopColor="#30b2ad" />
        </linearGradient>
        <radialGradient id={id + "s"} cx=".32" cy=".23" r=".8">
          <stop stopColor="#c1fff7" />
          <stop offset=".27" stopColor="#70d7d5" />
          <stop offset=".7" stopColor="#36979c" />
          <stop offset="1" stopColor="#184351" />
        </radialGradient>
      </defs>
      {mode === "ribbon" ? (
        <g transform="rotate(-22,34,22)">
          <path
            d="M11 14Q21 10 31 28Q37 39 46 31Q53 26 57 12L51 10Q43 36 37 26Q22 2 11 10Z"
            fill={"url(#" + id + "b)"}
          />
          <path
            d="M8 14C18 0 23 25 27 31C33 41 41 38 45 26L41 23C36 35 33 25 29 16C25 6 14 1 8 14Z"
            fill={"url(#" + id + "b)"}
          />
          <path
            d="M7 29C21 40 19 6 34 7C51 7 45 39 61 22C52 43 41 23 37 16C31 5 25 53 7 29Z"
            fill={"url(#" + id + "a)"}
          />
        </g>
      ) : (
        <>
          {mode === "stick" && (
            <path
              d="M9 31 23 18 37 29 55 16 M23 18 21 7 M37 29 42 40 M55 16 53 7"
              stroke="#78a6b1"
              strokeWidth="3.4"
            />
          )}
          {(mode === "stick"
            ? [
                [9, 31, 4.5],
                [23, 18, 7],
                [37, 29, 6],
                [55, 16, 5.7],
                [21, 7, 3.6],
                [42, 40, 3.5],
                [53, 7, 3],
              ]
            : [
                [23, 17, 10],
                [34, 11, 7],
                [45, 18, 9],
                [51, 28, 7],
                [27, 30, 10],
                [17, 25, 7],
                [38, 29, 11],
                [31, 20, 10],
                [45, 23, 7],
              ]
          ).map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={"url(#" + id + "s)"} />
          ))}
        </>
      )}
    </svg>
  );
}

export function ChainIcon({ protein }: { protein: boolean }) {
  return (
    <svg
      width="29"
      height="29"
      viewBox="0 0 32 32"
      aria-hidden="true"
      stroke="currentColor"
      fill="none"
      strokeWidth="2.3"
      strokeLinecap="round"
    >
      {protein ? (
        <>
          <path d="M2 20C6 1 14 10 12 20C11 27 7 27 7 22C7 14 18 3 21 14S16 28 15 21C14 12 26 9 26 18S30 22 30 19" />
          <path d="M4 24C14 15 18 34 25 23" opacity=".56" />
        </>
      ) : (
        <>
          <path d="M8 3C7 15 26 15 24 29M21 3C24 15 7 15 10 29" />
          <path
            d="m9 7 12-1M12 11l7-1m-6 10 8-2M10 25l13-2"
            strokeWidth="1.5"
          />
        </>
      )}
    </svg>
  );
}
