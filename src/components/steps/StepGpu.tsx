'use client';

import { useEffect, useState } from 'react';
import { FineTuningWizardData } from '../ModelFineTuningWizard';
import { getGpuOptions, GpuOptions } from '../../client';

// Shown only when the current prices cannot be read (RunPod Secure Cloud, $/h of 2026-12-06).
export const RUNPOD_GPUS: Array<{ id: string; label: string; vram: number; usd: number }> = [
  { id: 'NVIDIA RTX 2000 Ada Generation', label: 'RTX 2000 Ada', vram: 16, usd: 0.24 },
  { id: 'NVIDIA RTX A4000', label: 'RTX A4000', vram: 16, usd: 0.25 },
  { id: 'NVIDIA RTX A5000', label: 'RTX A5000', vram: 24, usd: 0.27 },
  { id: 'NVIDIA RTX 4000 Ada Generation', label: 'RTX 4000 Ada', vram: 20, usd: 0.28 },
  { id: 'NVIDIA GeForce RTX 3090', label: 'RTX 3090', vram: 24, usd: 0.5 },
  { id: 'NVIDIA A40', label: 'A40', vram: 48, usd: 0.59 },
  { id: 'NVIDIA RTX A6000', label: 'RTX A6000', vram: 48, usd: 0.69 },
  { id: 'NVIDIA L40S', label: 'L40S', vram: 48, usd: 1.09 },
  { id: 'NVIDIA A100 80GB PCIe', label: 'A100 80GB', vram: 80, usd: 2.09 },
  { id: 'NVIDIA RTX PRO 6000 Blackwell Server Edition', label: 'RTX PRO 6000', vram: 96, usd: 2.69 },
  { id: 'NVIDIA H100 PCIe', label: 'H100 PCIe', vram: 80, usd: 2.89 },
];

interface StepGpuProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

/** Billions of parameters read from the model's name ("Qwen3-8B" → 8), or null. */
export function billionsOf(model: string): number | null {
  const m = /(\d+(?:\.\d+)?)\s*b(?![a-z])/i.exec(model || '');
  return m ? parseFloat(m[1]) : null;
}

/** GPU memory a training needs, roughly: weights, adapter or optimizer, activations. */
export function vramNeeded(model: string, method: string | undefined): number | null {
  const b = billionsOf(model);
  if (b == null) return null;
  return Math.ceil(b * (method === 'full' ? 9 : method === 'qlora' ? 1 : 2.5) + 4);
}

/** Step 5: who rents the GPU, which one, for how long — with what each hour costs. */
export function StepGpu({ data, onUpdate }: StepGpuProps) {
  const rp = data.aiProvider.runpod || { gpuType: 'NVIDIA RTX A5000', hours: 1, evaluate: true };
  const setRp = (u: Partial<typeof rp>) => onUpdate({ aiProvider: { ...data.aiProvider, runpod: { ...rp, ...u } } });
  const [options, setOptions] = useState<GpuOptions | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    getGpuOptions()
      .then((o) => live && setOptions(o))
      .catch(() => {})
      .finally(() => live && setLoaded(true));
    return () => { live = false; };
  }, []);

  const inCredits = options?.payer === 'platform';
  const current = (options?.gpus || []).filter((g) => g.training && g.dedicatedUsdHour);
  const list = current.length
    ? current.map((g) => ({ id: g.id, label: g.name, vram: g.vramGb, usd: g.dedicatedUsdHour as number, credits: g.dedicatedCreditsHour ?? null, stock: g.dedicatedStock ?? null }))
    : RUNPOD_GPUS.map((g) => ({ ...g, credits: null as number | null, stock: null as string | null }));
  const gpu = list.find((g) => g.id === rp.gpuType);
  const price = (usd: number, credits: number | null, hours = 1) =>
    inCredits && credits != null ? `${Math.ceil(credits * hours).toLocaleString('en-US')} credits` : `$${(usd * hours).toFixed(2)}`;
  const model = data.baseModel === 'custom' ? data.customBaseModel || '' : data.baseModel;
  const needed = vramNeeded(model, data.trainingConfig.method);
  const alternative = list.filter((g) => g.stock && g.stock !== 'NONE' && (needed == null || g.vram >= needed)).sort((a, b) => a.usd - b.usd)[0];
  const noKey = options?.payer === 'tenant' && options.credentialId == null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">GPU</h2>
        <p className="mt-1 text-sm text-gray-600">Where the model is trained and what each hour costs</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Provider</label>
        <select
          value={data.aiProvider.provider}
          onChange={() => onUpdate({ aiProvider: { ...data.aiProvider, provider: 'runpod' } })}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
        >
          <option value="runpod">RunPod</option>
          <option value="other" disabled>Other providers (in progress)</option>
        </select>
        {noKey && (
          <p className="mt-2 text-sm text-amber-700">
            On your plan the GPU is paid on your own RunPod account, so your RunPod key is needed first.{' '}
            <a href="/dashboard/cloud-credentials?tour=runpod" target="_blank" rel="noopener" className="font-medium underline">
              Connect RunPod step by step
            </a>
            , then come back to this tab.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="ft-gpu">GPU and cost per hour</label>
          <select
            id="ft-gpu"
            value={rp.gpuType}
            onChange={(e) => setRp({ gpuType: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            {!gpu && <option value={rp.gpuType}>{rp.gpuType} (price not available)</option>}
            {list.map((g) => (
              <option key={g.id} value={g.id}>
                {`${g.label} · ${g.vram} GB · ${price(g.usd, g.credits)}/hour${needed != null && g.vram < needed ? ' · may be too small' : ''}${g.stock === 'NONE' ? ' · none free now' : g.stock === 'LOW' ? ' · few free' : ''}`}
              </option>
            ))}
          </select>
          {gpu?.stock === 'NONE' && (
            <p className="mt-1 text-xs text-amber-700">
              {`None of these is free right now: the training would wait up to 30 minutes for one.${alternative ? ` Free now: ${alternative.label}, ${price(alternative.usd, alternative.credits)} per hour.` : ''}`}
            </p>
          )}
          {needed != null && (
            <p className="mt-1 text-xs text-gray-500">
              {`This model with ${(data.trainingConfig.method || 'lora') === 'full' ? 'full training' : (data.trainingConfig.method || 'lora') === 'qlora' ? 'QLoRA' : 'LoRA'} needs about ${needed} GB of GPU memory.`}
            </p>
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="ft-hours">Maximum hours for each stage</label>
          <input
            id="ft-hours"
            type="number" min={0.25} max={24} step={0.25} value={rp.hours}
            onChange={(e) => setRp({ hours: Math.min(24, Math.max(0.25, parseFloat(e.target.value) || 1)) })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          />
          <p className="mt-1 text-xs text-gray-500">The GPU is released as soon as the stage ends, at the latest at this limit.</p>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={rp.evaluate} onChange={(e) => setRp({ evaluate: e.target.checked })} />
        After training, compare the base model and yours on the held-out examples
      </label>

      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
        {gpu ? (
          <>
            <strong>{price(gpu.usd, gpu.credits)} per hour</strong>, at most {price(gpu.usd, gpu.credits, rp.hours)} for the
            training. The review shows the maximum of the whole plan, and nothing starts before you accept it.
          </>
        ) : 'Choose a GPU to see its cost per hour.'}
        {loaded && current.length === 0 && (
          <div className="mt-1">Current prices could not be read: these are indicative.</div>
        )}
      </div>
    </div>
  );
}
