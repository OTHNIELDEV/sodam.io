import { notFound } from "next/navigation";
import { isUiLocale, PLANS, type PlanId } from "@sodam/shared";
import { ChatDemo } from "@/components/chat-demo";
import { Logo } from "@/components/logo";
import { WaitlistForm } from "@/components/waitlist-form";
import { getDictionary } from "@/i18n/dictionaries";

const LOCALE_LABELS = { ko: "한국어", vi: "Tiếng Việt", en: "English" } as const;

export default async function LandingPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isUiLocale(lang)) notFound();
  const d = getDictionary(lang);
  const won = new Intl.NumberFormat(lang === "vi" ? "vi-VN" : lang === "en" ? "en-US" : "ko-KR");

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line/70 bg-cream/85 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <a href={`/${lang}`} aria-label="SODAM">
            <Logo locale={lang} />
          </a>
          <div className="hidden items-center gap-7 text-sm text-ink-muted md:flex">
            <a href="#how" className="hover:text-ink">{d.nav.how}</a>
            <a href="#safety" className="hover:text-ink">{d.nav.safety}</a>
            <a href="#pricing" className="hover:text-ink">{d.nav.pricing}</a>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1 text-xs">
              {(Object.keys(LOCALE_LABELS) as (keyof typeof LOCALE_LABELS)[]).map((l) => (
                <a
                  key={l}
                  href={`/${l}`}
                  hrefLang={l}
                  aria-current={l === lang ? "page" : undefined}
                  className={`rounded-full px-2.5 py-1 ${l === lang ? "bg-primary text-white" : "text-ink-muted hover:text-ink"}`}
                >
                  {l.toUpperCase()}
                </a>
              ))}
            </div>
            <a href="#waitlist" className="hidden rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover sm:inline-block">
              {d.nav.join}
            </a>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:grid-cols-[1.1fr_1fr] md:pt-20">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white px-3 py-1 text-sm text-primary">
              <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
              {d.hero.eyebrow}
            </p>
            <h1 className="whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-primary sm:text-5xl md:text-6xl">
              {d.hero.title}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">{d.hero.subtitle}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#waitlist" className="rounded-xl bg-accent px-6 py-3.5 font-semibold text-ink hover:bg-accent-hover">
                {d.hero.cta}
              </a>
              <a href="#how" className="rounded-xl border border-primary/25 px-6 py-3.5 font-semibold text-primary hover:bg-white">
                {d.hero.secondary}
              </a>
            </div>
          </div>
          <ChatDemo d={d.demo} />
        </section>

        {/* Promises */}
        <section className="bg-primary py-20 text-cream">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-3xl font-bold tracking-tight">{d.promises.title}</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {d.promises.items.map((p, i) => (
                <article key={p.title} className="rounded-2xl bg-white/5 p-7 ring-1 ring-white/10">
                  <p className="text-sm font-semibold text-accent">0{i + 1}</p>
                  <h3 className="mt-2 text-xl font-semibold">{p.title}</h3>
                  <p className="mt-3 leading-relaxed text-cream/80">{p.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-3xl font-bold tracking-tight text-primary">{d.how.title}</h2>
          <ol className="mt-10 grid gap-5 md:grid-cols-4">
            {d.how.steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-line bg-white p-6">
                <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Safety */}
        <section id="safety" className="scroll-mt-20 border-y border-line bg-white py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-[1fr_1.4fr]">
            <h2 className="text-3xl font-bold tracking-tight text-primary">{d.safety.title}</h2>
            <ul className="space-y-4">
              {d.safety.items.map((item) => (
                <li key={item} className="flex gap-3 leading-relaxed">
                  <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0 text-verified" fill="currentColor" aria-hidden="true">
                    <path d="M10 1l7 3v5c0 4.4-3 8.4-7 10-4-1.6-7-5.6-7-10V4zm-1 12.2l5.2-5.2-1.2-1.2L9 10.8 7 8.8 5.8 10z" />
                  </svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className="text-3xl font-bold tracking-tight text-primary">{d.pricing.title}</h2>
          <p className="mt-3 text-ink-muted">{d.pricing.subtitle}</p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {(["free", "plus", "premium"] as PlanId[]).map((id) => {
              const plan = PLANS[id];
              const copy = d.pricing[id];
              const featured = id === "plus";
              return (
                <article
                  key={id}
                  className={`rounded-2xl p-7 ${featured ? "bg-primary text-cream" : "border border-line bg-white"}`}
                >
                  <h3 className="text-lg font-semibold">{copy.name}</h3>
                  <p className="mt-3 text-3xl font-bold">
                    ₩{won.format(plan.priceKrwMonthly)}
                    <span className={`text-base font-normal ${featured ? "text-cream/70" : "text-ink-muted"}`}>{d.pricing.perMonth}</span>
                  </p>
                  <ul className="mt-6 space-y-2.5 text-sm">
                    {copy.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span className={featured ? "text-accent" : "text-verified"} aria-hidden="true">✓</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-sm text-ink-muted">{d.pricing.note}</p>
        </section>

        {/* Waitlist */}
        <section id="waitlist" className="scroll-mt-20 bg-accent/15 py-20">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-center text-3xl font-bold tracking-tight text-primary">{d.waitlist.title}</h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-ink-muted">{d.waitlist.subtitle}</p>
            <div className="mt-10">
              <WaitlistForm d={d.waitlist} locale={lang} />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="text-3xl font-bold tracking-tight text-primary">{d.faq.title}</h2>
          <div className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white">
            {d.faq.items.map((f) => (
              <details key={f.q} className="group p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                  {f.q}
                  <span className="text-primary transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-ink-muted md:flex-row md:items-center md:justify-between">
          <div>
            <Logo locale={lang} />
            <p className="mt-2">{d.footer.tagline}</p>
            <p className="mt-1">{d.footer.adultsOnly}</p>
          </div>
          <nav className="flex flex-wrap gap-5">
            {/* 약관·처리방침은 법무 검토 후 게시 (제안서 8장 '법무 확인 필요') */}
            <a href={`/${lang}#`} className="hover:text-ink">{d.footer.terms}</a>
            <a href={`/${lang}#`} className="font-semibold hover:text-ink">{d.footer.privacy}</a>
            <a href={`/${lang}#`} className="hover:text-ink">{d.footer.youth}</a>
            <a href="mailto:hello@sodam.io" className="hover:text-ink">{d.footer.contact}</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
