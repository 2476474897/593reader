import React from 'react';

export const ReedenLogo: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="64" height="64" rx="15" fill="#181614" />
    <path
      d="M46 15C34 17 22 26 17 44C16.5 46 17.5 48 19.5 47.5C28 45.5 39 39 45 27C46.5 24 47.5 19.5 46 15Z"
      fill="url(#reeden_feather)"
    />
    <path
      d="M19 46.5C24.5 38 33 29 44.5 19.5"
      stroke="#181614"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="reeden_feather" x1="17" y1="47" x2="46" y2="15" gradientUnits="userSpaceOnUse">
        <stop stopColor="#EAE4D8" />
        <stop offset="1" stopColor="#FFFFFF" />
      </linearGradient>
    </defs>
  </svg>
);
