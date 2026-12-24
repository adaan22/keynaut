import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { currentActor, sendError } from "../http.js";
import type { Actor } from "../services/auth.js";
import { checkDefinition } from "../services/comparison-input.js";
import { CONNECTORS } from "../services/connectors.js";
import {
  createComparison,
  createSource,
  deleteSource,
  listComparisons,
  listSources,
  runComparison,
} from "../services/reconcile.js";

const idParams = z.object({ id: z.string().uuid() });
const name = z.string().trim().min(1).max(100);
const ref = z.object({ table: z.string().max(200).optional(), query: z.string().max(20_000).optional() });

const sourceBody = z.object({ name, type: z.string(), config: z.record(z.string().max(20_000)) });
const comparisonBody = z.object({
  name,
  sourceId: z.string().uuid(),
  targetId: z.string().uuid(),
  sourceRef: ref,
  targetRef: ref,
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
  app.post("/api/comparisons/:id/run", (request, reply) =>
    handle(request, reply, (actor) => runComparison(idParams.parse(request.params).id, actor)),
  );
}
