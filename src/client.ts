/**
 * Host-agnostic client for the WebRobot Training Studio.
 *
 * The studio authors a fine-tuning plan — base model, data source (an existing dataset or an
 * new data collected by an ETL pipeline), training settings and the GPU — as a
 * `kind: FineTuning` manifest. This client carries the API calls the wizard needs, injected rather than
 * imported, so the studio can run outside the Next app (e.g. a WordPress plugin): the host
 * calls configureTrainingStudio() once with an apiBase and a token provider.
 *
 * Paths are kept as the app used them (relative BFF routes). The host decides via apiBase
 * whether those resolve to its own BFF proxy or straight to the backend.
 */
export interface TrainingStudioConfig {
  /** Prefixes every request path. '' keeps the app's relative BFF routes; a full origin points elsewhere. */
  apiBase: string;
  /** Returns the current bearer token (or null). A function, so a rotated token is picked up. */
  getToken: () => string | null;
}

let _config: TrainingStudioConfig | null = null;

export function configureTrainingStudio(cfg: TrainingStudioConfig): void {
  _config = { ...cfg, apiBase: cfg.apiBase.replace(/\/$/, '') };
}

function config(): TrainingStudioConfig {
  if (!_config) {
    // Default: same-origin BFF relative paths + JWT from localStorage — the Next app's behaviour.
    _config = {
      apiBase: '',
      getToken: () =>
        typeof localStorage !== 'undefined' ? localStorage.getItem('jwt') : null,
    };
  }
  return _config;
}

export class TrainingStudioError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
    this.name = 'TrainingStudioError';
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { apiBase, getToken } = config();
  const token = getToken();
  const res = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new TrainingStudioError(res.status, (j as any)?.error || `HTTP ${res.status}`, j);
  return j as T;
}

// The listing endpoints return either a bare array or a JSON:API-ish { data: [...] } — the app
// normalised at each call site; we normalise once here so components receive a plain array.
function asArray(result: any): any[] {
  return Array.isArray(result) ? result : result?.data || [];
}

// ── Data sources ─────────────────────────────────────────────────────────────

// Datasets available to use as the raw training data source (Step 2, dataset mode).
export const listDatasets = () => call<any>('GET', '/api/datasets').then(asArray);

// ── GPU ──────────────────────────────────────────────────────────────────────

/** GPUs with their current hourly price, for training and for serving (dedicated or serverless). */
export interface GpuOptions {
  provider: string;
  /** 'platform' = paid in WebRobot credits; 'tenant' = on the organization's own provider account */
  payer: 'platform' | 'tenant';
  credentialId?: number | null;
  /** seconds a serverless GPU stays on, and is paid, after the last request */
  idleSeconds?: number;
  gpus: Array<{
    id: string;
    name: string;
    vramGb: number;
    dedicatedUsdHour: number | null;
    serverlessUsdHour: number | null;
    /** RunPod's stock now for a dedicated GPU: HIGH, MEDIUM, LOW or NONE. */
    dedicatedStock?: string | null;
    dedicatedCreditsHour?: number | null;
    serverlessCreditsHour?: number | null;
    training?: boolean;
  }>;
}

export const getGpuOptions = () => call<GpuOptions>('GET', '/api/llm-gateway/options');

// ── Planning agent ───────────────────────────────────────────────────────────
// The wizard's agentic assistant is the platform profile `webrobot-finetune-planner` (agent_sdk + read-only MCP
// tools on the org's datasets). The host resolves its id and runs it with the user's credentials.

export const resolvePlannerProfile = () =>
  call<{ id: number }>('GET', '/api/agentic/designer-profile?name=webrobot-finetune-planner');

// The data engineer agent (system profile `webrobot-pipeline-designer`, the same as the Pipeline Designer's
// "Propose"): designs and validates an ETL pipeline against the live stage catalogue.
export const resolveDataEngineerProfile = () =>
  call<{ id: number }>('GET', '/api/agentic/designer-profile?name=webrobot-pipeline-designer');

// ── New data: run the approved ETL pipeline, then train on its output dataset ──
export interface EtlRun { projectId: string; jobId: string; executionId: string; pipelineName?: string; status?: string }
export const createAndRunEtl = (name: string, pipelineYaml: string) =>
  call<EtlRun>('POST', '/api/fine-tuning/etl', { name, pipelineYaml });
export const getEtlRun = (r: EtlRun) =>
  call<{ status: string; message?: string | null; dataset?: { id: string; name?: string; storagePath?: string; columns: string[] } }>(
    'GET', `/api/fine-tuning/etl?projectId=${encodeURIComponent(r.projectId)}&jobId=${encodeURIComponent(r.jobId)}&executionId=${encodeURIComponent(r.executionId)}`);

export const startAgentRun = (profileId: number, inputs: Record<string, string>) =>
  call<{ executionId: string; [k: string]: unknown }>('POST', '/api/agentic/start', { profileId, inputs });

export const getAgentRun = (executionId: string) =>
  call<any>('GET', `/api/agentic/${encodeURIComponent(executionId)}`);

// ── FineTuning manifest (RunPod engine) ──────────────────────────────────────
// The wizard writes a `kind: FineTuning` manifest (see manifest.ts); the host forwards it to the WebRobot
// Manifest API. Validate = dry run: cost ceiling, who pays, warnings. Apply = saved (not started).

export interface FineTuningManifestResult {
  dryRun: boolean;
  applied: Array<{
    kind: string;
    name: string;
    id?: number;
    status?: string;
    ceilingUsd?: number;
    ceilingCredits?: number;
    /** 'platform' = SaaS, charged in credits; 'tenant' = the organization's own RunPod key (BYOC) */
    payer?: 'platform' | 'tenant';
    warnings?: string[];
  }>;
  errors: string[];
}

export const validateFineTuningManifest = (yaml: string) =>
  call<FineTuningManifestResult>('POST', '/api/fine-tuning/manifest', { yaml, dryRun: true });
export const applyFineTuningManifest = (yaml: string) =>
  call<FineTuningManifestResult>('POST', '/api/fine-tuning/manifest', { yaml, dryRun: false });
/** Starts an applied FineTuning (spends money: only after the user confirmed the ceiling). */
export const startFineTuning = (id: number | string) =>
  call<any>('POST', `/api/fine-tuning/jobs/${encodeURIComponent(String(id))}/trigger`, {});
