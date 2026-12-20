import React from 'react';

interface DawaaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  dark?: boolean;
}

export const DawaaLogo: React.FC<DawaaLogoProps> = ({
  size = 'md',
  showTagline = false,
  dark = false,
}) => {
  const boxClass =
    size === 'sm'
      ? 'w-10 h-10 rounded-xl'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : 'w-12 h-12 rounded-2xl';
  const iconSize = size === 'sm' ? 22 : size === 'lg' ? 34 : 26;
  const titleClass =
    size === 'sm'
      ? 'text-xl font-extrabold'
      : size === 'lg'
      ? 'text-3xl font-extrabold'
      : 'text-2xl font-extrabold';

  return (
    <div className="flex items-center gap-3 select-none">
      {/* Signature rounded-square blue capsule badge matching UI reference */}
      <div
        className={`${boxClass} bg-gradient-to-br from-[#5595F7] to-[#1565C0] flex items-center justify-center shadow-md shadow-[#1565C0]/25 shrink-0`}
        aria-hidden="true"
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g transform="rotate(-45 18 18)">
            <rect
              x="5"
              y="10.5"
              width="26"
              height="15"
              rx="7.5"
              fill={dark ? 'none' : '#FFFFFF'}
              fillOpacity={dark ? '0' : '0.18'}
              stroke={dark ? '#0A0C10' : '#FFFFFF'}
              strokeWidth="2.6"
            />
            <line
              x1="18"
              y1="10.5"
              x2="18"
              y2="25.5"
              stroke={dark ? '#0A0C10' : '#FFFFFF'}
              strokeWidth="2.4"
            />
            <path
              d="M11 14.5 H14.5"
              stroke={dark ? '#0A0C10' : '#FFFFFF'}
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>
        </svg>
      </div>
      <div className="flex flex-col leading-tight">
        <span className={`${titleClass} ${dark ? 'text-white' : 'text-[#0F2942]'} tracking-tight`}>
          دواء
        </span>
        {showTagline && (
          <span className={`text-xs mt-0.5 ${dark ? 'text-[#8E96A4]' : 'text-[#627D98]'}`}>
            أدويتك في موعدها، كل يوم
          </span>
        )}
      </div>
    </div>
  );
};
