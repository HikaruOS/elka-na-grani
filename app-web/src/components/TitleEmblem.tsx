export function TitleEmblem() {
  return (
    <div className="flex flex-col items-start select-none">
      {/* Ornate antique brass star & pine sprig emblem */}
      <svg
        viewBox="0 0 280 56"
        className="w-60 sm:w-72 h-auto mb-2"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="brassFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F5DDA0" />
            <stop offset="55%" stopColor="#D6A64E" />
            <stop offset="100%" stopColor="#9A6D22" />
          </linearGradient>
        </defs>
        {/* Left & right delicate hairline flourishes */}
        <line x1="0" y1="30" x2="106" y2="30" stroke="url(#brassFill)" strokeWidth="1.4" strokeOpacity="0.7" />
        <circle cx="98" cy="30" r="2.2" fill="#E0B662" />
        <line x1="174" y1="30" x2="280" y2="30" stroke="url(#brassFill)" strokeWidth="1.4" strokeOpacity="0.7" />
        <circle cx="182" cy="30" r="2.2" fill="#E0B662" />

        {/* Frosted spruce needle tips */}
        <path d="M122 30 L108 22 M122 30 L109 38 M158 30 L172 22 M158 30 L171 38" stroke="#62A388" strokeWidth="2" strokeLinecap="round" />

        {/* 8-point antique brass star crest */}
        <path
          d="M140 6 L145.5 22.5 L162 28 L145.5 33.5 L140 50 L134.5 33.5 L118 28 L134.5 22.5 Z"
          fill="url(#brassFill)"
          stroke="#26180B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="140" cy="28" r="5" fill="#B82C33" stroke="#F2D594" strokeWidth="1.2" />
      </svg>

      <h1
        className="font-display font-bold tracking-tight text-[#F7EDD4] leading-[0.94] hud-text-shadow"
        style={{ fontSize: 'clamp(3rem, 5.8vw, 4.9rem)', textWrap: 'balance' }}
      >
        Ёлка на грани
      </h1>
      <p className="mt-3 text-sm sm:text-base text-[#D7CEBA]/90 max-w-md leading-relaxed">
        Протяни живую гирлянду до звезды и удержи баланс, пока бьют куранты.
      </p>
    </div>
  );
}
