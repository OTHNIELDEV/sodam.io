import { PRICING_NULLABLE_KEYS, PRICING_PARAM_KEYS, type PricingPolicyId } from "@sodam/shared";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Platform, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Button, Card, Pill, Screen, SectionLabel } from "@/components/ui";
import { countryName, formatDate, t, tf, type StringKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { colors, radius, space, type } from "@/lib/theme";

type Params = Record<string, number | string[] | null>;
interface Version {
  id: number;
  policy: PricingPolicyId;
  version: number;
  params: Params;
  status: "draft" | "scheduled" | "rejected";
  note: string | null;
  created_by: string | null;
  created_at: string;
  effective_at: string | null;
}
interface PolicySummary {
  policy: PricingPolicyId;
  active: Version | null;
  versions: Version[];
  users: number;
  payers_28d: number;
  purchases_28d: number;
  refunds_28d: number;
  gates_open: boolean;
}
interface Rule {
  market: string;
  b_share: number;
  c_share: number;
  existing_opt_in_b: boolean;
}
interface Gate {
  gate: "legal" | "store";
  approved_at: string;
  note: string;
}
interface Audit {
  id: number;
  actor: string | null;
  action: string;
  detail: Record<string, unknown>;
  created_at: string;
}
interface Overview {
  policies: PolicySummary[];
  rules: Rule[];
  gates: Gate[];
  audit: Audit[];
  me: string;
}
type RpcError = { code?: string; hint?: string | null; message: string };

const GATES = ["legal", "store"] as const;
const NOTICE_MS = 7 * 24 * 3_600_000 + 10 * 60_000; // 7일 + 여유 10분

function confirm(message: string, ok: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert(message, undefined, [
      { text: t("admin.cancel"), style: "cancel", onPress: () => resolve(false) },
      { text: ok, onPress: () => resolve(true) },
    ]),
  );
}

function label(key: string): string {
  const text = t(key as StringKey);
  return text && text !== key ? text : key.split(".").pop() ?? key;
}

/** DB 오류 → 운영자가 읽을 문장. hint 는 마이그레이션이 정한 코드 (four_eyes, invalid:turn_cost …) */
function explain(e: RpcError): string {
  const hint = e.hint ?? "";
  const [kind, field] = hint.split(":");
  if ((kind === "invalid" || kind === "missing") && field) {
    return tf(kind === "invalid" ? "pricing.err.invalid" : "pricing.err.missing", { field: label(`pricing.param.${field}`) });
  }
  if (hint && t(`pricing.err.${hint}` as StringKey)) return t(`pricing.err.${hint}` as StringKey);
  if (e.code === "42501") return t("admin.forbidden");
  return tf("admin.failed", { msg: e.message });
}

function formatValue(v: number | string[] | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return Array.isArray(v) ? v.join(", ") : v.toLocaleString();
}

/**
 * 운영 정책 콘솔 (운영자). 정책 A(소담 기본형) · B(데이톡 개선형) · C(데이톡 동일형)
 *   버전: 초안 → 다른 운영자 승인(4-eyes) → 적용. 사용자에게 불리한 변경은 7일 뒤 적용만 가능
 *   배정: 시장별로 새로 본인인증한 사용자 중 B·C 비율(%). 나머지는 A. 이미 배정된 사람은 바뀌지 않음
 *   C 관문: 법무·스토어 두 개가 승인되기 전에는 C 비율을 0 에서 올릴 수 없음
 * 모든 검사는 DB 함수가 다시 한다 (admin_* · 20261204000800_pricing_policies.sql).
 */
export default function AdminPricing() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const { data: d, error: e } = await supabase.rpc("admin_pricing_overview");
    if (e) return setError(explain(e));
    setData(d as unknown as Overview);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const cGates = data?.policies.find((p) => p.policy === "C")?.gates_open ?? false;

  return (
    <Screen
      eyebrow={t("admin.eyebrow")}
      title={t("pricing.title")}
      subtitle={t("pricing.subtitle")}
      right={<Button label={t("admin.refresh")} size="sm" variant="ghost" onPress={() => void load()} />}
    >
      <Button label={t("admin.back")} size="sm" variant="ghost" icon="back" onPress={() => router.back()} style={styles.back} />
      {!data && !error ? <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {data ? (
        <>
          {data.policies.map((p) => (
            <PolicyCard key={p.policy} summary={p} gates={data.gates.length} me={data.me} onChanged={load} />
          ))}
          <Text style={[type.small, { marginBottom: space.lg }]}>{t("pricing.guardrail")}</Text>

          <SectionLabel>{t("pricing.rules")}</SectionLabel>
          <Text style={[type.small, { marginBottom: space.sm }]}>{t("pricing.rulesNote")}</Text>
          {data.rules.map((r) => (
            <RuleRow key={r.market} rule={r} cOpen={cGates} onChanged={load} />
          ))}

          <SectionLabel>{t("pricing.gates")}</SectionLabel>
          <Text style={[type.small, { marginBottom: space.sm }]}>{t("pricing.cLockedHint")}</Text>
          {GATES.map((g) => (
            <GateRow key={g} gate={g} approved={data.gates.find((x) => x.gate === g) ?? null} onChanged={load} />
          ))}

          <SectionLabel>{t("pricing.audit")}</SectionLabel>
          <Card style={{ gap: space.sm, marginBottom: space.xl }}>
            {data.audit.length === 0 ? <Text style={type.muted}>{t("pricing.auditEmpty")}</Text> : null}
            {data.audit.map((a) => (
              <AuditRow key={a.id} entry={a} me={data.me} />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function PolicyCard({
  summary: s,
  gates,
  me,
  onChanged,
}: {
  summary: PolicySummary;
  gates: number;
  me: string;
  onChanged: () => Promise<void>;
}) {
  const [drafting, setDrafting] = useState(false);
  const pending = s.versions.filter((v) => v.status === "draft" || (v.status === "scheduled" && v.id !== s.active?.id && isFuture(v)));
  const refundRate = s.purchases_28d > 0 ? ((s.refunds_28d / s.purchases_28d) * 100).toFixed(1) : "0.0";

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Text style={[type.h3, { flex: 1 }]}>{t(`pricing.policy.${s.policy}` as StringKey)}</Text>
        {s.policy === "C" ? (
          <Pill label={s.gates_open ? t("pricing.unlocked") : tf("pricing.locked", { n: gates })} tone={s.gates_open ? "primary" : "accent"} />
        ) : null}
      </View>
      <Text style={type.muted}>{t(`pricing.desc.${s.policy}` as StringKey)}</Text>
      <View style={styles.stats}>
        <Stat value={s.users.toLocaleString()} caption={t("pricing.users")} />
        <Stat value={s.payers_28d.toLocaleString()} caption={t("pricing.payers")} />
        <Stat value={`${refundRate}%`} caption={tf("pricing.refunds", { n: s.purchases_28d, r: s.refunds_28d })} />
      </View>

      <View style={styles.paramBox}>
        <Text style={type.label}>{s.active ? tf("pricing.active", { v: s.active.version }) : t("pricing.noActive")}</Text>
        {s.active ? <ParamList params={s.active.params} policy={s.policy} /> : null}
        {s.policy === "C" ? <Text style={type.small}>{t("pricing.genders")}</Text> : null}
      </View>

      {pending.map((v) => (
        <PendingVersion key={v.id} version={v} active={s.active} me={me} onChanged={onChanged} />
      ))}

      {drafting ? (
        <DraftEditor
          policy={s.policy}
          base={s.active ?? s.versions[0] ?? null}
          onClose={() => setDrafting(false)}
          onSaved={async () => {
            setDrafting(false);
            await onChanged();
          }}
        />
      ) : (
        <Button label={t("pricing.newDraft")} size="sm" variant="outline" onPress={() => setDrafting(true)} />
      )}
    </Card>
  );
}

function isFuture(v: Version): boolean {
  return !!v.effective_at && new Date(v.effective_at).getTime() > Date.now();
}

function Stat({ value, caption }: { value: string; caption: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[type.h2, { fontSize: 18 }]}>{value}</Text>
      <Text style={type.small}>{caption}</Text>
    </View>
  );
}

function ParamList({ params, policy, compare }: { params: Params; policy: PricingPolicyId; compare?: Params | null }) {
  return (
    <View style={{ gap: 2 }}>
      {PRICING_PARAM_KEYS[policy].map((k) => {
        const changed = compare && JSON.stringify(compare[k] ?? null) !== JSON.stringify(params[k] ?? null);
        return (
          <View key={k} style={styles.paramRow}>
            <Text style={[type.small, { flex: 1 }]}>{label(`pricing.param.${k}`)}</Text>
            <Text style={[type.small, styles.paramValue, changed && styles.changed]}>
              {changed ? `${formatValue(compare?.[k])} → ` : ""}
              {formatValue(params[k])}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function PendingVersion({
  version: v,
  active,
  me,
  onChanged,
}: {
  version: Version;
  active: Version | null;
  me: string;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mine = v.created_by === me;

  async function approve() {
    if (!(await confirm(tf("pricing.approveConfirm", { v: v.version }), t("pricing.approve")))) return;
    setBusy("approve");
    setError(null);
    let { error: e } = await supabase.rpc("admin_approve_pricing_version", { p_version_id: v.id });
    if (e?.hint === "notice_7d") {
      const at = new Date(Date.now() + NOTICE_MS);
      if (await confirm(tf("pricing.noticeConfirm", { date: formatDate(at) }), t("pricing.approve"))) {
        ({ error: e } = await supabase.rpc("admin_approve_pricing_version", { p_version_id: v.id, p_effective_at: at.toISOString() }));
      } else {
        e = null;
      }
    }
    setBusy(null);
    if (e) return setError(explain(e));
    await onChanged();
  }

  async function reject() {
    if (!(await confirm(tf("pricing.rejectConfirm", { v: v.version }), t("pricing.reject")))) return;
    setBusy("reject");
    setError(null);
    const { error: e } = await supabase.rpc("admin_reject_pricing_version", { p_version_id: v.id });
    setBusy(null);
    if (e) return setError(explain(e));
    await onChanged();
  }

  return (
    <View style={styles.pending}>
      <View style={styles.row}>
        <Pill label={`v${v.version}`} tone="sand" />
        <Pill
          label={v.status === "draft" ? t("pricing.status.draft") : tf("pricing.status.scheduled", { date: formatDate(v.effective_at ?? v.created_at) })}
          tone={v.status === "draft" ? "outline" : "accent"}
        />
      </View>
      {v.note ? <Text style={type.small}>{v.note}</Text> : null}
      <ParamList params={v.params} policy={v.policy} compare={active?.params ?? null} />
      {v.status === "draft" ? (
        mine ? (
          <Text style={type.small}>{t("pricing.ownDraft")}</Text>
        ) : (
          <View style={styles.actions}>
            <Button label={t("pricing.approve")} size="sm" variant="primary" loading={busy === "approve"} disabled={!!busy} onPress={() => void approve()} style={{ flex: 1 }} />
            <Button label={t("pricing.reject")} size="sm" variant="ghost" loading={busy === "reject"} disabled={!!busy} onPress={() => void reject()} style={{ flex: 1 }} />
          </View>
        )
      ) : null}
      {v.status === "draft" && mine ? (
        <Button label={t("pricing.withdraw")} size="sm" variant="ghost" loading={busy === "reject"} onPress={() => void reject()} />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function DraftEditor({
  policy,
  base,
  onClose,
  onSaved,
}: {
  policy: PricingPolicyId;
  base: Version | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const keys = PRICING_PARAM_KEYS[policy];
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(keys.map((k) => [k, typeof base?.params[k] === "number" ? String(base.params[k]) : ""])),
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const params: Record<string, number | null> = {};
    for (const k of keys) {
      const raw = values[k]?.trim() ?? "";
      if (raw === "") {
        params[k] = null;
        continue;
      }
      const n = Number(raw.replace(/,/g, ""));
      if (!Number.isInteger(n) || n < 0) return setError(tf("pricing.err.invalid", { field: label(`pricing.param.${k}`) }));
      params[k] = n;
    }
    setBusy(true);
    setError(null);
    const { data: id, error: e } = await supabase.rpc("admin_create_pricing_draft", {
      p_policy: policy,
      p_params: params,
      ...(note.trim() ? { p_note: note.trim() } : {}),
    });
    setBusy(false);
    if (e || id === null) return setError(e ? explain(e) : t("pricing.err.unknown"));
    await onSaved();
  }

  return (
    <View style={styles.pending}>
      <Text style={type.h3}>{t("pricing.draftTitle")}</Text>
      <Text style={type.small}>{t("pricing.draftFrom")}</Text>
      {keys.map((k) => (
        <View key={k} style={styles.paramRow}>
          <Text style={[type.small, { flex: 1 }]}>
            {label(`pricing.param.${k}`)}
            {PRICING_NULLABLE_KEYS.includes(k) ? ` · ${t("pricing.blankUnlimited")}` : ""}
          </Text>
          <TextInput
            accessibilityLabel={label(`pricing.param.${k}`)}
            value={values[k]}
            onChangeText={(text) => setValues((prev) => ({ ...prev, [k]: text }))}
            keyboardType="number-pad"
            placeholder={policy === "C" && !PRICING_NULLABLE_KEYS.includes(k) ? t("pricing.measure") : "—"}
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, styles.numberInput]}
          />
        </View>
      ))}
      <TextInput
        accessibilityLabel={t("pricing.note")}
        placeholder={t("pricing.note")}
        placeholderTextColor={colors.inkMuted}
        value={note}
        onChangeText={setNote}
        maxLength={300}
        style={styles.input}
      />
      <View style={styles.actions}>
        <Button label={t("pricing.createDraft")} size="sm" variant="primary" loading={busy} onPress={() => void save()} style={{ flex: 1 }} />
        <Button label={t("common.close")} size="sm" variant="ghost" disabled={busy} onPress={onClose} style={{ flex: 1 }} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function RuleRow({ rule, cOpen, onChanged }: { rule: Rule; cOpen: boolean; onChanged: () => Promise<void> }) {
  const [b, setB] = useState(String(rule.b_share));
  const [c, setC] = useState(String(rule.c_share));
  const [optIn, setOptIn] = useState(rule.existing_opt_in_b);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bn = Number(b);
  const cn = Number(c);
  const valid = Number.isInteger(bn) && Number.isInteger(cn) && bn >= 0 && cn >= 0 && bn + cn <= 100;
  const dirty = bn !== rule.b_share || cn !== rule.c_share || optIn !== rule.existing_opt_in_b;

  async function save() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc("admin_set_pricing_rule", {
      p_market: rule.market,
      p_b_share: bn,
      p_c_share: cn,
      p_existing_opt_in_b: optIn,
    });
    setBusy(false);
    if (e) return setError(explain(e));
    await onChanged();
  }

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Text style={[type.h3, { flex: 1 }]}>{countryName(rule.market)}</Text>
        <Text style={type.small}>{valid ? tf("pricing.shareA", { n: 100 - bn - cn }) : t("pricing.err.share")}</Text>
      </View>
      <View style={styles.row}>
        <ShareInput label="B" value={b} onChange={setB} />
        <ShareInput label="C" value={c} onChange={setC} disabled={!cOpen && rule.c_share === 0} />
      </View>
      <View style={styles.row}>
        <Text style={[type.small, { flex: 1 }]}>{t("pricing.optIn")}</Text>
        <Switch value={optIn} onValueChange={setOptIn} trackColor={{ true: colors.primary, false: colors.line }} />
      </View>
      {dirty ? (
        <Button label={t("pricing.save")} size="sm" variant="primary" loading={busy} disabled={!valid} onPress={() => void save()} />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Card>
  );
}

function ShareInput({ label: name, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <View style={[styles.row, { flex: 1 }]}>
      <Text style={type.label}>{name}</Text>
      <TextInput
        accessibilityLabel={`${name} %`}
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        editable={!disabled}
        maxLength={3}
        style={[styles.input, styles.numberInput, disabled && styles.disabled]}
      />
      <Text style={type.small}>%</Text>
    </View>
  );
}

function GateRow({ gate, approved, onChanged }: { gate: (typeof GATES)[number]; approved: Gate | null; onChanged: () => Promise<void> }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(approve: boolean) {
    if (!approve && !(await confirm(t("pricing.revokeConfirm"), t("pricing.gateRevoke")))) return;
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.rpc("admin_set_pricing_gate", { p_gate: gate, p_approved: approve, p_note: note.trim() });
    setBusy(false);
    if (e) return setError(explain(e));
    setNote("");
    await onChanged();
  }

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Text style={[type.h3, { flex: 1 }]}>{t(`pricing.gate.${gate}`)}</Text>
        <Pill label={approved ? t("pricing.gateApproved") : t("pricing.gatePending")} tone={approved ? "primary" : "outline"} />
      </View>
      {approved ? <Text style={type.small}>{`${formatDate(approved.approved_at)} · ${approved.note}`}</Text> : null}
      <TextInput
        accessibilityLabel={t("pricing.gateNote")}
        placeholder={t("pricing.gateNote")}
        placeholderTextColor={colors.inkMuted}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        style={styles.input}
      />
      <Button
        label={approved ? t("pricing.gateRevoke") : t("pricing.gateApprove")}
        size="sm"
        variant={approved ? "danger" : "primary"}
        loading={busy}
        disabled={note.trim() === ""}
        onPress={() => void submit(!approved)}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Card>
  );
}

type ShareDetail = { b: number; c: number; opt_in_b: boolean } | undefined;
function share(from: unknown, to: unknown): string | null {
  const f = from as ShareDetail;
  const n = to as ShareDetail;
  if (!f || !n) return null;
  const optIn = f.opt_in_b !== n.opt_in_b ? ` · ${t("pricing.optInShort")} ${n.opt_in_b ? "ON" : "OFF"}` : "";
  return `B ${f.b}→${n.b}% · C ${f.c}→${n.c}%${optIn}`;
}

function AuditRow({ entry: a, me }: { entry: Audit; me: string }) {
  const d = a.detail;
  const parts = [
    d.policy ? `${String(d.policy)}${d.version ? ` v${String(d.version)}` : ""}` : null,
    d.market ? countryName(String(d.market)) : null,
    d.gate ? t(`pricing.gate.${String(d.gate)}` as StringKey) : null,
    share(d.from, d.to),
    d.purchases !== undefined ? tf("pricing.refunds", { n: String(d.purchases), r: String(d.refunds) }) : null,
    d.note ? String(d.note) : null,
  ].filter(Boolean);
  const who = a.actor === null ? t("pricing.system") : a.actor === me ? t("pricing.me") : a.actor.slice(0, 8);
  return (
    <View style={styles.auditRow}>
      <View style={styles.row}>
        <Text style={[type.small, { fontWeight: "700", color: colors.ink, flex: 1 }]}>{label(`pricing.action.${a.action}`)}</Text>
        <Text style={type.small}>{`${formatDate(a.created_at)} · ${who}`}</Text>
      </View>
      {parts.length ? <Text style={type.small}>{parts.join(" · ")}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", marginBottom: space.md },
  card: { gap: space.md, marginBottom: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  stats: { flexDirection: "row", gap: space.sm },
  stat: { flex: 1, padding: space.sm, borderRadius: radius.md, backgroundColor: colors.sandSoft, gap: 2 },
  paramBox: { gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primaryTint },
  paramRow: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 22 },
  paramValue: { color: colors.ink, fontWeight: "600" },
  changed: { color: colors.accentInk },
  pending: { gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.dashed, borderStyle: "dashed" },
  actions: { flexDirection: "row", gap: space.sm },
  input: {
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    fontSize: 14,
    color: colors.ink,
  },
  numberInput: { width: 96, textAlign: "right" },
  disabled: { opacity: 0.5 },
  auditRow: { gap: 2, paddingBottom: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  error: { marginTop: space.sm, fontSize: 13, color: colors.danger },
});
