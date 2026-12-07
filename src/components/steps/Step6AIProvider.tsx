'use client';

import { useState, useEffect } from 'react';
import { FineTuningWizardData } from '../ModelFineTuningWizard';
import { listTogetherAiCredentials, listCloudCredentials } from '../../client';

// RunPod GPU choices (Secure Cloud, $/h read from the RunPod catalog on 2026-12-06; the pod's real
// price is returned at launch). VRAM decides the model size: QLoRA needs roughly 1 GB per billion
// parameters plus activations, LoRA in bf16 about 2.5 GB per billion.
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

interface Step6AIProviderProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step6AIProvider({ data, onUpdate }: Step6AIProviderProps) {
  const [credentials, setCredentials] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [runpodCreds, setRunpodCreds] = useState<any[]>([]);
  const isRunpod = data.aiProvider.provider === 'runpod';
  const rp = data.aiProvider.runpod || { gpuType: RUNPOD_GPUS[0].id, hours: 1, evaluate: true };
  const setRp = (u: Partial<typeof rp>) => onUpdate({ aiProvider: { ...data.aiProvider, runpod: { ...rp, ...u } } });
  const gpu = RUNPOD_GPUS.find((g) => g.id === rp.gpuType);

  useEffect(() => {
    loadCredentials();
  }, []);

  useEffect(() => {
    if (!isRunpod) return;
    if (!data.aiProvider.runpod) setRp({});
    listCloudCredentials('runpod')
      .then((rows) => setRunpodCreds(rows))
      .catch(() => setRunpodCreds([]));
  }, [isRunpod]);

  const loadCredentials = async () => {
    try {
      setLoading(true);
      const result = await listTogetherAiCredentials();
      setCredentials(result);
    } catch (error) {
      console.error('Error loading credentials:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 6: AI Provider Integration</h2>
        <p className="mt-1 text-sm text-gray-600">
          Choose where the model is trained
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            AI Provider
          </label>
          <select
            value={data.aiProvider.provider}
            onChange={(e) => onUpdate({
              aiProvider: {
                ...data.aiProvider,
                provider: e.target.value as 'togetherai' | 'openai' | 'runpod' | 'anthropic',
              },
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="togetherai">TogetherAI (Recommended — managed fine-tune)</option>
            <option value="openai">OpenAI (managed fine-tune)</option>
            <option value="runpod">RunPod GPU pod: LoRA / QLoRA on open-weight models (WebRobot credits or your RunPod key)</option>
            <option value="anthropic" disabled>Anthropic (no public fine-tune API)</option>
          </select>
        </div>

        {isRunpod && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">RunPod credential</label>
              {runpodCreds.length === 0 ? (
                <p className="text-sm text-amber-700">
                  No RunPod credential found. Add your RunPod API key in Cloud Credentials (provider RunPod).
                </p>
              ) : (
                <select
                  value={rp.credentialId ?? ''}
                  onChange={(e) => setRp({ credentialId: e.target.value ? Number(e.target.value) : undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="">None: WebRobot credits pay (SaaS plan). BYOC plans must pick one</option>
                  {runpodCreds.map((c) => (
                    <option key={c.id} value={c.id}>{c.name || c.attributes?.name || `Credential ${c.id}`}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">GPU</label>
                <select
                  value={rp.gpuType}
                  onChange={(e) => setRp({ gpuType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  {RUNPOD_GPUS.map((g) => (
                    <option key={g.id} value={g.id}>{`${g.label} · ${g.vram} GB · ~$${g.usd.toFixed(2)}/h`}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Max hours (the pod stops itself)</label>
                <input
                  type="number" min={0.25} max={24} step={0.25} value={rp.hours}
                  onChange={(e) => setRp({ hours: parseFloat(e.target.value) || 1 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={rp.evaluate} onChange={(e) => setRp({ evaluate: e.target.checked })} />
              After training, compare the base model and the adapter on the held-out examples (exact match, F1)
            </label>
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              Maximum spend: about <strong>${gpu ? (gpu.usd * rp.hours).toFixed(2) : '?'}</strong> for training
              {rp.evaluate ? ', plus a few minutes for the evaluation' : ''}. Usually much less: the pod deletes itself as
              soon as the job ends. Billed by RunPod on your key; the adapter is saved in your organization storage.
            </div>
          </div>
        )}

        {!isRunpod && (
          <>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Credential (optional - will use default if not selected)
          </label>
          {loading ? (
            <div className="text-sm text-gray-500">Loading credentials...</div>
          ) : (
            <select
              value={data.aiProvider.apiKey || ''}
              onChange={(e) => onUpdate({
                aiProvider: {
                  ...data.aiProvider,
                  apiKey: e.target.value,
                },
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">Use default credential</option>
              {credentials.map((cred) => (
                <option key={cred.id} value={cred.apiKey || cred.attributes?.apiKey}>
                  {cred.name || cred.attributes?.name || `Credential ${cred.id}`}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Custom Endpoint (optional)
          </label>
          <input
            type="text"
            value={data.aiProvider.endpoint || ''}
            onChange={(e) => onUpdate({
              aiProvider: {
                ...data.aiProvider,
                endpoint: e.target.value,
              },
            })}
            placeholder="https://api.together.xyz (default for TogetherAI)"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Model Endpoint (optional)
          </label>
          <input
            type="text"
            value={data.aiProvider.modelEndpoint || ''}
            onChange={(e) => onUpdate({
              aiProvider: {
                ...data.aiProvider,
                modelEndpoint: e.target.value,
              },
            })}
            placeholder="Leave empty to use base model endpoint"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>🔌 Integration:</strong> The wizard will generate integration code that connects
            your ETL pipeline with TogetherAI for model training. The training will be executed
            using the configured credentials and settings.
          </p>
        </div>
          </>
        )}
      </div>
    </div>
  );
}
