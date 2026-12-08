/**
 * The wizard's plan as a WebRobot manifest document (`kind: FineTuning`).
 *
 * For the RunPod engine the wizard does not chain API calls itself: it writes this manifest and applies it.
 * Jersey keeps the FineTuning and advances it (ETL → training examples → LoRA/QLoRA training → evaluation);
 * Spark never reads it. The same document can be written by hand, by Claude Code (manifestApply) or by the
 * planner agent, so the three paths produce the same thing.
 */
import type { FineTuningWizardData } from './components/ModelFineTuningWizard';

/**
 * GPUs tried in order when the chosen one is out of stock (Jersey waits, then tries the next): the chosen one
 * first, then cheap ones with AT LEAST its memory, so the training that fits on the chosen one still fits.
 */
// Secure-cloud $/h. RunPod stock changes by the minute (the CUDA 13 image narrows it further): the manifest lists
// the chosen GPU first, then every GPU with at least its memory, cheapest first. The ceiling counts the dearest.
const GPU_FALLBACK: Array<{ id: string; vram: number; usd: number }> = [
  { id: 'NVIDIA RTX 2000 Ada Generation', vram: 16, usd: 0.24 },
  { id: 'NVIDIA RTX A4000', vram: 16, usd: 0.25 },
  { id: 'NVIDIA RTX A5000', vram: 24, usd: 0.27 },
  { id: 'NVIDIA RTX 4000 Ada Generation', vram: 20, usd: 0.28 },
  { id: 'NVIDIA GeForce RTX 3090', vram: 24, usd: 0.5 },
  { id: 'NVIDIA GeForce RTX 4090', vram: 24, usd: 0.89 },
];

export class ManifestError extends Error {}

/** True when the plan can be expressed as a FineTuning manifest (RunPod engine on a WebRobot dataset or ETL job). */
export function usesFineTuningManifest(d: FineTuningWizardData): boolean {
  return d.aiProvider.provider === 'runpod' && d.dataSourceType !== 'external';
}

// JSON strings are valid YAML double-quoted scalars: no escaping rules of our own.
const q = (s: string) => JSON.stringify(s);

/** Manifest names: lowercase letters, digits and dashes. */
export function manifestName(s: string): string {
  const n = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return n || 'fine-tuning';
}

export function toFineTuningManifest(d: FineTuningWizardData): string {
  const base = d.baseModel === 'custom' ? (d.customBaseModel || '').trim() : d.baseModel;
  if (!base) throw new ManifestError('Choose a base model (Step 1).');
  if (!d.modelName.trim()) throw new ManifestError('Give the model a name (Step 1).');

  const L: string[] = [
    'apiVersion: webrobot.eu/v1',
    'kind: FineTuning',
    'metadata:',
    `  name: ${q(manifestName(d.modelName))}`,
  ];
  if (d.modelDescription.trim()) L.push(`  description: ${q(d.modelDescription.trim())}`);
  L.push('spec:');

  // data: the ETL job (its latest output, run again only when it has none) or an existing dataset
  L.push('  data:');
  const run = d.etlDraft?.run;
  if (d.dataSourceType === 'new') {
    if (!run?.jobId) throw new ManifestError('Run the ETL pipeline first (Step 2): the model is trained on its output.');
    L.push(`    job: ${Number(run.jobId) || q(run.jobId)}`, '    run: auto');
  } else {
    if (!d.selectedDatasetId) throw new ManifestError('Choose the dataset (Step 2).');
    L.push(`    dataset: ${Number(d.selectedDatasetId) || q(d.selectedDatasetId)}`);
  }

  const p = d.etlPipeline.prepare;
  const tc = d.trainingConfig;
  if (d.modelType === 'music') {
    // music: one audio clip per row (the file stored by downloadMedia) with a caption; LoRA on ACE-Step
    if (!p?.enabled || !p.promptTemplate?.trim()) {
      throw new ManifestError('Describe each clip (Step 4): a caption template with {column} placeholders.');
    }
    L.push('  examples:', `    audio: ${q(p.audioColumn || 'media_path')}`, `    caption: ${q(p.promptTemplate)}`);
    L.push(`    clipSeconds: ${p.clipSeconds ?? 60}`);
    if (p.maxRows) L.push(`    maxRows: ${p.maxRows}`);
    const prompts = (p.listenPrompts || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12);
    if (prompts.length) L.push('    prompts:', ...prompts.map((x) => `      - ${q(x)}`));
    L.push('  model:', `    base: ${q(base)}`, '    type: music', '    method: lora');
    L.push(`    r: ${tc.loraR && tc.loraR >= 16 ? tc.loraR : 64}`);
    // the text defaults (a few epochs over thousands of examples) do not fit a few dozen clips
    L.push(`    epochs: ${tc.epochs >= 10 ? tc.epochs : 100}`);
  } else {
    // examples: one per row, from {column} templates or written by a teacher model
    if (!p?.enabled || !p.promptTemplate?.trim()) {
      throw new ManifestError('Describe the training examples (Step 4): a prompt template with {column} placeholders.');
    }
    L.push('  examples:', `    prompt: ${q(p.promptTemplate)}`);
    if (p.responseTemplate?.trim()) {
      L.push(`    response: ${q(p.responseTemplate)}`);
    } else if (p.teacherModel?.trim()) {
      L.push('    teacher:', `      model: ${q(p.teacherModel.trim())}`);
      if (p.teacherInstruction?.trim()) L.push(`      instruction: ${q(p.teacherInstruction.trim())}`);
    } else {
      throw new ManifestError('Step 4: give a response template or a teacher model that writes the answers.');
    }
    if (p.systemPrompt?.trim()) L.push(`    system: ${q(p.systemPrompt.trim())}`);
    if (p.maxRows) L.push(`    maxRows: ${p.maxRows}`);
    if (tc.validationSplit > 0 && tc.validationSplit < 1) L.push(`    validation: ${tc.validationSplit}`);

    const method = tc.method || 'lora';
    L.push('  model:', `    base: ${q(base)}`);
    // text models are the default; image and embedding models are named so the platform says they are not ready
    if (d.modelType === 'image' || d.modelType === 'embedding') L.push(`    type: ${d.modelType}`);
    L.push(`    method: ${method}`);
    if (method !== 'full') L.push(`    r: ${tc.loraR ?? 16}`, `    alpha: ${tc.loraAlpha ?? 32}`);
    L.push(`    epochs: ${tc.epochs}`, `    learningRate: ${tc.learningRate}`, `    batchSize: ${tc.batchSize}`);
    if (tc.maxExamples) L.push(`    maxExamples: ${tc.maxExamples}`);
  }

  const rp = d.aiProvider.runpod || { gpuType: 'NVIDIA RTX A5000', hours: 1, evaluate: true };
  const chosen = GPU_FALLBACK.find((g) => g.id === rp.gpuType);
  // a GPU outside the cheap list (A40, A100, H100…) was chosen for its memory: no substitutes
  const gpus = chosen
    ? [chosen.id, ...GPU_FALLBACK.filter((g) => g.id !== chosen.id && g.vram >= chosen.vram).sort((a, b) => a.usd - b.usd).map((g) => g.id)]
    : [rp.gpuType];
  L.push('  compute:', '    engine: runpod');
  // no credential: on a SaaS (credit) plan the platform pays and charges credits; BYOC orgs must name theirs
  if (rp.credentialId) L.push(`    credential: ${rp.credentialId}`);
  L.push(`    gpu: [${gpus.map(q).join(', ')}]`, `    hours: ${rp.hours}`);
  L.push(`  evaluate: ${rp.evaluate ? 'true' : 'false'}`);
  return L.join('\n') + '\n';
}
