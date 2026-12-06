'use client';

import { FineTuningWizardData } from '../ModelFineTuningWizard';

interface Step1ModelSelectionProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step1ModelSelection({ data, onUpdate }: Step1ModelSelectionProps) {
  // Hugging Face ids (open-weight models): usable as-is by the RunPod / EuroHPC engines
  // (LoRA/QLoRA with peft), and by managed providers that accept HF ids.
  const baseModels = [
    { id: 'Qwen/Qwen3-0.6B', name: 'Qwen3 0.6B (fast tests, any GPU)', type: 'llm' },
    { id: 'Qwen/Qwen3-4B-Instruct-2507', name: 'Qwen3 4B Instruct', type: 'llm' },
    { id: 'Qwen/Qwen3-8B', name: 'Qwen3 8B', type: 'llm' },
    { id: 'mistralai/Mistral-7B-Instruct-v0.3', name: 'Mistral 7B Instruct v0.3', type: 'llm' },
    { id: 'meta-llama/Llama-3.1-8B-Instruct', name: 'Llama 3.1 8B Instruct (gated: HF token)', type: 'llm' },
    { id: 'microsoft/Phi-3.5-mini-instruct', name: 'Phi-3.5 mini', type: 'llm' },
    { id: 'BAAI/bge-base-en-v1.5', name: 'BGE Base (embedding)', type: 'embedding' },
    { id: 'custom', name: 'Custom model (Hugging Face id)', type: 'custom' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 1: Model Selection</h2>
        <p className="mt-1 text-sm text-gray-600">
          Choose the base model you want to fine-tune and provide basic information
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Model Type
          </label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(['llm', 'embedding', 'classification', 'custom'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => onUpdate({ modelType: type })}
                className={`p-3 rounded-lg border-2 transition-colors ${
                  data.modelType === type
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-sm font-medium capitalize">{type}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Base Model
          </label>
          <select
            value={data.baseModel}
            onChange={(e) => onUpdate({ baseModel: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="">Select a base model...</option>
            {baseModels
              .filter((m) => data.modelType === 'custom' || m.type === data.modelType || m.type === 'llm')
              .map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
          </select>
        </div>

        {data.baseModel === 'custom' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Custom Model Path/URL
            </label>
            <input
              type="text"
              placeholder="e.g. Qwen/Qwen2.5-7B-Instruct"
              value={data.customBaseModel || ''}
              onChange={(e) => onUpdate({ customBaseModel: e.target.value.trim() })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Model Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={data.modelName}
            onChange={(e) => onUpdate({ modelName: e.target.value })}
            placeholder="e.g., my-fine-tuned-llama"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Model Description
          </label>
          <textarea
            value={data.modelDescription}
            onChange={(e) => onUpdate({ modelDescription: e.target.value })}
            placeholder="Describe what this fine-tuned model will do..."
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>
    </div>
  );
}























