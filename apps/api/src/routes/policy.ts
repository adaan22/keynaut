import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CLASSIFICATIONS,
  CLASSIFIER_MATCH_KINDS,
  MASK_RULES,
  POLICY_EFFECTS,
  POLICY_SCOPE_KINDS,
  POLICY_SUBJECT_KINDS,
  type AppliedMaskRule,
} from "@superbase/shared";
import { currentActor, sendError } from "../http.js";
import { assertOwner } from "../services/access.js";
import {
  listClassifiers,
  listRules,
  replaceClassifiers,
  replaceRules,
} from "../services/policy.js";
import { getProject } from "../services/projects.js";

const params = z.object({ id: z.string().uuid() });

const APPLIED_MASK_RULES = MASK_RULES.filter(
  (rule): rule is AppliedMaskRule => rule !== "inherit" && rule !== "partial",
);

const ruleSchema = z.object({
  subjectKind: z.enum(POLICY_SUBJECT_KINDS),
  subjectValue: z.string().default(""),
  scopeKind: z.enum(POLICY_SCOPE_KINDS),
  scopeValue: z.string().min(1),
  effect: z.enum(POLICY_EFFECTS),
  maskRule: z
    .string()
    .refine((value) => (APPLIED_MASK_RULES as readonly string[]).includes(value), "Invalid mask rule")
    .nullable()
    .optional(),
  priority: z.number().int().min(-1000).max(1000).optional(),
});

const classifierSchema = z.object({
  matchKind: z.enum(CLASSIFIER_MATCH_KINDS),
  pattern: z.string().min(1).max(200),
  classification: z.enum(CLASSIFICATIONS),
  confidence: z.number().min(0).max(1).optional(),
});

export async function policyRoutes(app: FastifyInstance) {
  app.get("/api/projects/:id/policy/rules", async (request, reply) => {
    try {
      await currentActor(request);
      const { id } = params.parse(request.params);
      await getProject(id);
      return listRules(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.put("/api/projects/:id/policy/rules", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = params.parse(request.params);
      await getProject(id);
      await assertOwner(id, actor);
      const body = z.object({ items: z.array(ruleSchema).max(200) }).parse(request.body);
      return replaceRules(
        id,
        body.items.map((item) => ({ ...item, maskRule: (item.maskRule ?? null) as AppliedMaskRule | null })),
        actor,
      );
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/policy/classifiers", async (request, reply) => {
    try {
      await currentActor(request);
      const { id } = params.parse(request.params);
      await getProject(id);
      return listClassifiers(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.put("/api/projects/:id/policy/classifiers", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = params.parse(request.params);
      await getProject(id);
      await assertOwner(id, actor);
      const body = z.object({ items: z.array(classifierSchema).max(100) }).parse(request.body);
      return replaceClassifiers(id, body.items, actor);
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
