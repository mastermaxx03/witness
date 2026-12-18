import { useId } from "react";

const redactions = [
  "M0 0h190 M0 13h144 M0 26h70 M0 47h88 m16 0h110 M0 60h45 m12 0h140 M0 73h164 M0 86h44",
  "M0 0h155 M0 13h196 M0 26h118 M0 39h65 m14 0h110 M0 52h96",
  "M0 0h64 m12 0h140 M0 13h188 M0 26h102 M0 47h96 M0 60h172 M0 73h136 M0 86h54",
  "M0 0h86 M0 13h188 M0 26h138 M0 39h72 M0 52h38 m12 0h124",
];

export function FilmStripBackdrop({ quiet = false }: { quiet?: boolean }) {
  const id = useId();

  return (
    <div
      aria-hidden="true"
      className={`film-backdrop pointer-events-none absolute inset-0 -z-10 hidden select-none overflow-hidden font-mono lg:block ${quiet ? "opacity-50" : ""}`}
    >
      {["left", "right"].map((side) => {
        const right = side === "right";
        const strip = id + side;
        return (
          <svg key={side} className="film-strip" width="100%" height="100%">
            <defs>
              <pattern
                id={strip + "holes"}
                width="42"
                height="39"
                patternUnits="userSpaceOnUse"
              >
                <rect
                  className="film-hole"
                  x="14"
                  y="10"
                  width="22"
                  height="16"
                  rx="4"
                />
              </pattern>
              <pattern
                id={strip}
                width="320"
                height="1024"
                patternUnits="userSpaceOnUse"
              >
                {["A", "B", "C", "D"].map((letter, index) => {
                  const number = "0" + (index + 1);
                  return (
                    <g key={letter} transform={`translate(0 ${index * 256})`}>
                      <rect
                        className="film-frame"
                        x="42"
                        width="278"
                        height="240"
                        rx="5"
                      />
                      <g
                        className="film-edge"
                        transform={
                          right
                            ? "translate(6 8) rotate(90) scale(1 -1)"
                            : "translate(9 232) rotate(-90)"
                        }
                      >
                        <text>WITNESS {number}</text>
                        <text x="70">EXHIBIT {letter}</text>
                        <text x="137">FRAME {number}</text>
                        <text x="190">REEL 01</text>
                      </g>
                      {[0, 1].map((citation) => (
                        <g
                          key={citation}
                          transform={`translate(57 ${20 + citation * 128})`}
                        >
                          <text
                            transform={right ? "scale(-1 1)" : undefined}
                            textAnchor={right ? "end" : "start"}
                            fontSize="10"
                          >
                            [{citation + 1}]
                          </text>
                          <path
                            transform="translate(0 13)"
                            d={
                              redactions[
                                (2 * index + citation + (right ? 2 : 0)) %
                                  redactions.length
                              ]
                            }
                            stroke="currentColor"
                            strokeWidth="9"
                          />
                        </g>
                      ))}
                    </g>
                  );
                })}
              </pattern>
            </defs>
            <rect width="42" height="100%" fill={`url(#${strip}holes)`} />
            <rect width="100%" height="100%" fill={`url(#${strip})`} />
          </svg>
        );
      })}
    </div>
  );
}
