/**
 * Host-agnostic client for the WebRobot Training Studio.
 *
 * The studio authors a fine-tuning plan — base model, data source (an existing dataset or an
 * external URL, optionally shaped by an ETL pipeline), training hyperparameters, AI provider
 * (TogetherAI/OpenAI/Runpod) and optional Hugging Face publishing — and submits it as a
 * fine-tuning job. This client carries the API calls the wizard needs, injected rather than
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

// Same as call<T>, but does NOT throw on a non-2xx: it returns the parsed body along with the
// HTTP status. Used where the wizard renders the API's own { valid, error } contract inline
// rather than surfacing an exception.
async function callRaw<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; body: T }> {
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
  const j = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, body: j };
}

// The listing endpoints return either a bare array or a JSON:API-ish { data: [...] } — the app
// normalised at each call site; we normalise once here so components receive a plain array.
function asArray(result: any): any[] {
  return Array.isArray(result) ? result : result?.data || [];
}

// ── Data sources ─────────────────────────────────────────────────────────────

// Datasets available to use as the raw training data source (Step 2, dataset mode).
export const listDatasets = () => call<any>('GET', '/api/datasets').then(asArray);

// ── Pipeline template sources (Step 3) ───────────────────────────────────────

// Existing agents, used as an ETL pipeline template (pipeline YAML + PySpark starting point).
export const listAgents = () => call<any>('GET', '/api/agents').then(asArray);
// Existing projects, used as an ETL pipeline template (their jobs' pipelines).
export const listProjects = () => call<any>('GET', '/api/projects').then(asArray);

// ── AI provider (Step 6) ─────────────────────────────────────────────────────

// TogetherAI cloud credentials the tenant has stored (optional credential picker).
export const listTogetherAiCredentials = () =>
  call<any>('GET', '/api/cloud-credentials?provider=TOGETHERAI').then(asArray);

// Cloud credentials of a given provider (e.g. 'runpod': the tenant's RunPod key, used by the
// RunPod engine). Only id and name are needed by the wizard; the key itself stays server side.
export const listCloudCredentials = (provider: string) =>
  call<any>('GET', `/api/cloud-credentials?provider=${encodeURIComponent(provider)}`).then(asArray);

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

// ── Hugging Face (Step 7) ────────────────────────────────────────────────────

export interface HfTokenValidation {
  valid?: boolean;
  name?: string;
  type?: 'user' | 'org';
  orgs?: string[];
  error?: string;
}

// Validate a Hugging Face token (whoami). The token is sent only for this check and never
// persisted. Returns the raw contract + HTTP status so the step can render valid/error inline.
export const validateHfToken = (token: string) =>
  callRaw<HfTokenValidation>('POST', '/api/fine-tuning/hf/validate-token', { token });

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

// ── Submit (Step 8) ──────────────────────────────────────────────────────────

// Submit the fine-tuning job. The wizard maps its camelCase state to this snake_case payload;
// the HF token (inside huggingFace) is forwarded but never persisted by the route.
export const createFineTuningJob = (payload: unknown) =>
  call<{ id: string; [k: string]: unknown }>('POST', '/api/fine-tuning/jobs', payload);
