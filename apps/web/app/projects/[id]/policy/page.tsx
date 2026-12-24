"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CLASSIFICATIONS,
  CLASSIFIER_MATCH_KINDS,
  MASK_RULES,
  POLICY_EFFECTS,
  POLICY_SCOPE_KINDS,
  POLICY_SUBJECT_KINDS,
  type AppliedMaskRule,
} from "@superbase/shared";
import { PageHeader } from "@/components/layout/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type ClassifierDraft, type PolicyRuleDraft } from "@/lib/api";

const APPLIED_MASK_RULES = MASK_RULES.filter(
  (rule): rule is AppliedMaskRule => rule !== "inherit" && rule !== "partial",
);

const SELECT_CLASS =
  "h-9 rounded-md border border-input bg-transparent px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

const NEW_RULE: PolicyRuleDraft = {
  subjectKind: "group",
  subjectValue: "",
  scopeKind: "classification",
  scopeValue: "email",
  effect: "mask",
  maskRule: "redact",
  priority: 0,
};

const NEW_CLASSIFIER: ClassifierDraft = {
  matchKind: "column_name",
  pattern: "",
  classification: "account_number",
  confidence: 0.9,
};

function needsSubjectValue(kind: PolicyRuleDraft["subjectKind"]): boolean {
  return kind !== "everyone" && kind !== "service";
}

function scopeHint(kind: PolicyRuleDraft["scopeKind"]): string {
  if (kind === "classification") return "email, phone, sin, …";
  if (kind === "table") return "public.customers";
  return "public.customers.email";
}

export default function PolicyPage() {
  const { id } = useParams<{ id: string }>();
  const [rules, setRules] = useState<PolicyRuleDraft[]>([]);
  const [classifiers, setClassifiers] = useState<ClassifierDraft[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.policyRules(id), api.classifiers(id)])
      .then(([ruleRows, classifierRows]) => {
        setRules(
          ruleRows.map((rule) => ({
            subjectKind: rule.subjectKind,
            subjectValue: rule.subjectValue,
            scopeKind: rule.scopeKind,
            scopeValue: rule.scopeValue,
            effect: rule.effect,
            maskRule: rule.maskRule,
            priority: rule.priority,
          })),
        );
        setClassifiers(
          classifierRows.map((item) => ({
            matchKind: item.matchKind,
            pattern: item.pattern,
            classification: item.classification,
            confidence: item.confidence,
          })),
        );
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [id]);

  function updateRule(index: number, patch: Partial<PolicyRuleDraft>) {
    setRules((current) => current.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));
  }

  function updateClassifier(index: number, patch: Partial<ClassifierDraft>) {
    setClassifiers((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function handleSave() {
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const [savedRules, savedClassifiers] = await Promise.all([
        api.savePolicyRules(id, rules),
        api.saveClassifiers(id, classifiers),
      ]);
      setNotice(
        `Saved ${savedRules.length} rule(s) and ${savedClassifiers.length} classifier(s). Rescan to apply classifier changes.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Policy"
        title="Masking policy"
        description="Rules decide how each person sees a column. The most specific scope wins (column, then table, then classification), then priority. Deny beats allow on a tie."
        actions={
          <Button onClick={() => void handleSave()} disabled={isSaving || isLoading}>
            {isSaving ? "Saving…" : "Save policy"}
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Policy error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert className="mb-4">
          <AlertTitle>Saved</AlertTitle>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Rules</CardTitle>
              <CardDescription>
                With no matching rule, the column&apos;s own mask setting applies. Mask rules also respect JIT
                grants; &quot;allow_unmask&quot; skips the grant; &quot;deny&quot; always redacts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {rules.length === 0 && <p className="text-sm text-mute">No rules yet.</p>}
              {rules.map((rule, index) => (
                <div
                  key={index}
                  className="grid items-center gap-2 rounded-xl border border-black/5 bg-white/60 p-3 md:grid-cols-[auto_1fr_auto_1.4fr_auto_auto_auto_auto]"
                >
                  <select
                    aria-label="Subject kind"
                    className={SELECT_CLASS}
                    value={rule.subjectKind}
                    onChange={(event) =>
                      updateRule(index, { subjectKind: event.target.value as PolicyRuleDraft["subjectKind"] })
                    }
                  >
                    {POLICY_SUBJECT_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Subject value"
                    placeholder={needsSubjectValue(rule.subjectKind) ? "analysts, ada@acme.com, acme.com" : "—"}
                    disabled={!needsSubjectValue(rule.subjectKind)}
                    value={rule.subjectValue}
                    onChange={(event) => updateRule(index, { subjectValue: event.target.value })}
                  />
                  <select
                    aria-label="Scope kind"
                    className={SELECT_CLASS}
                    value={rule.scopeKind}
                    onChange={(event) =>
                      updateRule(index, { scopeKind: event.target.value as PolicyRuleDraft["scopeKind"] })
                    }
                  >
                    {POLICY_SCOPE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Scope value"
                    placeholder={scopeHint(rule.scopeKind)}
                    value={rule.scopeValue}
                    onChange={(event) => updateRule(index, { scopeValue: event.target.value })}
                  />
                  <select
                    aria-label="Effect"
                    className={SELECT_CLASS}
                    value={rule.effect}
                    onChange={(event) =>
                      updateRule(index, { effect: event.target.value as PolicyRuleDraft["effect"] })
                    }
                  >
                    {POLICY_EFFECTS.map((effect) => (
                      <option key={effect} value={effect}>
                        {effect}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Mask rule"
                    className={SELECT_CLASS}
                    disabled={rule.effect !== "mask"}
                    value={rule.maskRule ?? "redact"}
                    onChange={(event) => updateRule(index, { maskRule: event.target.value as AppliedMaskRule })}
                  >
                    {APPLIED_MASK_RULES.map((mask) => (
                      <option key={mask} value={mask}>
                        {mask}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Priority"
                    type="number"
                    className="w-20"
                    value={rule.priority}
                    onChange={(event) => updateRule(index, { priority: Number(event.target.value) || 0 })}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRules((current) => current.filter((_, i) => i !== index))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button variant="secondary" onClick={() => setRules((current) => [...current, NEW_RULE])}>
                Add rule
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Custom classifiers</CardTitle>
              <CardDescription>
                Regex patterns (case-insensitive) checked before the built-in detectors on the next scan. Value
                patterns need at least 60% of sampled values to match.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {classifiers.length === 0 && <p className="text-sm text-mute">No custom classifiers yet.</p>}
              {classifiers.map((item, index) => (
                <div
                  key={index}
                  className="grid items-center gap-2 rounded-xl border border-black/5 bg-white/60 p-3 md:grid-cols-[auto_2fr_auto_auto_auto]"
                >
                  <select
                    aria-label="Match kind"
                    className={SELECT_CLASS}
                    value={item.matchKind}
                    onChange={(event) =>
                      updateClassifier(index, { matchKind: event.target.value as ClassifierDraft["matchKind"] })
                    }
                  >
                    {CLASSIFIER_MATCH_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Pattern"
                    className="font-mono text-xs"
                    placeholder={item.matchKind === "column_name" ? "^emp_?id$" : "^POL-\\d{6}$"}
                    value={item.pattern}
                    onChange={(event) => updateClassifier(index, { pattern: event.target.value })}
                  />
                  <select
                    aria-label="Classification"
                    className={SELECT_CLASS}
                    value={item.classification}
                    onChange={(event) =>
                      updateClassifier(index, {
                        classification: event.target.value as ClassifierDraft["classification"],
                      })
                    }
                  >
                    {CLASSIFICATIONS.map((classification) => (
                      <option key={classification} value={classification}>
                        {classification}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Confidence"
                    type="number"
                    step="0.05"
                    min={0}
                    max={1}
                    className="w-20"
                    value={item.confidence}
                    onChange={(event) => updateClassifier(index, { confidence: Number(event.target.value) })}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setClassifiers((current) => current.filter((_, i) => i !== index))}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                onClick={() => setClassifiers((current) => [...current, NEW_CLASSIFIER])}
              >
                Add classifier
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
