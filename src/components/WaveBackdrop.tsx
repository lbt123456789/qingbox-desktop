import { useId } from 'react';
import { useTheme } from '../context/ThemeContext';

export function WaveBackdrop() {
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 320 420"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor={dark ? '#6E8496' : '#9AADC0'} />
          <stop offset="55%" stopColor={dark ? '#5C7386' : '#849AAD'} />
          <stop offset="100%" stopColor={dark ? '#4E6576' : '#73899C'} />
        </linearGradient>
        <linearGradient id={`${uid}-sand`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor={dark ? '#E4D3BE' : '#F4E7D6'} />
          <stop offset="55%" stopColor={dark ? '#D4C0A6' : '#E8D4BA'} />
          <stop offset="100%" stopColor={dark ? '#C4AE92' : '#D8C09E'} />
        </linearGradient>
        <linearGradient id={`${uid}-deep`} x1="0" y1="0" x2="0.1" y2="1">
          <stop offset="0%" stopColor={dark ? '#243848' : '#2A4254'} />
          <stop offset="100%" stopColor={dark ? '#152430' : '#1B3040'} />
        </linearGradient>
        <linearGradient id={`${uid}-ink`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={dark ? '#14222C' : '#182A38'} />
          <stop offset="100%" stopColor={dark ? '#0C161E' : '#101C26'} />
        </linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
          <stop offset="38%" stopColor="rgba(255,255,255,0.05)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <rect width="320" height="420" fill={`url(#${uid}-sky)`} />
      <path
        d="M0 208 C 46 190, 78 242, 128 216 C 176 192, 214 162, 262 148 C 286 141, 304 144, 320 140 L 320 208 C 292 214, 268 208, 236 222 C 186 244, 142 280, 92 262 C 52 248, 24 230, 0 236 Z"
        fill={`url(#${uid}-sand)`}
      />
      <path
        d="M0 236 C 24 230, 52 248, 92 262 C 142 280, 186 244, 236 222 C 268 208, 292 214, 320 208 L 320 420 L 0 420 Z"
        fill={`url(#${uid}-deep)`}
      />
      <path
        d="M0 318 C 58 298, 108 340, 164 314 C 214 292, 258 310, 320 292 L 320 420 L 0 420 Z"
        fill={`url(#${uid}-ink)`}
      />
      <path
        d="M0 208 C 46 190, 78 242, 128 216 C 176 192, 214 162, 262 148 C 286 141, 304 144, 320 140"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
      />
      <rect width="320" height="420" fill={`url(#${uid}-sheen)`} />
    </svg>
  );
}
