import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { APPROVER_KINDS, SETUP_STEPS } from "@superbase/shared";
import { testSourceConnection } from "../db/source.js";
import { currentActor, sendError } from "../http.js";
import { assertOwner } from "../services/access.js";
import { listApprovers, replaceApprovers } from "../services/approvers.js";
import { writeAudit } from "../services/audit.js";
import { listUsers } from "../services/auth.js";
import { connectProject, createProject, getProject } from "../services/projects.js";
import { getSetupState, markSetupComplete, saveSetupState } from "../services/setup.js";

const connectionBody = z.object({
  host: z.string().min(1),
  port: z.coerce.number().int().min(1).max(65535).default(5432),
  user: z.string().min(1),
  password: z.string().min(1),
  database: z.string().min(1),
  ssl: z.boolean().optional(),
});

export async function setupRoutes(app: FastifyInstance) {
  app.get("/api/setup", async (request, reply) => {
    try {
      await currentActor(request);
      return getSetupState();
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.patch("/api/setup", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const body = z
        .object({
          step: z.enum(SETUP_STEPS).optional(),
          projectId: z.string().uuid().optional(),
          completed: z.boolean().optional(),
        })
        .parse(request.body);
      const state = body.completed && body.projectId
        ? await markSetupComplete(body.projectId)
        : await saveSetupState(body);
      await writeAudit({
        actor,
        action: "setup.update",
        resource: "setup:default",
        metadata: { step: state.step, completed: state.completed, projectId: state.projectId },
      });
      return state;
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/setup/connect", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const body = z
        .object({
          name: z.string().min(1).default("Production replica"),
          description: z.string().optional(),
          projectId: z.string().uuid().optional(),
        })
        .merge(connectionBody)
        .parse(request.body);

      await testSourceConnection(body);
      const existingId = body.projectId ?? (await getSetupState()).projectId;
      if (existingId) await assertOwner(existingId, actor);
      const project = existingId
        ? await getProject(existingId)
        : await createProject({
            name: body.name,
            description: body.description ?? "Connected during first-run setup",
            actor,
          });
      const connection = await connectProject(project.id, { ...body, actor });
      const state = await saveSetupState({ step: "scan", projectId: project.id });
      return { project, connection, setup: state };
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/connections/test", async (request, reply) => {
    try {
      await currentActor(request);
      const body = connectionBody.parse(request.body);
      return await testSourceConnection(body);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/users", async (request, reply) => {
    try {
      await currentActor(request);
      return listUsers();
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.get("/api/projects/:id/approvers", async (request, reply) => {
    try {
      await currentActor(request);
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      await getProject(id);
      return listApprovers(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.put("/api/projects/:id/approvers", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      await getProject(id);
      await assertOwner(id, actor);
      const body = z
        .object({
          items: z
            .array(
              z.object({
                kind: z.enum(APPROVER_KINDS),
                value: z.string().min(1),
              }),
            )
            .max(50),
        })
        .parse(request.body);
      const approvers = await replaceApprovers(id, body.items);
      await writeAudit({
        projectId: id,
        actor,
        action: "approvers.update",
        resource: `project:${id}`,
        metadata: { count: approvers.length },
      });
      return approvers;
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
