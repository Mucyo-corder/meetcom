interface MeetcomLogoProps {
  variant?: 'light' | 'dark';
  showTagline?: boolean;
}

export function MeetcomLogo({ variant = 'light', showTagline = false }: MeetcomLogoProps) {
  const textColor = variant === 'light' ? '#FFFFFF' : '#142B4A';
  const subColor = variant === 'light' ? 'rgba(255,255,255,0.68)' : '#64748B';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="4"
          width="32"
          height="30"
          rx="7"
          fill={variant === 'light' ? '#2563EB' : '#142B4A'}
        />
        <path
          d="M11 2V7M25 2V7"
          stroke={variant === 'light' ? '#DBEAFE' : '#2563EB'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="7" y="12" width="22" height="17" rx="3.5" fill="#FFFFFF" />
        <rect x="10.5" y="15.5" width="5" height="4.5" rx="1" fill="#142B4A" />
        <rect x="17.5" y="15.5" width="8" height="4.5" rx="1" fill="#2563EB" />
        <rect x="10.5" y="22" width="8" height="3.5" rx="1" fill="#DBEAFE" />
        <rect x="20.5" y="22" width="5" height="3.5" rx="1" fill="#16A34A" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '18px',
            fontWeight: 700,
            letterSpacing: '0.02em',
            color: textColor,
          }}
        >
          MEETCOM
        </span>
        {showTagline && (
          <span
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: subColor,
              marginTop: '2px',
            }}
          >
            Meet Better. Plan Smarter.
          </span>
        )}
      </div>
    </div>
  );
}
