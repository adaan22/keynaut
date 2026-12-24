import { CLASSIFICATIONS, MASKING_RULES, MAX_UNMASK_MINUTES } from "@superbase/shared";
import PDFDocument from "pdfkit";
import { listAuditAll } from "./audit.js";
import { listClassifiers, listRules } from "./policy.js";
import { getProject } from "./projects.js";
import { listRequests } from "./requests.js";
import { listTables } from "./scan.js";

export async function buildEvidencePack(projectId: string) {
  const [project, inventory, accessLog, requests, policyRules, customClassifiers] = await Promise.all([
    getProject(projectId),
    listTables(projectId),
    listAuditAll(projectId),
    listRequests(projectId),
    listRules(projectId),
    listClassifiers(projectId),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    project,
    policy: {
      defaultMask: true as const,
      jitRequired: true as const,
      maxUnmaskMinutes: MAX_UNMASK_MINUTES,
      supportedClassifications: [...CLASSIFICATIONS],
      maskingRules: MASKING_RULES,
      rules: policyRules,
      customClassifiers,
    },
    inventory,
    accessLog,
    approvalHistory: requests,
    requests,
  };
}

type EvidencePack = Awaited<ReturnType<typeof buildEvidencePack>>;

export function evidenceToCsv(pack: EvidencePack): string {
  const lines = [
    "section,timestamp,actor,action,resource,reason,status,approved_by",
    ...pack.accessLog.map((event) =>
      [
        "access",
        event.createdAt,
        csv(String(event.actor)),
        csv(String(event.action)),
        csv(String(event.resource)),
        csv(String(event.reason ?? "")),
        "",
        csv(String((event.metadata as { approvedBy?: string } | null)?.approvedBy ?? "")),
      ].join(","),
    ),
    ...pack.approvalHistory.map((request) =>
      [
        "approval",
        request.createdAt,
        csv(String(request.requestedBy)),
        "unmask.request",
        csv(String(request.tableName)),
        csv(String(request.reason)),
        csv(String(request.status)),
        csv(String(request.approvedBy ?? "")),
      ].join(","),
    ),
  ];
  return lines.join("\n");
}

function csv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export function evidenceToPdf(pack: EvidencePack): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: "LETTER" });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fontSize(18).text("SuperBase evidence pack");
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor("#444").text(`Generated ${pack.generatedAt}`);
    doc.fillColor("#000");
    doc.moveDown();

    section(doc, "Project");
    doc.fontSize(10).text(`Name: ${pack.project.name}`);
    doc.text(`Id: ${pack.project.id}`);
    doc.text(`Created by: ${pack.project.createdBy}`);
    doc.text(pack.project.description ?? "");
    doc.moveDown();

    section(doc, "Policy summary");
    doc.fontSize(10);
    doc.text("Production columns are masked by default.");
    doc.text("Unmask requires a time-boxed approval. Grants auto-revoke when they expire.");
    doc.text("Human actions are attributed to SSO users (email, name, subject).");
    doc.text(`Maximum grant length: ${pack.policy.maxUnmaskMinutes / 60} hours.`);
    doc.text(`Classifications: ${pack.policy.supportedClassifications.join(", ")}`);
    for (const [key, value] of Object.entries(pack.policy.maskingRules)) {
      doc.text(`• ${key}: ${value}`);
    }
    doc.moveDown(0.4);

    doc.fontSize(11).text("Policy rules");
    doc.fontSize(9);
    if (pack.policy.rules.length === 0) doc.text("No custom policy rules. Column defaults apply.");
    for (const rule of pack.policy.rules) {
      const subject = rule.subjectValue ? `${rule.subjectKind}:${rule.subjectValue}` : rule.subjectKind;
      const outcome = rule.effect === "mask" ? `mask=${rule.maskRule}` : rule.effect;
      doc.text(`• ${subject} on ${rule.scopeKind}:${rule.scopeValue} -> ${outcome} (priority ${rule.priority})`);
    }
    doc.moveDown(0.4);

    doc.fontSize(11).text("Custom classifiers");
    doc.fontSize(9);
    if (pack.policy.customClassifiers.length === 0) doc.text("None. Built-in detectors only.");
    for (const item of pack.policy.customClassifiers) {
      doc.text(`• ${item.matchKind} /${item.pattern}/ -> ${item.classification} (${Math.round(item.confidence * 100)}%)`);
    }
    doc.moveDown();

    section(doc, "Data inventory");
    for (const table of pack.inventory) {
      doc.fontSize(11).text(`${table.schemaName}.${table.tableName} (${table.rowCount ?? "?"} rows)`);
      doc.fontSize(9);
      for (const column of table.columns) {
        doc.text(
          `  ${column.columnName}  ${column.dataType}  ${column.classification}  mask=${column.maskRule}  confidence=${Math.round(column.confidence * 100)}%`,
        );
      }
      doc.moveDown(0.4);
    }
    if (pack.inventory.length === 0) doc.fontSize(10).text("No tables scanned yet.");
    doc.moveDown();

    section(doc, "Approval history");
    if (pack.approvalHistory.length === 0) {
      doc.fontSize(10).text("No unmask requests.");
    }
    for (const request of pack.approvalHistory) {
      doc.fontSize(9).text(
        `${formatStamp(request.createdAt)}  ${request.status}  ${request.tableName}  columns=${request.columns.join(", ")}`,
      );
      doc.text(
        `  requested by ${request.requestedByName || request.requestedBy}; approved by ${request.approvedByName || request.approvedBy || "—"}; why: ${request.reason}`,
      );
      if (request.expiresAt) doc.text(`  expires ${formatStamp(request.expiresAt)}`);
    }
    doc.moveDown();

    section(doc, "Access log");
    const events = pack.accessLog.slice(0, 200);
    for (const event of events) {
      const approvedBy = (event.metadata as { approvedBy?: string } | null)?.approvedBy;
      doc.fontSize(8).text(
        `${formatStamp(String(event.createdAt))}  ${event.actorName || event.actor}  ${event.action}  ${event.resource}${
          event.reason ? `  why: ${event.reason}` : ""
        }${approvedBy ? `  approved by ${approvedBy}` : ""}`,
      );
    }
    if (pack.accessLog.length > events.length) {
      doc.moveDown(0.4);
      doc.fontSize(9).text(`Showing ${events.length} of ${pack.accessLog.length} events. Export JSON for the full log.`);
    }

    doc.end();
  });
}

function section(doc: InstanceType<typeof PDFDocument>, title: string) {
  doc.fontSize(13).fillColor("#111").text(title);
  doc.moveDown(0.2);
  doc.fillColor("#000");
}

function formatStamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}
