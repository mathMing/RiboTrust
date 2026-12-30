// Four small vector illustrations. Decorative geometry, independent of the data.
export function Graphics({ variant: n }: { variant: number }) {
  const id = "instrument" + n,
    color = ["#57ffe0", "#c4afff", "#71bcff", "#edb9ff"][n];
  const paint = "url(#" + id + ")";
  const seq = (k: number) => Array.from({ length: k }, (_, i) => i);
  return (
    <svg
      className="instrument"
      aria-hidden="true"
      viewBox="0 0 152 82"
      fill="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#f2ffff" />
          <stop offset=".39" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity=".18" />
        </linearGradient>
        <linearGradient id={id + "b"} x1="0" y1="0" x2=".1" y2="1">
          <stop stopColor={color} stopOpacity=".58" />
          <stop offset="1" stopColor={color} stopOpacity=".02" />
        </linearGradient>
      </defs>
      {n === 0 && (
        <g transform="translate(2,1)">
          <path
            d="M6 69H138M6 52H138M6 35H138M6 18H138"
            stroke={color}
            strokeDasharray="2 5"
            strokeOpacity=".19"
          />
          {seq(18).map((i) => (
            <path
              key={i}
              d={
                "M5 " +
                (57 + i * 0.55) +
                " C 23 46 24 " +
                (20 + i * 2) +
                " 45 " +
                (34 + i * 1.4) +
                " S80 " +
                (2 + i * 3.5) +
                " 99 " +
                (18 + i * 1.45) +
                " S123 " +
                (50 + i * 0.6) +
                " 148 " +
                (15 + i * 2)
              }
              stroke={paint}
              strokeOpacity={1 - i * 0.043}
              strokeWidth={i === 0 ? 2 : 0.8}
            />
          ))}
          <circle cx="99" cy="18" r="3.5" fill={color} />
          <circle cx="99" cy="18" r="7" stroke={color} strokeOpacity=".33" />
        </g>
      )}
      {n === 1 && (
        <g stroke={paint} transform="translate(65 41) rotate(-18)">
          {seq(34).map((i) => (
            <ellipse
              key={i}
              rx="43"
              ry="18"
              opacity={0.45 + i * 0.015}
              transform={
                "rotate(" +
                i * 5.2 +
                ") translate(" +
                (i - 16) * 0.69 +
                " 0) scale(1 .98)"
              }
              strokeWidth=".88"
            />
          ))}
        </g>
      )}
      {n === 2 && (
        <g transform="translate(-5 0)">
          {[2, 1, 0].map((i) => (
            <g key={i} transform={"translate(0 " + i * 13 + ")"}>
              <path
                d="M21 23L68 5L119 23V29L70 50L21 29Z"
                fill={"url(#" + id + "b)"}
                stroke={paint}
              />
              <path
                d="M21 23L70 43L119 23M70 43V50"
                stroke={color}
                strokeWidth="1.3"
              />
              {seq(8).map((j) => (
                <path
                  key={j}
                  d={"M" + (26 + j * 6) + " " + (25 + j * 2.5) + "l48 -19"}
                  stroke={color}
                  strokeOpacity=".64"
                  strokeWidth=".6"
                />
              ))}
            </g>
          ))}
        </g>
      )}
      {n === 3 && (
        <g>
          {seq(22).map((i) => (
            <g key={i} transform={"translate(0 " + i * 1.6 + ")"}>
              <path
                d="M8 17 Q30 -1 55 27 T101 23 T145 13"
                stroke={paint}
                strokeOpacity={0.96 - i * 0.03}
              />
              <path
                d="M8 30 Q30 55 55 24 T101 25 T145 37"
                stroke="#66eeea"
                strokeOpacity={0.92 - i * 0.03}
              />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
