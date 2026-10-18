import type { SetupState, SetupStep } from "@superbase/shared";
import { query } from "../db/client.js";

const DEFAULT_ID = "default";

export async function getSetupState(): Promise<SetupState> {
  const existing = await query<{
    step: SetupStep;
    completed: boolean;
    projectId: string | null;
    updatedAt: Date;
  }>(
    `SELECT step, completed, project_id AS "projectId", updated_at AS "updatedAt"
       FROM setup_state WHERE id = $1`,
    [DEFAULT_ID],
  );
  if (existing.rowCount) {
    const row = existing.rows[0];
    return {
      step: row.step,
      completed: row.completed,
      projectId: row.projectId,
      updatedAt: new Date(row.updatedAt).toISOString(),
    };
  }
  const inserted = await query<{
    step: SetupStep;
    completed: boolean;
    projectId: string | null;
    updatedAt: Date;
  }>(
    `INSERT INTO setup_state (id, step, completed)
     VALUES ($1, 'welcome', false)
     RETURNING step, completed, project_id AS "projectId", updated_at AS "updatedAt"`,
    [DEFAULT_ID],
  );
  const row = inserted.rows[0];
  return {
    step: row.step,
    completed: row.completed,
    projectId: row.projectId,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

export async function saveSetupState(input: {
  step?: SetupStep;
  projectId?: string | null;
  completed?: boolean;
}): Promise<SetupState> {
  await getSetupState();
  const result = await query<{
    step: SetupStep;
    completed: boolean;
    projectId: string | null;
    updatedAt: Date;
  }>(
    `UPDATE setup_state
        SET step = COALESCE($2, step),
            project_id = COALESCE($3, project_id),
            completed = COALESCE($4, completed),
            updated_at = now()
      WHERE id = $1
      RETURNING step, completed, project_id AS "projectId", updated_at AS "updatedAt"`,
    [DEFAULT_ID, input.step ?? null, input.projectId ?? null, input.completed ?? null],
  );
  const row = result.rows[0];
  return {
    step: row.step,
    completed: row.completed,
    projectId: row.projectId,
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

export async function markSetupComplete(projectId: string): Promise<SetupState> {
  return saveSetupState({ step: "done", projectId, completed: true });
}
