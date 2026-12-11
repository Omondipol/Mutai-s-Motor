import React, { useId } from 'react';
import { cn } from '../../lib/format';

interface CarLineArtIllustrationProps {
  tone?: 'light' | 'dark';
  className?: string;
}

const ROAD_DASH_OFFSETS = [0, 48, 96, 144, 192, 240, 288, 336];
const WHEEL_SPOKE_ANGLES = [0, 72, 144, 216, 288];

function CarWheel({
  cx,
  cy,
  lineColor,
  fillColor,
  brassColor,
}: {
  cx: number;
  cy: number;
  lineColor: string;
  fillColor: string;
  brassColor: string;
}) {
  return (
    <g transform={`translate(${cx} ${cy})`}>
      {/* Outer tyre & inner wheel well */}
      <circle r="17.5" fill={fillColor} stroke={lineColor} strokeWidth="2.1" />
      <circle r="12" fill="none" stroke={brassColor} strokeWidth="1.6" />

      {/* Rotating brass spokes & tread tick marks */}
      <g className="mm-car-wheel-spin" data-testid="car-illustration-wheel">
        {WHEEL_SPOKE_ANGLES.map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <line
              x1="0"
              y1="-3.5"
              x2="0"
              y2="-11"
              stroke={brassColor}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1="-14.2"
              x2="0"
              y2="-15.8"
              stroke={lineColor}
              strokeWidth="1.35"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
        ))}
        <circle r="3.2" fill={brassColor} />
        <circle r="1.2" fill={fillColor} />
      </g>
    </g>
  );
}

/**
 * Clean geometric line-art car in Mutai Motors brass & midnight with smooth
 * GPU-only looping animation (wheels rolling + soft road lines moving).
 */
export function CarLineArtIllustration({
  tone = 'light',
  className,
}: CarLineArtIllustrationProps) {
  const clipId = useId();
  const isDark = tone === 'dark';

  const bodyStroke = isDark ? '#F5F3EE' : '#0E1116';
  const bodyFill = isDark ? '#0E1116' : '#FAF8F4';
  const cabinFill = isDark ? '#1C222B' : '#FFFFFF';
  const wheelWellFill = isDark ? '#0E1116' : '#FFFFFF';
  const brass = '#B8935A';
  const brassRich = isDark ? '#C9A46D' : '#8C6B35';
  const roadBase = isDark ? 'rgba(245, 243, 238, 0.22)' : 'rgba(14, 17, 22, 0.16)';
  const auraFill = isDark ? 'rgba(184, 147, 90, 0.12)' : 'rgba(184, 147, 90, 0.13)';

  return (
    <div
      className={cn('relative mx-auto w-full max-w-[272px] sm:max-w-[304px] select-none', className)}
      aria-hidden="true"
      data-testid="car-line-art-illustration"
      data-tone={tone}
    >
      <svg
        viewBox="0 0 320 138"
        width="320"
        height="138"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto overflow-hidden block"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="18" y="114" width="284" height="16" rx="4" />
          </clipPath>
        </defs>

        {/* Soft architectural brass halo behind chassis */}
        <ellipse cx="160" cy="88" rx="116" ry="30" fill={auraFill} />

        {/* Ground line + clipped moving soft road dashes */}
        <line
          x1="20"
          y1="119.5"
          x2="300"
          y2="119.5"
          stroke={roadBase}
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        <g clipPath={`url(#${clipId})`}>
          <g className="mm-car-road-scroll" data-testid="car-illustration-road">
            {ROAD_DASH_OFFSETS.map((offset) => (
              <g key={offset} transform={`translate(${offset} 0)`}>
                <line
                  x1="0"
                  y1="125"
                  x2="22"
                  y2="125"
                  stroke={brass}
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  opacity={isDark ? '0.82' : '0.72'}
                />
                <line
                  x1="31"
                  y1="125"
                  x2="38"
                  y2="125"
                  stroke={roadBase}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        </g>

        {/* Gently suspended touring SUV / crossover body */}
        <g className="mm-car-body-bob">
          {/* Roof rails in brass */}
          <path
            d="M104 42.5C128 38.5 162 38.5 186 42.5"
            stroke={brassRich}
            strokeWidth="1.75"
            strokeLinecap="round"
          />

          {/* Main silhouette */}
          <path
            d="M46 98L42 86C41.2 82.8 43.2 79.4 46.2 77.6L55 72.5L78 49.5C82.4 45.2 88.2 43 94.4 43H184.5C192.6 43 200.2 46.8 205.2 53.2L221.5 72.5L263 77.2C271.2 78.2 276.8 83.2 277.5 90.2L278 96.5C278 100 275.4 102.5 272 102.5H245.5C243.8 89.2 233.6 80 222 80C210.4 80 200.2 89.2 198.5 102.5H119.5C117.8 89.2 107.6 80 96 80C84.4 80 74.2 89.2 72.5 102.5H51.5C48.4 102.5 46.6 100.6 46 98Z"
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Side glasshouse */}
          <path
            d="M84 68.5L97 51.5H181.5C186.8 51.5 191.8 54 195.2 58.2L204.2 68.5H84Z"
            fill={cabinFill}
            stroke={bodyStroke}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* B & C pillars */}
          <line x1="138" y1="51.5" x2="136.5" y2="68.5" stroke={bodyStroke} strokeWidth="1.6" />
          <line x1="176" y1="51.5" x2="178.5" y2="68.5" stroke={bodyStroke} strokeWidth="1.5" />

          {/* Brass shoulder trim & door handles */}
          <path
            d="M57 76.5H258"
            stroke={brass}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.92"
          />
          <line x1="122" y1="81.5" x2="132" y2="81.5" stroke={brassRich} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="164" y1="81.5" x2="174" y2="81.5" stroke={brassRich} strokeWidth="1.8" strokeLinecap="round" />

          {/* Front headlamp & rear lamp accents in brass */}
          <path
            d="M265 81.5H275.5"
            stroke={brass}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M44 82.5L51 81"
            stroke={brassRich}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Side mirror */}
          <path
            d="M196 67.5L204.5 64.5L206 70.5L197 71"
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Wheels */}
        <CarWheel
          cx={96}
          cy={102}
          lineColor={bodyStroke}
          fillColor={wheelWellFill}
          brassColor={brass}
        />
        <CarWheel
          cx={222}
          cy={102}
          lineColor={bodyStroke}
          fillColor={wheelWellFill}
          brassColor={brass}
        />
      </svg>
    </div>
  );
}
