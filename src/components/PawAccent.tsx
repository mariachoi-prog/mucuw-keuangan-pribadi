import { useState } from 'react';
import catCoachImg from '../assets/images/kawaii_cat_coach_1796907353444.jpg';
import catCoinImg from '../assets/images/kawaii_cat_coin_1796907351279.jpg';
import catLaptopImg from '../assets/images/kawaii_cat_laptop_1796907350083.jpg';
import catPeekingImg from '../assets/images/kawaii_cat_peeking_1798456186190.jpg';
import mucuwAiBannerImg from '../assets/images/mucuw_ai_banner_cat_1798456189031.jpg';

export { catPeekingImg, mucuwAiBannerImg };

export function PawPrintIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <circle cx="6.2" cy="8.5" r="2.1" />
      <circle cx="10.2" cy="5.8" r="2.1" />
      <circle cx="14.6" cy="5.9" r="2.1" />
      <circle cx="18.2" cy="8.8" r="2.1" />
      <path d="M12.1 10.6c-2.9 0-5.4 2.4-5.4 5.1 0 1.8 1.3 3 3.1 3 1 0 1.6-.4 2.3-.4.7 0 1.3.4 2.3.4 1.8 0 3.1-1.2 3.1-3 0-2.7-2.5-5.1-5.4-5.1Z" />
    </svg>
  );
}

export function RibbonBowIcon({ className = 'w-8 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M18.5 12C15 5 5.5 2.5 4.2 8.2C3 13.8 13.5 15.5 18.5 12Z"
        fill="#F9A8D4"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M21.5 12C25 5 34.5 2.5 35.8 8.2C37 13.8 26.5 15.5 21.5 12Z"
        fill="#7DD3FC"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M18 13.5L13 21.5L17.5 19.5L19.5 14"
        fill="#F472B6"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M22 13.5L27 21.5L22.5 19.5L20.5 14"
        fill="#38BDF8"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="12" r="4" fill="#FDE68A" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

export type CatMascotVariant = 'coin' | 'laptop' | 'coach';

const MASCOT_SRC: Record<CatMascotVariant, string> = {
  coin: catCoinImg,
  laptop: catLaptopImg,
  coach: catCoachImg,
};

export function KawaiiCatMascot({
  variant = 'coin',
  alt,
  className = 'w-16 h-16 rounded-2xl',
}: {
  variant?: CatMascotVariant;
  alt: string;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#BAE6FD] to-[#FBCFE8] text-pink-600 ${className}`}
      >
        <PawPrintIcon className="w-7 h-7" />
      </div>
    );
  }

  return (
    <img
      src={MASCOT_SRC[variant]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-cover border-2 border-white/90 dark:border-pink-400/30 shadow-sm ${className}`}
    />
  );
}
