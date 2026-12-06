'use client';

// "New data" of the fine-tuning wizard: the data engineer agent (system profile `webrobot-pipeline-designer`, the
// Pipeline Designer's agent) designs an ETL pipeline from a description, checking the live stage catalogue and the
// real pages. The person reads and edits the YAML, answers the agent's questions, then creates and runs it; when
// the run ends, its output dataset becomes the wizard's data source.

import { useEffect, useState } from 'react';
import { createAndRunEtl, getAgentRun, getEtlRun, resolveDataEngineerProfile, startAgentRun } from '../client';
import type { FineTuningWizardData } from './ModelFineTuningWizard';

const RUN_KEY = 'wr_finetune_etl_designer_run';

/** Text of the agent's answer (result → {node: {crew: text}} or a string). */
function resultText(result: any): string {
  let r = result;
  if (typeof r === 'string') { const s = r.trim(); if (s.startsWith('{')) { try { r = JSON.parse(s); } catch { return s; } } else return s; }
  if (r && typeof r === 'object') {
    for (const n of Object.values(r)) {
      if (typeof n === 'string' && n.trim()) return n.trim();
      if (n && typeof n === 'object') for (const v of Object.values(n as any)) if (typeof v === 'string' && v.trim()) return v.trim();
    }
  }
  return '';
}

/** Questions (NEEDS:, JSON array or Q: lines) or the pipeline YAML (fenced, a manifest's Pipeline spec, or bare). */
export function readDesignerAnswer(result: any): { yaml?: string; questions?: string[] } {
  const t = resultText(result);
  if (!t) return {};
  const needs = t.match(/^NEEDS:\s*([\s\S]*)$/);
  if (needs) return { questions: [needs[1].trim() || 'The agent needs more detail.'] };
  let y = t;
  const fence = y.match(/```(?:ya?ml)?\s*\n([\s\S]*?)```/);
  if (fence) y = fence[1].trim();
  else {
    const i = y.indexOf('[');
    if (i === 0) { try { const a = JSON.parse(y); if (Array.isArray(a)) return { questions: a.filter((x) => typeof x === 'string') }; } catch { /* not questions */ } }
    const ql = y.split('\n').map((l) => l.trim()).filter((l) => /^Q\s*[:.)-]/i.test(l)).map((l) => l.replace(/^Q\s*[:.)-]\s*/i, ''));
    if (ql.length) return { questions: ql };
  }
  if (/kind\s*:\s*Pipeline/.test(y)) {
    const doc = y.split(/^---\s*$/m).find((d) => /kind\s*:\s*Pipeline/.test(d)) || '';
    const m = doc.match(/^spec\s*:\s*\n([\s\S]*)$/m);
    if (m) {
      const rows = m[1].replace(/\s+$/, '').split('\n');
      const ind = Math.min(...rows.filter((r) => r.trim()).map((r) => r.match(/^\s*/)![0].length));
      return { yaml: rows.map((r) => r.slice(ind)).join('\n').trim() };
    }
  }
  const start = y.search(/^(fetch|pipeline|sources|python_extensions|metadata)\s*:/m);
  if (start > 0) y = y.slice(start);
  return /^(fetch|pipeline|sources)\s*:/m.test(y) ? { yaml: y.trim() } : { questions: [t.slice(0, 500)] };
}

export function EtlDesigner({ data, onUpdate }: { data: FineTuningWizardData; onUpdate: (u: Partial<FineTuningWizardData>) => void }) {
  const draft = data.etlDraft || { goal: '' };
  const setDraft = (u: Partial<NonNullable<FineTuningWizardData['etlDraft']>>) => onUpdate({ etlDraft: { ...draft, ...u } });
  const [agentRun, setAgentRun] = useState<{ eid: string; startedAt: number } | null>(null);
  const [answers, setAnswers] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [msg, setMsg] = useState<{ error?: boolean; text: string } | null>(null);
  const [etlStatus, setEtlStatus] = useState<string | null>(null);

  const design = async () => {
    setMsg(null);
    const goal = answers.trim() && draft.questions?.length
      ? `${draft.goal}\n\nAnswers to your questions:\n${draft.questions.map((q, i) => `- ${q}`).join('\n')}\n${answers.trim()}`
      : draft.goal;
    try {
      const prof = await resolveDataEngineerProfile();
      const r = await startAgentRun(prof.id, {
        goal: `${goal}\n\nThe data is for fine-tuning a language model: keep the text fields the model will read and the answer/label fields, one row per example.`,
        current_yaml: draft.pipelineYaml || '',
      });
      const next = { eid: r.executionId, startedAt: Date.now() };
      try { localStorage.setItem(RUN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      setAgentRun(next);
    } catch (e: any) {
      setMsg({ error: true, text: e?.message || 'The data engineer agent could not start' });
    }
  };

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); if (s && Date.now() - s.startedAt < 30 * 60e3) setAgentRun(s); } catch { /* ignore */ }
  }, []);

  // agent run → YAML or questions
  useEffect(() => {
    if (!agentRun) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const clock = setInterval(() => setSeconds(Math.round((Date.now() - agentRun.startedAt) / 1000)), 1000);
    const tick = async () => {
      let r: any;
      try { r = await getAgentRun(agentRun.eid); } catch { timer = setTimeout(tick, 5000); return; }
      if (stop) return;
      const st = String(r.persistedStatus || r.status || '').toUpperCase();
      if (!['COMPLETED', 'SUCCEEDED', 'FAILED', 'ERROR', 'STOPPED'].includes(st)) { timer = setTimeout(tick, 5000); return; }
      try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ }
      setAgentRun(null);
      if (st !== 'COMPLETED' && st !== 'SUCCEEDED') { setMsg({ error: true, text: r.errorMessage || 'The data engineer agent failed' }); return; }
      const ans = readDesignerAnswer(r.result);
      if (ans.yaml) { setDraft({ pipelineYaml: ans.yaml, questions: [] }); setAnswers(''); setMsg({ text: 'Pipeline designed and validated by the agent. Read it, edit it if needed, then create and run it.' }); }
      else if (ans.questions?.length) setDraft({ questions: ans.questions });
      else setMsg({ error: true, text: 'The agent gave no pipeline: describe the data again' });
    };
    tick();
    return () => { stop = true; clearTimeout(timer); clearInterval(clock); };
  }, [agentRun]);

  const runEtl = async () => {
    if (!draft.pipelineYaml) return;
    if (!confirm('Create this pipeline in the project "fine-tuning-data" and run it now? The run uses your organization credits like any ETL job.')) return;
    setMsg(null);
    try {
      const r = await createAndRunEtl(data.modelName || 'training-data', draft.pipelineYaml);
      setDraft({ run: { projectId: r.projectId, jobId: r.jobId, executionId: r.executionId, status: r.status } });
    } catch (e: any) {
      setMsg({ error: true, text: e?.message || 'The pipeline could not be started' });
    }
  };

  // ETL run → output dataset → data source of the wizard
  useEffect(() => {
    const run = draft.run;
    if (!run?.executionId || data.selectedDatasetId && run.status === 'DONE') return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      let r: any;
      try { r = await getEtlRun(run); } catch { timer = setTimeout(tick, 15000); return; }
      if (stop) return;
      setEtlStatus(r.status);
      if (r.dataset?.id) {
        onUpdate({
          selectedDatasetId: r.dataset.id,
          selectedDatasetPath: r.dataset.storagePath,
          selectedDatasetColumns: r.dataset.columns,
          etlDraft: { ...draft, run: { ...run, status: 'DONE' } },
        });
        setMsg({ text: `Data ready: dataset ${r.dataset.name || r.dataset.id} (${(r.dataset.columns || []).join(', ')}). Continue to the next steps.` });
        return;
      }
      if (['FAILED', 'ERROR', 'CANCELLED', 'STOPPED'].includes(r.status)) { setMsg({ error: true, text: `The ETL run failed${r.message ? `: ${r.message}` : ''}. Ask the agent to fix the pipeline.` }); return; }
      timer = setTimeout(tick, 15000);
    };
    tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [draft.run?.executionId]);

  const running = !!draft.run && draft.run.status !== 'DONE' && !['FAILED', 'ERROR', 'CANCELLED', 'STOPPED'].includes(etlStatus || '');

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">What data should be collected?</label>
        <textarea
          rows={3} value={draft.goal} onChange={(e) => setDraft({ goal: e.target.value })}
          placeholder="E.g. the last 500 public tenders from TED for IT services, with title, description, CPV code and sector"
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
        />
        <p className="text-xs text-gray-500 mt-1">
          The data engineer agent designs the ETL pipeline on the live stage catalogue and checks it on the real pages.
          Prefer sources whose terms allow collection.
        </p>
      </div>
      {draft.questions && draft.questions.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-sm space-y-2">
          <p className="font-medium text-amber-900">The agent asks:</p>
          <ul className="list-disc pl-5 text-amber-900">{draft.questions.map((q) => <li key={q}>{q}</li>)}</ul>
          <textarea rows={2} value={answers} onChange={(e) => setAnswers(e.target.value)} placeholder="Your answers"
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={design} disabled={!!agentRun || !draft.goal.trim() || running}
          className="h-9 px-4 rounded-md bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 disabled:opacity-50">
          {agentRun ? `Designing… ${seconds}s` : draft.pipelineYaml ? 'Ask the agent to revise' : 'Design the ETL pipeline'}
        </button>
        {draft.pipelineYaml && (
          <button type="button" onClick={runEtl} disabled={!!agentRun || running}
            className="h-9 px-4 rounded-md border border-purple-600 text-purple-700 text-sm font-medium hover:bg-purple-50 disabled:opacity-50">
            {running ? `Running… (${etlStatus || 'submitted'})` : draft.run?.status === 'DONE' ? 'Run again' : 'Create and run the pipeline'}
          </button>
        )}
      </div>
      {draft.pipelineYaml && (
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Pipeline (YAML, editable)</label>
          <textarea rows={14} value={draft.pipelineYaml} onChange={(e) => setDraft({ pipelineYaml: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-xs" spellCheck={false} />
        </div>
      )}
      {msg && <p className={`text-sm ${msg.error ? 'text-red-700' : 'text-gray-700'}`}>{msg.text}</p>}
    </div>
  );
}
