"use client";

import { useActionState } from "react";
import { INTENTS, INTENT_LABELS, type UiLocale } from "@sodam/shared";
import { joinWaitlist, type WaitlistState } from "@/app/[lang]/actions";
import type { Dictionary } from "@/i18n/dictionaries";

const initial: WaitlistState = { status: "idle" };

export function WaitlistForm({ d, locale }: { d: Dictionary["waitlist"]; locale: UiLocale }) {
  const [state, action, pending] = useActionState(joinWaitlist, initial);

  if (state.status === "success") {
    return (
      <p role="status" className="rounded-2xl bg-white p-6 text-center text-lg font-medium text-primary">
        {d.success}
      </p>
    );
  }

  const message = state.status === "idle" ? null : d[state.status];
  const field = "w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <form action={action} className="grid gap-4 rounded-3xl bg-white p-6 shadow-sm sm:grid-cols-2 sm:p-8">
      <input type="hidden" name="locale" value={locale} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <label className="grid gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium">{d.email}</span>
        <input name="email" type="email" required autoComplete="email" className={field} placeholder="you@example.com" />
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium">{d.country}</span>
        <select name="country" required className={field} defaultValue={locale === "vi" ? "VN" : "KR"}>
          <option value="KR">{d.countries.KR}</option>
          <option value="VN">{d.countries.VN}</option>
        </select>
      </label>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium">{d.intent}</span>
        <select name="intent" className={field} defaultValue="language_exchange">
          {INTENTS.map((i) => (
            <option key={i} value={i}>
              {INTENT_LABELS[i][locale]}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-1.5 sm:col-span-2">
        <span className="text-sm font-medium">{d.gender}</span>
        <select name="gender" className={field} defaultValue="">
          <option value="">{d.genders.none}</option>
          <option value="female">{d.genders.female}</option>
          <option value="male">{d.genders.male}</option>
          <option value="nonbinary">{d.genders.nonbinary}</option>
        </select>
      </label>

      <label className="flex items-start gap-2 text-sm text-ink-muted sm:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1 accent-primary" />
        <span>{d.consent}</span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-accent px-6 py-3.5 font-semibold text-ink transition hover:bg-accent-hover disabled:opacity-60 sm:col-span-2"
      >
        {pending ? d.submitting : d.submit}
      </button>

      {message && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {message}
        </p>
      )}
    </form>
  );
}
