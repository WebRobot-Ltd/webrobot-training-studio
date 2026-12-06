'use client';

import { FineTuningWizardData } from '../ModelFineTuningWizard';

interface Step5TrainingConfigProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step5TrainingConfig({ data, onUpdate }: Step5TrainingConfigProps) {
  const tc = data.trainingConfig;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 5: Training Configuration</h2>
        <p className="mt-1 text-sm text-gray-600">
          Configure hyperparameters and training settings for your model
        </p>
      </div>

      <div className="space-y-3">
        <label className="block text-sm font-medium text-gray-700">Method</label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {([
            ['lora', 'LoRA', 'Small adapter (~1% of weights) on top of the base model. Default.'],
            ['qlora', 'QLoRA', 'LoRA on a 4-bit base model: about half the GPU memory, a bit slower.'],
            ['full', 'Full', 'All weights. Large GPU and disk, a whole new model.'],
          ] as const).map(([m, label, help]) => (
            <button
              key={m}
              type="button"
              onClick={() => onUpdate({ trainingConfig: { ...tc, method: m } })}
              className={`p-3 text-left rounded-lg border-2 transition-colors ${
                (tc.method || 'lora') === m ? 'border-purple-500 bg-purple-50' : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="text-sm font-medium">{label}</div>
              <div className="mt-1 text-xs text-gray-500">{help}</div>
            </button>
          ))}
        </div>
        {(tc.method || 'lora') !== 'full' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">LoRA rank (r)</label>
              <input
                type="number" min={4} max={256} value={tc.loraR ?? 16}
                onChange={(e) => onUpdate({ trainingConfig: { ...tc, loraR: parseInt(e.target.value) || 16 } })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">LoRA alpha</label>
              <input
                type="number" min={4} max={512} value={tc.loraAlpha ?? 32}
                onChange={(e) => onUpdate({ trainingConfig: { ...tc, loraAlpha: parseInt(e.target.value) || 32 } })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Max examples (empty = all)</label>
              <input
                type="number" min={10} value={tc.maxExamples ?? ''}
                onChange={(e) => onUpdate({ trainingConfig: { ...tc, maxExamples: e.target.value ? parseInt(e.target.value) : undefined } })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
            </div>
          </div>
        )}
        <p className="text-xs text-gray-500">
          Method and LoRA settings apply to the RunPod engine (open-weight models). For LoRA/QLoRA a learning rate
          around 2e-4 works well.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Epochs
          </label>
          <input
            type="number"
            min="1"
            max="100"
            value={data.trainingConfig.epochs}
            onChange={(e) => onUpdate({
              trainingConfig: {
                ...data.trainingConfig,
                epochs: parseInt(e.target.value) || 3,
              },
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <p className="mt-1 text-xs text-gray-500">Number of training epochs (1-100)</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Learning Rate
          </label>
          <input
            type="number"
            step="0.0001"
            min="0.00001"
            max="0.1"
            value={data.trainingConfig.learningRate}
            onChange={(e) => onUpdate({
              trainingConfig: {
                ...data.trainingConfig,
                learningRate: parseFloat(e.target.value) || 0.0001,
              },
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <p className="mt-1 text-xs text-gray-500">Learning rate (e.g., 0.0001)</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Batch Size
          </label>
          <input
            type="number"
            min="1"
            max="128"
            value={data.trainingConfig.batchSize}
            onChange={(e) => onUpdate({
              trainingConfig: {
                ...data.trainingConfig,
                batchSize: parseInt(e.target.value) || 4,
              },
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <p className="mt-1 text-xs text-gray-500">Batch size (1-128)</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Validation Split
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="0.5"
            value={data.trainingConfig.validationSplit}
            onChange={(e) => onUpdate({
              trainingConfig: {
                ...data.trainingConfig,
                validationSplit: parseFloat(e.target.value) || 0.2,
              },
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <p className="mt-1 text-xs text-gray-500">Validation split ratio (0-0.5)</p>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Additional Hyperparameters (JSON)
        </label>
        <textarea
          value={JSON.stringify(data.trainingConfig.hyperparameters, null, 2)}
          onChange={(e) => {
            try {
              const parsed = JSON.parse(e.target.value);
              onUpdate({
                trainingConfig: {
                  ...data.trainingConfig,
                  hyperparameters: parsed,
                },
              });
            } catch (err) {
              // Invalid JSON, ignore
            }
          }}
          placeholder='{"warmup_steps": 100, "weight_decay": 0.01, ...}'
          rows={6}
          className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <p className="mt-1 text-xs text-gray-500">
          Optional: Add custom hyperparameters as JSON (e.g., warmup_steps, weight_decay, etc.)
        </p>
      </div>

      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-sm text-yellow-800">
          <strong>⚠️ Note:</strong> These settings will be used when training your model with TogetherAI.
          Adjust based on your dataset size and computational resources.
        </p>
      </div>
    </div>
  );
}


