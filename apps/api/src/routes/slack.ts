import type { FastifyInstance } from "fastify";
import { config } from "../config.js";

/**
 * Slack app skeleton for MVP:
 * - Incoming webhooks via SLACK_WEBHOOK_URL (used when requests are created/approved)
 * - Slash command receiver at POST /api/slack/commands
 * - Events API stub at POST /api/slack/events
 *
 * Full request signing verification lands with production Slack app credentials.
 */
export async function slackRoutes(app: FastifyInstance) {
  app.post("/api/slack/commands", async (request, reply) => {
    const body = request.body as Record<string, string> | undefined;
    const command = body?.command ?? "/superbase";
    const text = (body?.text ?? "help").trim();

    if (text === "help" || text === "") {
      return {
        response_type: "ephemeral",
        text: [
          `*SuperBase* commands (${command})`,
          "`/superbase status` — platform health",
          "`/superbase help` — this message",
          "Unmask approvals currently happen in the web dashboard.",
        ].join("\n"),
      };
    }

    if (text === "status") {
      return {
        response_type: "ephemeral",
        text: config.slack.webhookUrl
          ? "SuperBase API is up. Incoming webhooks are configured."
          : "SuperBase API is up. Set SLACK_WEBHOOK_URL to enable notifications.",
      };
    }

    return reply.send({
      response_type: "ephemeral",
      text: `Unknown command \`${text}\`. Try \`/superbase help\`.`,
    });
  });

  app.post("/api/slack/events", async (request) => {
    const body = request.body as { type?: string; challenge?: string } | undefined;
    if (body?.type === "url_verification") {
      return { challenge: body.challenge };
    }
    return { ok: true };
  });
}
