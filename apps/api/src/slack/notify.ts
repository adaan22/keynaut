import { config } from "../config.js";

export async function notifySlack(text: string): Promise<void> {
  if (!config.slack.webhookUrl) return;
  try {
    await fetch(config.slack.webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch (error) {
    console.warn("Slack webhook failed", error);
  }
}
