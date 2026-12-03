import type { Dictionary } from "@/i18n/dictionaries";

/** 실제 앱 화면 구성을 그대로 옮긴 데모 (모델 사진 대신 실제 UI — 브랜드 원칙) */
export function ChatDemo({ d }: { d: Dictionary["demo"] }) {
  return (
    <div className="mx-auto w-full max-w-sm rounded-[2.2rem] border border-line bg-white p-3 shadow-[0_30px_60px_-30px_rgba(31,77,69,0.45)]">
      <div className="rounded-[1.7rem] bg-cream">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <div className="grid size-10 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {d.them.charAt(0)}
          </div>
          <div>
            <p className="text-sm font-semibold">{d.them}</p>
            <p className="flex items-center gap-1 text-xs text-verified">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
                <path d="M8 0l2.1 1.6 2.6-.1.8 2.5 2.1 1.6-.8 2.4.8 2.5-2.1 1.5-.8 2.5-2.6-.1L8 16l-2.1-1.6-2.6.1-.8-2.5L.4 10.5l.8-2.5-.8-2.4L2.5 4l.8-2.5 2.6.1zm-1.1 10.6l4.6-4.6-1-1-3.6 3.6-1.6-1.6-1 1z" />
              </svg>
              {d.verified}
            </p>
          </div>
        </div>

        <div className="space-y-4 px-4 py-5 text-[0.93rem] leading-relaxed">
          <div className="max-w-[85%]">
            <div className="rounded-2xl rounded-tl-md bg-white px-4 py-3 shadow-sm">
              <p>{d.msgThemTranslated}</p>
              <p className="mt-2 border-t border-line pt-2 text-xs text-ink-muted">
                <span className="mr-1 font-medium">{d.original}</span>
                {d.msgThemOriginal}
              </p>
            </div>
          </div>

          <div className="ml-auto max-w-[85%]">
            <div className="rounded-2xl rounded-tr-md bg-primary px-4 py-3 text-white">
              <p>{d.msgMeOriginal}</p>
              <p className="mt-2 border-t border-white/20 pt-2 text-xs text-white/75">
                <span className="mr-1 font-medium">{d.translated}</span>
                {d.msgMeTranslated}
              </p>
            </div>
          </div>

          <p className="mx-auto w-fit rounded-full bg-accent/15 px-3 py-1.5 text-xs text-ink">💡 {d.note}</p>
        </div>
      </div>
    </div>
  );
}
