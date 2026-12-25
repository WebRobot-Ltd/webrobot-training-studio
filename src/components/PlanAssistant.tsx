'use client';

// Agentic assistant of the wizard: the person describes what the model should learn, the platform agent
// `webrobot-finetune-planner` looks at the organization's datasets and answers with a FineTuningPlan (data,
// training examples, base model, method, GPU and cost). The wizard fills its steps with it; nothing is started:
// the person reviews each step and submits, and the spend is confirmed on the job page.

import { useEffect, useState } from 'react';
import { BASE_MODELS, kindOf } from '../models';
import { getAgentRun, listDatasets, resolvePlannerProfile, startAgentRun } from '../client';
import type { FineTuningWizardData } from './ModelFineTuningWizard';

const RUN_KEY = 'wr_finetune_planner_run';
const EXAMPLES = [
  'A small model that classifies public tenders into sectors, from the tenders we collected',
  'Teach a model to summarize our news articles in two sentences in Italian',
  'Extract venue, city and date from event descriptions as JSON',
];

export interface FineTuningPlan {
  modelName?: string;
  modelDescription?: string;
  baseModel?: string;
  modelType?: FineTuningWizardData['modelType'];
  datasetId?: string | number | null;
  /** No suitable dataset: brief for the data engineer agent (Step 2 → New data). */
  etlGoal?: string;
  prepare?: {
    promptTemplate?: string; responseTemplate?: string; systemPrompt?: string;
    teacherModel?: string; teacherInstruction?: string; maxRows?: number | null;
    /** Music: promptTemplate is the caption of each clip; the audio column, clip length and listening prompts. */
    audioColumn?: string; clipSeconds?: number; listenPrompts?: string[];
  };
  training?: {
    method?: 'full' | 'lora' | 'qlora'; loraR?: number; loraAlpha?: number; epochs?: number;
    learningRate?: number; batchSize?: number; validationSplit?: number; maxExamples?: number | null;
  };
  runpod?: { gpuType?: string; hours?: number; evaluate?: boolean };
}

/** First JSON object in the run result that is a plan (kind FineTuningPlan) or a question ({needs}). */
export function extractPlan(result: unknown): { plan?: FineTuningPlan; summary?: string; warnings?: string[]; needs?: string } {
  let found: any;
  let needs: string | undefined;
  const parse = (txt: string) => {
    const a = txt.indexOf('{');
    const b = txt.lastIndexOf('}');
    if (a < 0 || b <= a) return undefined;
    try { return JSON.parse(txt.slice(a, b + 1)); } catch { return undefined; }
  };
  const walk = (v: any, depth = 0) => {
    if (found || depth > 8 || v == null) return;
    if (typeof v === 'string') { const o = parse(v); if (o !== undefined) walk(o, depth + 1); return; }
    if (typeof v !== 'object') return;
    if (v.kind === 'FineTuningPlan' && v.plan) { found = v; return; }
    if (typeof v.needs === 'string') needs = v.needs;
    Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(result);
  return found ? { plan: found.plan, summary: found.summary, warnings: found.warnings } : { needs };
}

/** The wizard state a plan produces (dataset columns and path are read from the dataset list). */
export async function planToWizard(plan: FineTuningPlan, current: FineTuningWizardData): Promise<Partial<FineTuningWizardData>> {
  const u: Partial<FineTuningWizardData> = {};
  const kind = (plan.baseModel && kindOf(plan.baseModel)) || plan.modelType || 'llm';
  if (kind !== 'llm') throw new Error('Only language models can be trained from here today: the other kinds are in progress.');
  if (plan.modelName) u.modelName = plan.modelName;
  if (plan.modelDescription) u.modelDescription = plan.modelDescription;
  u.modelType = 'llm';
  if (plan.baseModel) {
    const known = BASE_MODELS.map((m) => m.id);
    if (known.includes(plan.baseModel)) { u.baseModel = plan.baseModel; }
    else { u.baseModel = 'custom'; u.customBaseModel = plan.baseModel; }
  }
  if (plan.datasetId == null && plan.etlGoal) {
    u.dataSourceType = 'new';
    u.etlDraft = { ...(current.etlDraft || {}), goal: plan.etlGoal };
  }
  if (plan.datasetId != null) {
    u.dataSourceType = 'dataset';
    u.selectedDatasetId = String(plan.datasetId);
    try {
      const ds = (await listDatasets()).find((d) => String(d.id) === String(plan.datasetId));
      if (ds) {
        const sc = ds.trinoSchema ?? ds.attributes?.trinoSchema;
        u.selectedDatasetColumns = (typeof sc === 'string' ? JSON.parse(sc) : sc || []).map((c: any) => c.name).filter(Boolean);
        u.selectedDatasetPath = ds.storagePath ?? ds.attributes?.storagePath;
      }
    } catch { /* columns are only a hint */ }
  }
  if (plan.prepare?.promptTemplate) {
    u.etlPipeline = {
      ...current.etlPipeline,
      prepare: {
        enabled: true,
        promptTemplate: plan.prepare.promptTemplate,
        responseTemplate: plan.prepare.responseTemplate || '',
        systemPrompt: plan.prepare.systemPrompt || '',
        teacherModel: plan.prepare.responseTemplate ? '' : (plan.prepare.teacherModel || ''),
        teacherInstruction: plan.prepare.teacherInstruction || '',
        maxRows: plan.prepare.maxRows ?? undefined,
        ...(plan.prepare.audioColumn ? { audioColumn: plan.prepare.audioColumn } : {}),
        ...(plan.prepare.clipSeconds ? { clipSeconds: plan.prepare.clipSeconds } : {}),
        ...(Array.isArray(plan.prepare.listenPrompts) ? { listenPrompts: plan.prepare.listenPrompts.join('\n') } : {}),
      },
    };
  }
  if (plan.training) {
    const t = plan.training;
    u.trainingConfig = {
      ...current.trainingConfig,
      ...(t.method ? { method: t.method } : {}),
      ...(t.loraR ? { loraR: t.loraR } : {}),
      ...(t.loraAlpha ? { loraAlpha: t.loraAlpha } : {}),
      ...(t.epochs ? { epochs: t.epochs } : {}),
      ...(t.learningRate ? { learningRate: t.learningRate } : {}),
      ...(t.batchSize ? { batchSize: t.batchSize } : {}),
      ...(t.validationSplit ? { validationSplit: t.validationSplit } : {}),
      maxExamples: t.maxExamples ?? undefined,
    };
  }
  if (plan.runpod) {
    u.aiProvider = {
      ...current.aiProvider,
      provider: 'runpod',
      runpod: {
        ...(current.aiProvider.runpod || {}),
        gpuType: plan.runpod.gpuType || current.aiProvider.runpod?.gpuType || 'NVIDIA RTX 2000 Ada Generation',
        hours: plan.runpod.hours || 1,
        evaluate: plan.runpod.evaluate !== false,
      },
    };
  }
  return u;
}

/** The plan currently open in the wizard, given to the agent so it changes only what is asked. */
function currentPlan(d: FineTuningWizardData): string {
  if (!d.selectedDatasetId && !d.baseModel) return '{}';
  return JSON.stringify({
    modelName: d.modelName, baseModel: d.baseModel === 'custom' ? d.customBaseModel : d.baseModel,
    datasetId: d.selectedDatasetId, prepare: d.etlPipeline.prepare, training: d.trainingConfig, runpod: d.aiProvider.runpod,
  });
}

export function PlanAssistant({ data, onApply }: {
  data: FineTuningWizardData;
  onApply: (updates: Partial<FineTuningWizardData>) => void;
}) {
  const [text, setText] = useState('');
  const [run, setRun] = useState<{ eid: string; startedAt: number } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [msg, setMsg] = useState<{ error?: boolean; text: string } | null>(null);
  const [outcome, setOutcome] = useState<{ summary?: string; warnings?: string[]; etl?: boolean } | null>(null);

  const start = async () => {
    setMsg(null);
    setOutcome(null);
    try {
      const prof = await resolvePlannerProfile();
      const started = await startAgentRun(prof.id, { goal: text.trim(), current_plan: currentPlan(data) });
      const next = { eid: started.executionId, startedAt: Date.now() };
      try { localStorage.setItem(RUN_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      setRun(next);
    } catch (e: any) {
      setMsg({ error: true, text: e?.message || 'The assistant could not start' });
    }
  };

  // a run that was going when the page was left is picked up again
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
      if (saved && Date.now() - saved.startedAt < 20 * 60e3) setRun(saved);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!run) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const clock = setInterval(() => setSeconds(Math.round((Date.now() - run.startedAt) / 1000)), 1000);
    const tick = async () => {
      let r: any;
      try { r = await getAgentRun(run.eid); } catch { timer = setTimeout(tick, 5000); return; }
      if (stop) return;
      const status = String(r.persistedStatus || r.status || '').toUpperCase();
      if (!['COMPLETED', 'SUCCEEDED', 'FAILED', 'ERROR', 'STOPPED'].includes(status)) { timer = setTimeout(tick, 5000); return; }
      try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ }
      setRun(null);
      if (status !== 'COMPLETED' && status !== 'SUCCEEDED') { setMsg({ error: true, text: r.errorMessage || 'The assistant failed' }); return; }
      const ans = extractPlan(r.result);
      if (!ans.plan) { setMsg({ error: !ans.needs, text: ans.needs || 'The assistant gave no plan: describe the goal again' }); return; }
      try { onApply(await planToWizard(ans.plan, data)); } catch (e: any) { setMsg({ error: true, text: e?.message || String(e) }); return; }
      setOutcome({
        summary: ans.summary,
        warnings: ans.warnings,
        etl: ans.plan.datasetId == null && !!ans.plan.etlGoal,
      });
    };
    tick();
    return () => { stop = true; clearTimeout(timer); clearInterval(clock); };
  }, [run]);

  return (
    <div className="rounded-lg border border-purple-300 bg-purple-50/40 p-4 mb-6">
      <label className="block text-sm font-semibold text-gray-800 mb-1" htmlFor="ft-planner">
        Describe what the model should learn: the assistant picks the data and fills the steps
      </label>
      <div className="flex flex-col gap-2 md:flex-row">
        <textarea
          id="ft-planner" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLES[0]}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <button
          type="button" onClick={start} disabled={!!run || !text.trim()}
          className="shrink-0 h-10 px-4 rounded-md bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 disabled:opacity-50"
        >
          {run ? `Planning… ${seconds}s` : 'Plan it'}
        </button>
      </div>
      {!text && !run && !outcome && (
        <div className="mt-2 flex flex-wrap gap-1">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => setText(e)}
              className="rounded-full border border-gray-300 px-2.5 py-1 text-xs text-gray-600 hover:bg-white">{e}</button>
          ))}
        </div>
      )}
      {msg && <p className={`mt-2 text-sm ${msg.error ? 'text-red-700' : 'text-gray-700'}`}>{msg.text}</p>}
      {outcome && (
        <div className="mt-3 text-sm text-gray-800 space-y-1">
          {outcome.summary && <p><strong>Plan applied to the steps.</strong> {outcome.summary}</p>}
          {outcome.warnings?.filter(Boolean).map((w) => <p key={w} className="text-amber-800">⚠ {w}</p>)}
          {outcome.etl ? (
            <p className="text-purple-800">
              No dataset of yours fits yet: the Data step → <strong>New data</strong> has the brief for the data engineer agent.
              Design and run the pipeline there, then press “Plan it” again to complete the training examples.
            </p>
          ) : (
            <p className="text-gray-600">Review each step, change what you want, then start. Nothing runs until you start it.</p>
          )}
        </div>
      )}
    </div>
  );
}
