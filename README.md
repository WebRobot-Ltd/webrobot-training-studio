# webrobot-training-studio

The **WebRobot fine-tuning wizard** as a host-agnostic React component: six steps to fine-tune an
open-weight **language model** (full, LoRA or QLoRA) on your data, either an existing dataset or one
collected by an ETL pipeline. Extracted from the WebRobot dashboard so the same wizard can be embedded elsewhere
(for example a WordPress plugin), the same way as
[`webrobot-agentic-studio`](https://github.com/WebRobot-Ltd/webrobot-agentic-studio).

## What it does

1. **Model** — an open-weight language model from the list, or any Hugging Face id. Image, music and embedding
   models are shown as in progress.
2. **Data** — a dataset of the organization, or new data collected by a pipeline the assistant designs.
3. **Examples** — how a row becomes a training example (templates, or answers written by a teacher model).
4. **Training** — full, LoRA or QLoRA, and the settings.
5. **GPU** — provider (RunPod; others in progress), GPU with its **cost per hour**, maximum hours.
6. **Review** — the `kind: FineTuning` manifest, checked by the API, and the maximum cost to accept.

## Install

```bash
npm install webrobot-training-studio react lucide-react
```

`react` and `lucide-react` are peer dependencies.

## Configure

Host-agnostic: inject the API base and a token provider once. The core imports neither a token
helper nor `process.env`.

```ts
import { configureTrainingStudio } from 'webrobot-training-studio';

configureTrainingStudio({
  apiBase: '',                                   // '' keeps same-origin BFF paths; a full origin points elsewhere
  getToken: () => localStorage.getItem('jwt'),   // a function, so a rotated token is picked up
});
```

## Use

```tsx
import { ModelFineTuningWizard } from 'webrobot-training-studio';

export function TrainingStudio() {
  return (
    <ModelFineTuningWizard
      // optional — the host decides what to do once the job is created
      onJobCreated={(job) => router.push(`/dashboard/models/fine-tuning/${job.id}`)}
      cancelHref="/dashboard/models"
    />
  );
}
```

With no `onJobCreated`, the wizard navigates to `/dashboard/models/fine-tuning/:id` via
`window.location`, preserving the original dashboard behaviour.

## Endpoints

Prefixed with the configured `apiBase`, sent with `Authorization: Bearer <token>`:

- `GET /api/datasets` — dataset picker
- `GET /api/llm-gateway/options` — GPUs with their current cost per hour
- `POST /api/fine-tuning/etl`, `GET /api/fine-tuning/etl` — new data from a pipeline
- `POST /api/fine-tuning/manifest` — dry run and save of the plan
- `POST /api/fine-tuning/jobs/{id}/trigger` — start, after the maximum cost is accepted
- `/api/agentic/*` — the planning assistant

## Build

```bash
npm run build      # tsc → dist/
npm run typecheck
```

The core (`configureTrainingStudio` + the client) typechecks with no React present; the
components need `react`.

## License

MIT © WebRobot Ltd
