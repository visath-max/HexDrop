import type { FestivalKind } from '../types/hexdrop';

interface FestivalLogoDecorProps {
  festival: FestivalKind | null;
}

export function FestivalLogoDecor({ festival }: FestivalLogoDecorProps) {
  if (!festival) {
    return null;
  }

  if (festival === 'christmas') {
    return (
      <svg
        viewBox="0 0 40 36"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 -left-2 sm:-top-3 sm:-left-2.5 w-6 h-6 sm:w-8 sm:h-8 -rotate-12 drop-shadow-sm"
      >
        <path
          d="M8 22 C10 10 21 5 30 9 C27 12 27 16 29 22 Z"
          fill="#C44536"
          stroke="#9E3124"
          strokeWidth="1"
        />
        <path
          d="M17 9 C22 7 27 8 30 9 C28 11 27 13 28 16 C23 14 19 12 17 9 Z"
          fill="#D95B4B"
        />
        <circle cx="31.5" cy="10" r="3.8" fill="#FFFFFF" stroke="#9BACA5" strokeWidth="0.9" />
        <rect
          x="5.5"
          y="20.5"
          width="25"
          height="6.2"
          rx="3.1"
          fill="#FFFFFF"
          stroke="#9BACA5"
          strokeWidth="0.9"
        />
      </svg>
    );
  }

  if (festival === 'pongal') {
    return (
      <svg
        viewBox="0 0 48 60"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -left-6 sm:-left-8 -top-2 sm:-top-2.5 w-8 h-11 sm:w-11 sm:h-14 drop-shadow-sm"
      >
        <path
          d="M16 52 C14 38 12 25 10 11"
          stroke="#7D4E2D"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M22 52 C21 37 20 24 19 9"
          stroke="#9B633B"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <line x1="12" y1="22" x2="15" y2="21.5" stroke="#D9A86C" strokeWidth="1" />
        <line x1="13" y1="33" x2="16.5" y2="32.5" stroke="#D9A86C" strokeWidth="1" />
        <line x1="19" y1="20" x2="22" y2="19.5" stroke="#D9A86C" strokeWidth="1" />
        <line x1="20" y1="31" x2="23" y2="30.5" stroke="#D9A86C" strokeWidth="1" />
        <path d="M10 12 C5 8 3 4 2 1 C7 3 10 7 11 11 Z" fill="#2D6A4F" />
        <path d="M10 12 C11 6 14 3 17 1 C15 6 13 9 11 12 Z" fill="#4D7C5B" />
        <path d="M19 10 C17 5 18 2 22 0 C22 5 21 8 19 10 Z" fill="#3D7A56" />
        <path d="M19 10 C24 7 28 6 32 7 C27 10 23 11 19 11 Z" fill="#689F75" />
        <path
          d="M11 33 C8 42 12 52 22 52 C32 52 36 42 33 33 Z"
          fill="#9C3B1F"
          stroke="#762812"
          strokeWidth="1"
        />
        <path
          d="M11.5 36 C16 38.5 28 38.5 32.5 36 L33.5 41.5 C28 43.5 16 43.5 10.5 41.5 Z"
          fill="#C85A2B"
        />
        <polyline
          points="11,39 14.5,37 18,39.5 22,37 26,39.5 29.5,37 33,39"
          fill="none"
          stroke="#F5C542"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="46" r="2.2" fill="#F5C542" />
        <ellipse cx="22" cy="32.5" rx="11.5" ry="3.2" fill="#C85A2B" stroke="#9C3B1F" strokeWidth="0.9" />
        <path
          d="M12 31.5 C12 26 16.5 23.5 22 23.5 C27.5 23.5 32 26 32 31.5 C34 32.5 33.5 36 30 35.5 C27 35 25.5 38 22.5 36.5 C19.5 38 17 34.5 14 35.5 C11 36 10.5 32.5 12 31.5 Z"
          fill="#FFF6E3"
          stroke="#E8C27A"
          strokeWidth="0.9"
        />
        <circle cx="18.5" cy="28" r="1.8" fill="#FFFFFF" />
        <circle cx="25" cy="27.5" r="2" fill="#FFFFFF" />
        <ellipse cx="22" cy="54.2" rx="11" ry="1.8" fill="rgba(245, 197, 66, 0.35)" />
        <circle cx="15" cy="54.2" r="1" fill="#F5C542" />
        <circle cx="29" cy="54.2" r="1" fill="#F5C542" />
      </svg>
    );
  }

  if (festival === 'ramadan') {
    return (
      <>
        <svg
          viewBox="0 0 36 36"
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-2.5 -left-3 w-7 h-7 sm:w-9 sm:h-9 drop-shadow-sm"
        >
          <path
            d="M19 6 A10 10 0 1 0 28.5 21 A8 8 0 1 1 19 6 Z"
            fill="#CFA346"
            stroke="#A8802C"
            strokeWidth="0.8"
          />
          <path
            d="M25 9 L26 11.5 L28.5 12.5 L26 13.5 L25 16 L24 13.5 L21.5 12.5 L24 11.5 Z"
            fill="#F3D27A"
          />
        </svg>
        <svg
          viewBox="0 0 24 38"
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-0.5 -right-4 sm:-right-5 w-5 h-8 sm:w-6 sm:h-9 drop-shadow-sm"
        >
          <line x1="12" y1="0" x2="12" y2="8" stroke="#CFA346" strokeWidth="1.4" />
          <path d="M8.5 8 L15.5 8 L14 11 L10 11 Z" fill="#CFA346" />
          <path
            d="M7 11.5 L17 11.5 L19 19 L16 29 L8 29 L5 19 Z"
            fill="#266D63"
            stroke="#CFA346"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 14 L14.5 14 L15.5 19.5 L13.8 26 L10.2 26 L8.5 19.5 Z"
            fill="rgba(255, 242, 194, 0.25)"
          />
          <circle cx="12" cy="20" r="2.6" fill="#FFF2C2" />
          <path d="M9.5 29 L14.5 29 L12 34 Z" fill="#CFA346" />
        </svg>
      </>
    );
  }

  return (
    <>
      <svg
        viewBox="0 0 160 18"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 inset-x-0 w-full h-3.5"
      >
        <path
          d="M14 15 Q80 1 146 15"
          fill="none"
          stroke="rgba(217, 107, 39, 0.55)"
          strokeWidth="1.2"
          strokeDasharray="2 3"
        />
        <circle cx="28" cy="10" r="1.6" fill="#F5A623" />
        <circle cx="54" cy="5.5" r="2" fill="#D96B27" />
        <circle cx="80" cy="4" r="2.3" fill="#FFF3C4" />
        <circle cx="106" cy="5.5" r="2" fill="#D96B27" />
        <circle cx="132" cy="10" r="1.6" fill="#F5A623" />
      </svg>
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className="pointer-events-none select-none absolute -bottom-1 -left-4 sm:-left-5 w-6 h-6 sm:w-7 sm:h-7 drop-shadow-sm"
      >
        <circle cx="18" cy="11" r="8" fill="rgba(235, 168, 52, 0.28)" />
        <path
          d="M18 4 C21.2 8.5 22.5 12 18 16 C13.5 12 14.8 8.5 18 4 Z"
          fill="#F5A623"
          className="animate-diya-flicker origin-bottom"
        />
        <path
          d="M18 7.5 C19.8 10.2 20.4 12.2 18 14.5 C15.6 12.2 16.2 10.2 18 7.5 Z"
          fill="#FFF3C4"
        />
        <path
          d="M6 19.5 C8.5 27.5 27.5 27.5 30 19.5 C25 21 11 21 6 19.5 Z"
          fill="#D96B27"
          stroke="#A84C14"
          strokeWidth="1"
        />
        <ellipse cx="18" cy="19.5" rx="11.5" ry="2.6" fill="#C88A1E" />
      </svg>
    </>
  );
}
