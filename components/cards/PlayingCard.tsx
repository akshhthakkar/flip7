'use client';

import React from 'react';
import { CornerUpRight, Layers, Lock, Shield, Zap } from 'lucide-react';
import { getNumberWord } from '@/lib/game/deck';
import type { GameCard, PowerType } from '@/lib/game/types';
import { cn } from '@/lib/utils';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<CardSize, string> = {
  xs: 'w-[50px] h-[72px] rounded-[6px]',
  sm: 'w-[70px] h-[100px] rounded-[8px]',
  md: 'w-[98px] h-[140px] rounded-[11px]',
  lg: 'w-[126px] h-[180px] rounded-[13px]',
  xl: 'w-[158px] h-[226px] rounded-[16px]',
};

// Palette inspired directly by the user's vintage Art Deco card sheet
const NUMBER_PALETTE: Record<
  number,
  { fill: string; fanLight: string; fanDark: string; trim: string }
> = {
  0: { fill: '#E02D82', fanLight: '#F48AB8', fanDark: '#C11E6B', trim: '#D95D94' },
  1: { fill: '#8B7F77', fanLight: '#C8BFB9', fanDark: '#6E635C', trim: '#9C9088' },
  2: { fill: '#B8D62E', fanLight: '#DCED7A', fanDark: '#8AA418', trim: '#A3BF22' },
  3: { fill: '#D44B6E', fanLight: '#EB97AD', fanDark: '#AB2E4F', trim: '#C64062' },
  4: { fill: '#2BB3BD', fanLight: '#8ADEE4', fanDark: '#1C8A93', trim: '#2FA1AA' },
  5: { fill: '#29A858', fanLight: '#80D9A0', fanDark: '#1B7D3E', trim: '#26944F' },
  6: { fill: '#8F4CA8', fanLight: '#C79BD6', fanDark: '#6B3182', trim: '#85469C' },
  7: { fill: '#CF7474', fanLight: '#E8B3B3', fanDark: '#A85252', trim: '#C26969' },
  8: { fill: '#76C26D', fanLight: '#B6E2B0', fanDark: '#4F9648', trim: '#69B061' },
  9: { fill: '#EF8428', fanLight: '#F7BE88', fanDark: '#C7630F', trim: '#E07920' },
  10: { fill: '#DC2F2E', fanLight: '#F18E8D', fanDark: '#A91D1C', trim: '#CE2A29' },
};

const POWER_STYLES: Record<
  PowerType,
  {
    bg: string;
    bgDark: string;
    accent: string;
    text: string;
    caption: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    label: string;
  }
> = {
  SHIELD: {
    bg: '#E65349',
    bgDark: '#BE342B',
    accent: '#FCE2DF',
    text: '#C83B32',
    caption: 'SAVES ONE DUPLICATE',
    Icon: Shield,
    label: 'SHIELD',
  },
  PRESSURE: {
    bg: '#F3DC3B',
    bgDark: '#CFB618',
    accent: '#FFF6BF',
    text: '#7B6908',
    caption: 'TARGET DRAWS TWO',
    Icon: Layers,
    label: 'PRESSURE',
  },
  LOCK: {
    bg: '#6CC4EC',
    bgDark: '#3E9BC7',
    accent: '#E0F4FD',
    text: '#1D6B91',
    caption: 'BANKS ACTIVE PLAYER',
    Icon: Lock,
    label: 'LOCK',
  },
  REDIRECT: {
    bg: '#9577E6',
    bgDark: '#6A4BC2',
    accent: '#EAE3FD',
    text: '#4B2E9E',
    caption: 'PASS NEXT DRAW',
    Icon: CornerUpRight,
    label: 'REDIRECT',
  },
};

function DecoNotchedFrame({
  stroke = '#1C2220',
  railColor = '#D8B767',
}: {
  stroke?: string;
  railColor?: string;
}) {
  return (
    <g aria-hidden="true">
      {/* Outer hairline border */}
      <rect x="4" y="4" width="132" height="192" rx="8" fill="none" stroke={stroke} strokeWidth="1.2" opacity="0.28" />
      {/* Classic notched Art Deco inner border */}
      <path
        d="M 22 10 L 118 10 A 12 12 0 0 0 130 22 L 130 178 A 12 12 0 0 0 118 190 L 22 190 A 12 12 0 0 0 10 178 L 10 22 A 12 12 0 0 0 22 10 Z"
        fill="none"
        stroke={railColor}
        strokeWidth="3.5"
      />
      <path
        d="M 22 10 L 118 10 A 12 12 0 0 0 130 22 L 130 178 A 12 12 0 0 0 118 190 L 22 190 A 12 12 0 0 0 10 178 L 10 22 A 12 12 0 0 0 22 10 Z"
        fill="none"
        stroke={stroke}
        strokeWidth="1.2"
      />
      {/* Corner inner square ticks */}
      <circle cx="10" cy="10" r="2.2" fill={railColor} stroke={stroke} strokeWidth="1" />
      <circle cx="130" cy="10" r="2.2" fill={railColor} stroke={stroke} strokeWidth="1" />
      <circle cx="10" cy="190" r="2.2" fill={railColor} stroke={stroke} strokeWidth="1" />
      <circle cx="130" cy="190" r="2.2" fill={railColor} stroke={stroke} strokeWidth="1" />
    </g>
  );
}

function SideScallopFan({
  side,
  fill,
  light,
  dark,
}: {
  side: 'left' | 'right';
  fill: string;
  light: string;
  dark: string;
}) {
  const tx = side === 'left' ? 'translate(0, 100)' : 'translate(140, 100) scale(-1, 1)';
  const petals = [
    { angle: -65, color: dark },
    { angle: -33, color: light },
    { angle: 0, color: fill },
    { angle: 33, color: light },
    { angle: 65, color: dark },
  ];
  return (
    <g transform={tx} aria-hidden="true">
      {petals.map((p, idx) => (
        <path
          key={idx}
          d="M 0 0 L 24 -7 A 25 25 0 0 1 24 7 Z"
          transform={`rotate(${p.angle})`}
          fill={p.color}
          stroke="#1C2220"
          strokeWidth="1.15"
          strokeLinejoin="round"
        />
      ))}
      <circle cx="0" cy="0" r="6" fill="#F7EED7" stroke="#1C2220" strokeWidth="1.2" />
    </g>
  );
}

function TopBottomArcFan({
  y,
  flip,
  fill,
  light,
  dark,
}: {
  y: number;
  flip?: boolean;
  fill: string;
  light: string;
  dark: string;
}) {
  const transform = flip ? `translate(70, ${y}) scale(1, -1)` : `translate(70, ${y})`;
  const petals = [
    { angle: -60, color: dark },
    { angle: -30, color: light },
    { angle: 0, color: fill },
    { angle: 30, color: light },
    { angle: 60, color: dark },
  ];
  return (
    <g transform={transform} aria-hidden="true">
      {petals.map((p, idx) => (
        <path
          key={idx}
          d="M 0 0 L -6 17 A 18 18 0 0 0 6 17 Z"
          transform={`rotate(${p.angle})`}
          fill={p.color}
          stroke="#1C2220"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      ))}
      <circle cx="0" cy="0" r="4.5" fill="#F7EED7" stroke="#1C2220" strokeWidth="1" />
    </g>
  );
}

interface PlayingCardProps {
  card: GameCard;
  size?: CardSize;
  className?: string;
  highlighted?: boolean;
  duplicate?: boolean;
}

export function PlayingCard({
  card,
  size = 'md',
  className,
  highlighted = false,
  duplicate = false,
}: PlayingCardProps) {
  const compact = size === 'xs';

  if (card.category === 'number') {
    const pal = NUMBER_PALETTE[card.value] ?? NUMBER_PALETTE[0];
    const word = getNumberWord(card.value);
    const isTwoDigit = card.value >= 10;

    return (
      <div
        role="img"
        aria-label={`Number card ${card.value}`}
        className={cn(
          'relative shrink-0 select-none overflow-hidden card-shadow transition-transform duration-150 will-change-transform',
          SIZE_CLASSES[size],
          highlighted && 'card-shadow-active',
          duplicate && 'ring-2 ring-[#E36B6B] ring-offset-2 ring-offset-[#0B1F1B]',
          className
        )}
        style={{ background: 'linear-gradient(180deg, #FAF3E2 0%, #EFE0BE 100%)' }}
      >
        <svg viewBox="0 0 140 200" className="h-full w-full block">

          {/* Top & bottom subtle accent medallions */}
          <path d="M 52 10 A 18 11 0 0 0 88 10 Z" fill={pal.fill} stroke="#1C2220" strokeWidth="1" opacity="0.9" />
          <path d="M 52 190 A 18 11 0 0 1 88 190 Z" fill={pal.fill} stroke="#1C2220" strokeWidth="1" opacity="0.9" />

          {/* Side Art Deco fans */}
          <SideScallopFan side="left" fill={pal.fill} light={pal.fanLight} dark={pal.fanDark} />
          <SideScallopFan side="right" fill={pal.fill} light={pal.fanLight} dark={pal.fanDark} />

          <DecoNotchedFrame railColor={pal.trim} />

          {/* Corner rank labels for instant table scanning */}
          {!compact && (
            <>
              <text
                x="21"
                y="31"
                fontFamily="var(--font-oswald), Oswald, sans-serif"
                fontWeight="700"
                fontSize="14"
                fill={pal.fill}
                stroke="#1C2220"
                strokeWidth="0.6"
              >
                {card.value}
              </text>
              <text
                x="119"
                y="179"
                textAnchor="end"
                fontFamily="var(--font-oswald), Oswald, sans-serif"
                fontWeight="700"
                fontSize="14"
                fill={pal.fill}
                stroke="#1C2220"
                strokeWidth="0.6"
              >
                {card.value}
              </text>
            </>
          )}

          {/* Giant double-outlined Art Deco numeral */}
          <text
            x="70"
            y={isTwoDigit ? '128' : '132'}
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={isTwoDigit ? '88' : '102'}
            letterSpacing={isTwoDigit ? '-2' : '0'}
            fill={pal.fill}
            stroke="#1C2220"
            strokeWidth="7"
            paintOrder="stroke"
          >
            {card.value}
          </text>
          <text
            x="70"
            y={isTwoDigit ? '128' : '132'}
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={isTwoDigit ? '88' : '102'}
            letterSpacing={isTwoDigit ? '-2' : '0'}
            fill={pal.fill}
            stroke="#FAF3E2"
            strokeWidth="2.4"
            paintOrder="stroke"
          >
            {card.value}
          </text>

          {/* Horizontal word banner */}
          <line x1="20" y1="147" x2="120" y2="147" stroke="#1C2220" strokeWidth="1.2" opacity="0.65" />
          <line x1="20" y1="169" x2="120" y2="169" stroke="#1C2220" strokeWidth="1.2" opacity="0.65" />
          <text
            x="70"
            y="163"
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={compact ? '17' : '14'}
            letterSpacing="2"
            fill="#1C2220"
          >
            {word}
          </text>

          {duplicate && (
            <g>
              <rect x="0" y="0" width="140" height="200" fill="rgba(218, 105, 105, 0.24)" />
              <line x1="18" y1="18" x2="122" y2="182" stroke="#B91C1C" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
              <line x1="122" y1="18" x2="18" y2="182" stroke="#B91C1C" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  if (card.category === 'modifier') {
    const caption = card.kind === 'DOUBLE' ? 'DOUBLE NUMBER SUM' : `${card.label} TO NUMBER TOTAL`;
    return (
      <div
        role="img"
        aria-label={`Modifier card ${card.label}`}
        className={cn(
          'relative shrink-0 select-none overflow-hidden card-shadow transition-transform duration-150 will-change-transform',
          SIZE_CLASSES[size],
          highlighted && 'card-shadow-active',
          className
        )}
        style={{ background: 'linear-gradient(180deg, #FBC95A 0%, #F4AD3A 50%, #E68F21 100%)' }}
      >
        <svg viewBox="0 0 140 200" className="h-full w-full block">

          {/* Subtle golden sunburst rays */}
          <g opacity="0.18" fill="#FFF7E2">
            <polygon points="70,100 0,0 26,0" />
            <polygon points="70,100 140,0 114,0" />
            <polygon points="70,100 0,200 26,200" />
            <polygon points="70,100 140,200 114,200" />
            <polygon points="70,100 140,75 140,125" />
            <polygon points="70,100 0,75 0,125" />
          </g>

          <TopBottomArcFan y={12} fill="#E05D53" light="#F59B94" dark="#B63930" />
          <TopBottomArcFan y={188} flip fill="#E05D53" light="#F59B94" dark="#B63930" />

          <DecoNotchedFrame stroke="#1C2220" railColor="#FAF0D2" />

          {!compact && (
            <>
              <text
                x="70"
                y="50"
                textAnchor="middle"
                fontFamily="var(--font-outfit), Outfit, sans-serif"
                fontWeight="700"
                fontSize="7.4"
                letterSpacing="0.8"
                fill="#2E1C07"
              >
                {caption}
              </text>
              <text
                x="70"
                y="156"
                textAnchor="middle"
                fontFamily="var(--font-outfit), Outfit, sans-serif"
                fontWeight="700"
                fontSize="7.4"
                letterSpacing="0.8"
                fill="#2E1C07"
              >
                MODIFIER CARD
              </text>
            </>
          )}

          {/* Outlined coral-red modifier value */}
          <text
            x="70"
            y="122"
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={card.label.length >= 3 ? '66' : '74'}
            letterSpacing="-1"
            fill="#DF5C52"
            stroke="#1C2220"
            strokeWidth="7"
            paintOrder="stroke"
          >
            {card.label}
          </text>
          <text
            x="70"
            y="122"
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={card.label.length >= 3 ? '66' : '74'}
            letterSpacing="-1"
            fill="#DF5C52"
            stroke="#FFF4DA"
            strokeWidth="2.5"
            paintOrder="stroke"
          >
            {card.label}
          </text>
        </svg>
      </div>
    );
  }

  // POWER CARD
  const style = POWER_STYLES[card.power];
  const PowerIcon = style.Icon;

  return (
    <div
      role="img"
      aria-label={`Power card ${card.label}`}
      className={cn(
        'relative shrink-0 select-none overflow-hidden card-shadow transition-transform duration-150 will-change-transform',
        SIZE_CLASSES[size],
        highlighted && 'card-shadow-active',
        className
      )}
      style={{ background: `linear-gradient(180deg, ${style.bg} 0%, ${style.bgDark} 100%)` }}
    >
      <svg viewBox="0 0 140 200" className="h-full w-full block">

        <DecoNotchedFrame stroke="#1C2220" railColor="#FAF1DC" />

        {/* Subtle geometric sunburst accent in corners */}
        <circle cx="38" cy="48" r="21" fill={style.accent} opacity="0.22" />
        <circle cx="102" cy="152" r="21" fill={style.accent} opacity="0.22" />

        {/* Diagonal vintage cream banner */}
        <g transform="rotate(-11 70 100)">
          <rect
            x="-6"
            y="78"
            width="152"
            height="44"
            fill="#FAF1DC"
            stroke="#1C2220"
            strokeWidth="2.2"
          />
          <line x1="-6" y1="84" x2="146" y2="84" stroke={style.bgDark} strokeWidth="1.2" opacity="0.55" />
          <line x1="-6" y1="116" x2="146" y2="116" stroke={style.bgDark} strokeWidth="1.2" opacity="0.55" />
          <text
            x="70"
            y="109"
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize={style.label.length >= 8 ? '24' : '27'}
            letterSpacing="1.8"
            fill="#1C2220"
          >
            {style.label}
          </text>
        </g>

        {!compact && (
          <text
            x="70"
            y="181"
            textAnchor="middle"
            fontFamily="var(--font-outfit), Outfit, sans-serif"
            fontWeight="700"
            fontSize="7"
            letterSpacing="0.8"
            fill="#1C2220"
            opacity="0.82"
          >
            {style.caption}
          </text>
        )}
      </svg>

      {/* Crisp Lucide power emblems in opposite corners */}
      <div
        className={cn(
          'absolute top-[14%] left-[14%] flex items-center justify-center rounded-full border border-[#1C2220]/60 shadow-sm',
          compact ? 'w-4 h-4' : size === 'sm' ? 'w-6 h-6' : 'w-8 h-8'
        )}
        style={{ backgroundColor: style.accent, color: style.text }}
        aria-hidden="true"
      >
        <PowerIcon
          className={cn(compact ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4')}
          strokeWidth={2.5}
        />
      </div>
      <div
        className={cn(
          'absolute bottom-[14%] right-[14%] flex items-center justify-center rounded-full border border-[#1C2220]/60 shadow-sm',
          compact ? 'w-4 h-4' : size === 'sm' ? 'w-6 h-6' : 'w-8 h-8'
        )}
        style={{ backgroundColor: style.accent, color: style.text }}
        aria-hidden="true"
      >
        {card.power === 'PRESSURE' ? (
          <Zap
            className={cn(compact ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4')}
            strokeWidth={2.5}
          />
        ) : (
          <PowerIcon
            className={cn(compact ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4')}
            strokeWidth={2.5}
          />
        )}
      </div>
    </div>
  );
}

export function CardBack({
  size = 'md',
  className,
  count,
}: {
  size?: CardSize;
  className?: string;
  count?: number;
}) {
  return (
    <div
      role="img"
      aria-label={typeof count === 'number' ? `Draw pile with ${count} cards remaining` : 'Risk Relay card back'}
      className={cn(
        'relative shrink-0 select-none overflow-hidden bg-[#F5EBD6] card-shadow',
        SIZE_CLASSES[size],
        className
      )}
    >
      <svg viewBox="0 0 140 200" className="h-full w-full block">
        <rect x="0" y="0" width="140" height="200" fill="#F5EBD6" />

        {/* Original Art Deco emerald & gold fanned rays */}
        <g transform="translate(70, 100)">
          {[
            { angle: -60, color: '#2BB3BD' },
            { angle: -36, color: '#D9AE63' },
            { angle: -12, color: '#E05D53' },
            { angle: 12, color: '#29A858' },
            { angle: 36, color: '#D9AE63' },
            { angle: 60, color: '#193E34' },
          ].map((ray, idx) => (
            <path
              key={idx}
              d="M 0 0 L -11 -44 A 45 45 0 0 1 11 -44 Z"
              transform={`rotate(${ray.angle})`}
              fill={ray.color}
              stroke="#1C2220"
              strokeWidth="1.2"
            />
          ))}
          {[
            { angle: -60, color: '#193E34' },
            { angle: -36, color: '#D9AE63' },
            { angle: -12, color: '#29A858' },
            { angle: 12, color: '#E05D53' },
            { angle: 36, color: '#D9AE63' },
            { angle: 60, color: '#2BB3BD' },
          ].map((ray, idx) => (
            <path
              key={`b-${idx}`}
              d="M 0 0 L -11 44 A 45 45 0 0 0 11 44 Z"
              transform={`rotate(${ray.angle})`}
              fill={ray.color}
              stroke="#1C2220"
              strokeWidth="1.2"
            />
          ))}
        </g>

        <DecoNotchedFrame stroke="#1C2220" railColor="#193E34" />

        {/* Diagonal brand ribbon */}
        <g transform="rotate(-14 70 100)">
          <rect
            x="-10"
            y="80"
            width="160"
            height="40"
            fill="#102C26"
            stroke="#D9AE63"
            strokeWidth="2.5"
          />
          <text
            x="70"
            y="107"
            textAnchor="middle"
            fontFamily="var(--font-oswald), Oswald, sans-serif"
            fontWeight="700"
            fontSize="24"
            letterSpacing="2"
            fill="#F5EBD6"
          >
            RISK RELAY
          </text>
        </g>

        <text
          x="70"
          y="176"
          textAnchor="middle"
          fontFamily="var(--font-outfit), Outfit, sans-serif"
          fontWeight="600"
          fontSize="7"
          letterSpacing="1.6"
          fill="#193E34"
        >
          PUSH YOUR LUCK
        </text>
      </svg>
    </div>
  );
}
