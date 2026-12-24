# Current repository analysis (pre-pivot)

The existing git repository is **Flowilis**, an engineer-screening product: TanStack Start / Vite UI plus an Express API for AI-generated sandbox simulations.

Old Flowilis files were **left in place** at the repository root. SuperBase lives in `keynaut/` and does not import Flowilis domain models.

## Reusable (kept and reused)

| Area | Path | Why it is reusable |
| --- | --- | --- |
| shadcn/ui primitives | `src/components/ui/*` | Generic Button, Card, Input, Label, Table, Badge, Dialog, Textarea, Select, Tabs, Checkbox, Alert, Separator, Skeleton |
| Class-name helper | `src/lib/utils.ts` (`cn`) | Tailwind merge utility used by every UI primitive |
| Design tokens | `src/styles.css` | Ink / lime / lavender palette, Plus Jakarta Sans, radius scale |
| Layout language | `src/components/app/shell.tsx` | Sidebar + ambient blobs + rounded cards — visual pattern only |
| Tailwind / shadcn config | `components.json`, Tailwind v4 | Same stack the new Next.js app uses |
| Tooling patterns | `tsconfig.json`, Prettier | TypeScript + formatting conventions |

Copied into `superbase/apps/web/components/ui` (not rewritten):

- `button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`, `table.tsx`, `badge.tsx`
- `dialog.tsx`, `textarea.tsx`, `select.tsx`, `tabs.tsx`, `checkbox.tsx`
- `alert.tsx`, `separator.tsx`, `skeleton.tsx`

## Old-project-specific (ignored, not deleted)

| Area | Path | Why it is not reused |
| --- | --- | --- |
| Simulation / sandbox domain | `src/types/*`, `src/lib/scenario.ts`, `src/lib/app-store.ts` | Flowilis data models |
| Candidate sandbox UI | `src/components/sandbox/*`, `src/routes/sandbox.$sessionId.tsx` | Screening UX |
| Marketing + workspace routes | `src/routes/{index,product,pricing,auth,app*}.tsx` | Flowilis product pages |
| Express grading/chat API | `server/src/**` | OpenAI chat, grading, SQLite sessions |
| Session blueprint | `temp/basic_simulation.json` | Old fixture |

Do **not** import these into SuperBase. They can be removed in a later cleanup sprint.
