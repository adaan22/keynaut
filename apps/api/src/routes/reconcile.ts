import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { currentActor, sendError } from "../http.js";
import type { Actor } from "../services/auth.js";
import { checkDefinition } from "../services/comparison-input.js";
import { CONNECTORS } from "../services/connectors.js";
import { issuesToCsv } from "../services/issues.js";
import {
  acknowledgeIssue,
  browseSource,
  describeTable,
  selectTables,
  comparisonHistory,
  createComparison,
  createSource,
  deleteComparison,
  deleteSource,
  exportIssues,
  listComparisons,
  listSources,
  runComparison,
  updateSchedule,
} from "../services/reconcile.js";

const idParams = z.object({ id: z.string().uuid() });
const name = z.string().trim().min(1).max(100);
const ref = z.object({ table: z.string().max(200).optional(), query: z.string().max(20_000).optional() });

const schedule = {
  intervalMinutes: z.number().int().min(1).max(10_080).nullable().default(null),
  graceMinutes: z.number().int().min(0).max(10_080).default(0),
  changeColumn: z.string().max(128).nullable().default(null),
  fullEveryHours: z.number().int().min(1).max(720).default(24),
};

const tableName = z
  .string()
  .max(300)
  .regex(/^[A-Za-z_][A-Za-z0-9_$-]*(\.[A-Za-z_][A-Za-z0-9_$-]*){1,2}$/, "Unsupported table name");

const sourceBody = z.object({ name, type: z.string(), config: z.record(z.string(), z.string().max(20_000)) });
const comparisonBody = z.object({
  name,
  sourceId: z.string().uuid(),
  targetId: z.string().uuid(),
  sourceRef: ref,
  targetRef: ref,
  middleId: z.string().uuid().nullish(),
  middleRef: ref.nullish(),
  ...schedule,
  keys: z.array(z.string()).max(10),
  fields: z.array(z.string()).max(200),
});

/** These routes use stored database credentials, so only signed-in people may call them. */
async function handle(
  request: FastifyRequest,
  reply: FastifyReply,
  run: (actor: Actor) => Promise<unknown>,
) {
  try {
    const actor = await currentActor(request);
    if (actor.kind === "service") {
      throw Object.assign(new Error("Service accounts cannot use connections"), { statusCode: 403 });
    }
    return await run(actor);
  } catch (error) {
    return sendError(reply, error);
  }
}

export async function reconcileRoutes(app: FastifyInstance) {
  app.get("/api/connectors", (request, reply) => handle(request, reply, async () => CONNECTORS));
  app.get("/api/sources", (request, reply) => handle(request, reply, listSources));
  app.post("/api/sources", (request, reply) =>
    handle(request, reply, (actor) => createSource(sourceBody.parse(request.body), actor)),
  );
  app.delete("/api/sources/:id", (request, reply) =>
    handle(request, reply, async (actor) => {
      await deleteSource(idParams.parse(request.params).id, actor);
      return { ok: true };
    }),
  );
  app.get("/api/comparisons", (request, reply) => handle(request, reply, listComparisons));
  app.post("/api/comparisons", (request, reply) =>
    handle(request, reply, (actor) => {
      const body = comparisonBody.parse(request.body);
      const definition = checkDefinition(body);
      return createComparison({ ...body, definition }, actor);
    }),
  );
  app.get("/api/sources/:id/tables", (request, reply) =>
    handle(request, reply, async (actor) => ({
      tables: await browseSource(idParams.parse(request.params).id, actor),
    })),
  );
  app.get("/api/sources/:id/columns", (request, reply) =>
    handle(request, reply, (actor) =>
      describeTable(idParams.parse(request.params).id, z.object({ table: tableName }).parse(request.query).table, actor),
    ),
  );
  app.put("/api/sources/:id/tables", (request, reply) =>
    handle(request, reply, (actor) =>
      selectTables(
        idParams.parse(request.params).id,
        z.object({ tables: z.array(tableName).max(200) }).parse(request.body).tables,
        actor,
      ),
    ),
  );
  app.patch("/api/comparisons/:id", (request, reply) =>
    handle(request, reply, (actor) =>
      updateSchedule(idParams.parse(request.params).id, z.object(schedule).parse(request.body), actor),
    ),
  );
  app.delete("/api/comparisons/:id", (request, reply) =>
    handle(request, reply, async (actor) => {
      await deleteComparison(idParams.parse(request.params).id, actor);
      return { ok: true };
    }),
  );
  app.get("/api/comparisons/:id/history", (request, reply) =>
    handle(request, reply, (actor) => comparisonHistory(idParams.parse(request.params).id, actor)),
  );
  app.get("/api/comparisons/:id/issues.csv", (request, reply) =>
    handle(request, reply, async (actor) => {
      const issues = await exportIssues(idParams.parse(request.params).id, actor);
      return reply
        .header("content-type", "text/csv; charset=utf-8")
        .header("content-disposition", 'attachment; filename="mismatches.csv"')
        .send(issuesToCsv(issues));
    }),
  );
  app.post("/api/comparisons/:id/issues/:issueId/acknowledge", (request, reply) =>
    handle(request, reply, async (actor) => {
      const params = idParams.extend({ issueId: z.string().uuid() }).parse(request.params);
      await acknowledgeIssue(params.id, params.issueId, actor);
      return { ok: true };
    }),
  );
  app.post("/api/comparisons/:id/run", (request, reply) =>
    handle(request, reply, (actor) => runComparison(
        idParams.parse(request.params).id,
        actor,
        z.object({ full: z.boolean().default(false) }).parse(request.body ?? {}).full,
      )),
  );
}
