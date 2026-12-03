/** 심볼: 겹친 두 말풍선, 겹친 부분이 '통함' (제안서 11장) */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M4 9a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v7a6 6 0 0 1-6 6h-8l-6 5v-5.3A6 6 0 0 1 4 16z" fill="#1F4D45" />
      <path d="M36 20a6 6 0 0 0-6-6H18a6 6 0 0 0-6 6v7a6 6 0 0 0 6 6h8l6 5v-5.3A6 6 0 0 0 36 27z" fill="#F4A261" fillOpacity="0.92" />
      <path d="M18 14h4a6 6 0 0 1 6 6v2h-6a6 6 0 0 0-4-1.5z" fill="#FAF5EC" fillOpacity="0.55" />
    </svg>
  );
}

export function Logo({ locale }: { locale: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark />
      <span className="text-xl font-bold tracking-tight text-primary">{locale === "ko" ? "소담" : "SODAM"}</span>
    </span>
  );
}
