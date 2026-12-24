import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { MASK_RULES, parseDurationToMinutes } from "@superbase/shared";
import { currentActor, sendError } from "../http.js";
import { assertOwner } from "../services/access.js";
import { listAudit, writeAudit } from "../services/audit.js";
import { buildEvidencePack, evidenceToCsv, evidenceToPdf } from "../services/evidence.js";
import { enqueueScan, getScanJob } from "../services/jobs.js";
import { getMaskedTable } from "../services/masking.js";
import { connectProject, createProject, getProject, listProjects } from "../services/projects.js";
import { createRequest, listRequests } from "../services/requests.js";
import { listTables, updateColumnMask } from "../services/scan.js";

const uuid = z.string().uuid();

export async function projectRoutes(app: FastifyInstance) {
  app.get("/api/projects", async () => listProjects());

  app.post("/api/projects", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const body = z
        .object({
          name: z.string().min(1),
          description: z.string().optional(),
        })
        .parse(request.body);
      return createProject({ ...body, actor });
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id", async (request, reply) => {
    try {
      const { id } = z.object({ id: uuid }).parse(request.params);
      return getProject(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/projects/:id/connect", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: uuid }).parse(request.params);
      const body = z
        .object({
          host: z.string().min(1),
          port: z.coerce.number().int().min(1).max(65535).default(5432),
          user: z.string().min(1),
          password: z.string().min(1),
          database: z.string().min(1),
          ssl: z.boolean().optional(),
        })
        .parse(request.body);
      await assertOwner(id, actor);
      return connectProject(id, { ...body, actor });
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/projects/:id/scan", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: uuid }).parse(request.params);
      const job = await enqueueScan(id, actor);
      return reply.code(202).send(job);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/scans/:jobId", async (request, reply) => {
    try {
      const params = z.object({ id: uuid, jobId: uuid }).parse(request.params);
      return getScanJob(params.id, params.jobId);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/tables", async (request, reply) => {
    try {
      const { id } = z.object({ id: uuid }).parse(request.params);
      const filters = z
        .object({
          q: z.string().optional(),
          classification: z.string().optional(),
        })
        .parse(request.query);
      return listTables(id, filters);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.patch("/api/projects/:id/columns/:columnId", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const params = z.object({ id: uuid, columnId: uuid }).parse(request.params);
      const body = z.object({ maskRule: z.enum(MASK_RULES) }).parse(request.body);
      await assertOwner(params.id, actor);
      return updateColumnMask(params.id, params.columnId, body.maskRule, actor);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/tables/:tableId/masked", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const params = z.object({ id: uuid, tableId: uuid }).parse(request.params);
      return getMaskedTable(params.id, params.tableId, actor);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/projects/:id/requests", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: uuid }).parse(request.params);
      const body = z
        .object({
          tableId: uuid,
          columnIds: z.array(uuid).min(1),
          duration: z.union([z.string(), z.number()]),
          reason: z.string().min(3),
        })
        .parse(request.body);
      let durationMinutes: number;
      try {
        durationMinutes = parseDurationToMinutes(body.duration);
      } catch (error) {
        throw Object.assign(error instanceof Error ? error : new Error("Invalid duration"), {
          statusCode: 400,
        });
      }
      return createRequest({
        projectId: id,
        tableId: body.tableId,
        columnIds: body.columnIds,
        durationMinutes,
        reason: body.reason,
        actor,
      });
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/requests", async (request, reply) => {
    try {
      const { id } = z.object({ id: uuid }).parse(request.params);
      return listRequests(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/audit", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: uuid }).parse(request.params);
      const filters = z
        .object({
          actor: z.string().optional(),
          table: z.string().optional(),
          from: z.string().optional(),
          to: z.string().optional(),
          page: z.coerce.number().int().positive().optional(),
          pageSize: z.coerce.number().int().positive().optional(),
        })
        .parse(request.query);
      const events = await listAudit(id, filters);
      await writeAudit({
        projectId: id,
        actor,
        action: "audit.read",
        resource: `project:${id}`,
        metadata: filters,
      });
      return events;
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/evidence", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: uuid }).parse(request.params);
      const queryParams = z
        .object({ format: z.enum(["json", "csv", "pdf"]).optional() })
        .parse(request.query);
      await writeAudit({
        projectId: id,
        actor,
        action: "evidence.export",
        resource: `project:${id}`,
        metadata: { format: queryParams.format ?? "json" },
      });
      const pack = await buildEvidencePack(id);
      if (queryParams.format === "csv") {
        reply.header("content-type", "text/csv; charset=utf-8");
        reply.header("content-disposition", `attachment; filename="superbase-evidence-${id}.csv"`);
        return evidenceToCsv(pack);
      }
      if (queryParams.format === "pdf") {
        const pdf = await evidenceToPdf(pack);
        reply.header("content-type", "application/pdf");
        reply.header("content-disposition", `attachment; filename="superbase-evidence-${id}.pdf"`);
        return reply.send(pdf);
      }
      return pack;
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
