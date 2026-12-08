'use client';

import { FineTuningWizardData } from '../ModelFineTuningWizard';
import { BASE_MODELS, MODEL_KINDS, ModelKind } from '../../models';

interface Step1ModelSelectionProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step1ModelSelection({ data, onUpdate }: Step1ModelSelectionProps) {
  // First the kind of model (text, image, music, embedding), then the specific open-weight model of that kind
  // (Hugging Face ids, see ../../models.ts) or any other Hugging Face id.
  const kind: ModelKind = (MODEL_KINDS.some((k) => k.kind === data.modelType) ? data.modelType : 'llm') as ModelKind;
  const kindInfo = MODEL_KINDS.find((k) => k.kind === kind)!;
  const models = BASE_MODELS.filter((m) => m.kind === kind);
  const picked = BASE_MODELS.find((m) => m.id === data.baseModel);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 1: Model Selection</h2>
        <p className="mt-1 text-sm text-gray-600">
          Choose what kind of model you want, then the base model to fine-tune
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Model Type
          </label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {MODEL_KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                onClick={() => {
                  if (k.kind === kind) return;
                  // a model of another kind no longer fits: start from the first one of the new kind
                  const first = BASE_MODELS.find((m) => m.kind === k.kind);
                  onUpdate({ modelType: k.kind, baseModel: first ? first.id : '', customBaseModel: '' });
                }}
                className={`p-3 rounded-lg border-2 text-left transition-colors ${
                  kind === k.kind
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="text-sm font-medium">{k.label}</div>
                <div className="mt-0.5 text-xs text-gray-500">{k.desc}</div>
              </button>
            ))}
          </div>
          {!kindInfo.trainable && (
            <p className="mt-2 text-xs text-amber-700">
              Training of {kindInfo.label.toLowerCase()} models on the RunPod engine is coming soon: the model can be
              chosen and planned, the run is not available yet.
            </p>
          )}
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
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name} · {model.license}{model.gated ? ' · gated' : ''}{model.nonCommercial ? ' · non-commercial' : ''}
              </option>
            ))}
            <option value="custom">Other model (Hugging Face id)</option>
          </select>
          {picked?.notTrainable && kindInfo.trainable && (
            <p className="mt-1 text-xs text-amber-700">
              This model can be planned but not trained yet on the RunPod engine: pick{' '}
              {models.filter((m) => !m.notTrainable).map((m) => m.name.split(' (')[0]).join(', ')} to run it.
            </p>
          )}
          {data.modelType === 'music' && !picked?.notTrainable && (
            <p className="mt-1 text-xs text-gray-500">
              Music: the dataset needs a column with the audio files (the ETL stage downloadMedia stores them in the
              organization's storage) and a caption for each piece. Train only on music you may use: public domain,
              CC0 or CC-BY recordings, or your own.
            </p>
          )}
          {picked && (picked.gated || picked.nonCommercial) && (
            <p className="mt-1 text-xs text-gray-500">
              {picked.gated && 'Gated weights: accept the licence on Hugging Face and add an HF token. '}
              {picked.nonCommercial && 'Non-commercial licence: the fine-tuned model cannot be sold or used commercially.'}
            </p>
          )}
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























