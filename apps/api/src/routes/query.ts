import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { currentActor, sendError } from "../http.js";
import { runMaskedQuery } from "../services/query.js";

const MAX_SQL_CHARS = 20_000;

export async function queryRoutes(app: FastifyInstance) {
  app.post("/api/projects/:id/query", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = z.object({ sql: z.string().min(1).max(MAX_SQL_CHARS) }).parse(request.body);
      return await runMaskedQuery(id, body.sql, actor);
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
