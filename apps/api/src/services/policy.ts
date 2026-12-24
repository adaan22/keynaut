import type {
  AppliedMaskRule,
  ClassifierMatchKind,
  Classification,
  CustomClassifier,
  PolicyEffect,
  PolicyRule,
  PolicyScopeKind,
  PolicySubjectKind,
} from "@superbase/shared";
import { query } from "../db/client.js";
import { writeAudit, type AuditActor } from "./audit.js";
import { getProject } from "./projects.js";

export type PolicyRuleInput = {
  subjectKind: PolicySubjectKind;
  subjectValue: string;
  scopeKind: PolicyScopeKind;
  scopeValue: string;
  effect: PolicyEffect;
  maskRule?: AppliedMaskRule | null;
  priority?: number;
};

export type CustomClassifierInput = {
  matchKind: ClassifierMatchKind;
  pattern: string;
  classification: Classification;
  confidence?: number;
};

const RULE_SELECT = `SELECT id, project_id AS "projectId", subject_kind AS "subjectKind",
       subject_value AS "subjectValue", scope_kind AS "scopeKind", scope_value AS "scopeValue",
       effect, mask_rule AS "maskRule", priority, created_by AS "createdBy",
       created_at AS "createdAt"
  FROM policy_rules`;

const CLASSIFIER_SELECT = `SELECT id, project_id AS "projectId", match_kind AS "matchKind",
       pattern, classification, confidence, created_at AS "createdAt"
  FROM custom_classifiers`;

function badRequest(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 400 });
}

export async function listRules(projectId: string): Promise<PolicyRule[]> {
  const result = await query<PolicyRule>(
    `${RULE_SELECT} WHERE project_id = $1 ORDER BY priority DESC, created_at`,
    [projectId],
  );
  return result.rows;
}

export async function replaceRules(
  projectId: string,
  items: PolicyRuleInput[],
  actor: AuditActor,
): Promise<PolicyRule[]> {
  await getProject(projectId);
  for (const item of items) {
    if (item.effect === "mask" && !item.maskRule) {
      throw badRequest("A mask rule needs a maskRule");
    }
    if (item.subjectKind !== "everyone" && item.subjectKind !== "service" && !item.subjectValue.trim()) {
      throw badRequest(`Subject kind ${item.subjectKind} needs a value`);
    }
    if (!item.scopeValue.trim()) throw badRequest("Rule scope value is required");
  }

  const createdBy = typeof actor === "string" ? actor : actor.email;
  await query("DELETE FROM policy_rules WHERE project_id = $1", [projectId]);
  for (const item of items) {
    await query(
      `INSERT INTO policy_rules
         (project_id, subject_kind, subject_value, scope_kind, scope_value,
          effect, mask_rule, priority, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        projectId,
        item.subjectKind,
        item.subjectValue.trim(),
        item.scopeKind,
        item.scopeValue.trim(),
        item.effect,
        item.effect === "mask" ? item.maskRule : null,
        item.priority ?? 0,
        createdBy,
      ],
    );
  }
  await writeAudit({
    projectId,
    actor,
    action: "policy.update",
    resource: `project:${projectId}`,
    metadata: { ruleCount: items.length },
  });
  return listRules(projectId);
}

export async function listClassifiers(projectId: string): Promise<CustomClassifier[]> {
  const result = await query<CustomClassifier>(
    `${CLASSIFIER_SELECT} WHERE project_id = $1 ORDER BY created_at`,
    [projectId],
  );
  return result.rows;
}

export async function replaceClassifiers(
  projectId: string,
  items: CustomClassifierInput[],
  actor: AuditActor,
): Promise<CustomClassifier[]> {
  await getProject(projectId);
  for (const item of items) {
    try {
      new RegExp(item.pattern, "i");
    } catch {
      throw badRequest(`Invalid regular expression: ${item.pattern}`);
    }
  }
  await query("DELETE FROM custom_classifiers WHERE project_id = $1", [projectId]);
  for (const item of items) {
    await query(
      `INSERT INTO custom_classifiers (project_id, match_kind, pattern, classification, confidence)
       VALUES ($1, $2, $3, $4, $5)`,
      [projectId, item.matchKind, item.pattern, item.classification, item.confidence ?? 0.9],
    );
  }
  await writeAudit({
    projectId,
    actor,
    action: "classifier.update",
    resource: `project:${projectId}`,
    metadata: { classifierCount: items.length },
  });
  return listClassifiers(projectId);
}
