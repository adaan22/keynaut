import { config } from "../config.js";
import type { Actor } from "./auth.js";
import { getProject } from "./projects.js";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** An owner is a bootstrap admin from OWNER_EMAILS, or the person who created the project. */
export function isOwnerOf(input: {
  actorEmail: string;
  createdBy: string;
  ownerEmails: string[];
}): boolean {
  const email = normalizeEmail(input.actorEmail);
  return input.ownerEmails.includes(email) || normalizeEmail(input.createdBy) === email;
}

function forbidden(message: string): Error {
  return Object.assign(new Error(message), { statusCode: 403 });
}

/** Owners change who approves, what the policy is, and how columns are masked. */
export async function assertOwner(projectId: string, actor: Actor): Promise<void> {
  if (actor.kind === "service") {
    throw forbidden("Service accounts cannot change project settings");
  }
  const project = await getProject(projectId);
  const owner = isOwnerOf({
    actorEmail: actor.email,
    createdBy: project.createdBy,
    ownerEmails: config.ownerEmails,
  });
  if (!owner) {
    throw forbidden("Only a project owner can change this. Ask an owner, or set OWNER_EMAILS.");
  }
}

/** Separation of duties: nobody approves their own unmask request. */
export function assertNotSelfApproval(input: {
  requestedBy: string;
  approver: string;
  allowSelf?: boolean;
}): void {
  const allowSelf = input.allowSelf ?? config.allowSelfApproval;
  if (allowSelf) return;
  if (normalizeEmail(input.requestedBy) === normalizeEmail(input.approver)) {
    throw forbidden("You cannot approve your own request. A different approver has to sign off.");
  }
}
