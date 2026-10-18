import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { currentActor, sendError } from "../http.js";
import { decideRequest, getRequest } from "../services/requests.js";

export async function requestRoutes(app: FastifyInstance) {
  app.get("/api/requests/:id", async (request, reply) => {
    try {
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      return getRequest(id);
    } catch (error) {
      return sendError(reply, error);
    }
  });

  app.post("/api/requests/:id/approve", async (request, reply) => {
    try {
      const actor = await currentActor(request);
      const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = z
        .object({
          decision: z.enum(["approve", "deny"]).default("approve"),
        })
        .parse(request.body ?? {});
      return decideRequest(id, body.decision, actor);
    } catch (error) {
      return sendError(reply, error);
    }
  });
}
