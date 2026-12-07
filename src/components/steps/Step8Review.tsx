'use client';

import { useEffect, useMemo, useState } from 'react';
import { FineTuningWizardData } from '../ModelFineTuningWizard';
import { validateFineTuningManifest, FineTuningManifestResult } from '../../client';
import { toFineTuningManifest, usesFineTuningManifest } from '../../manifest';

interface Step8ReviewProps {
  data: FineTuningWizardData;
  onSubmit: () => void;
  ceilingAccepted?: boolean;
  onCeilingAccepted?: (v: boolean) => void;
}

/**
 * RunPod engine: the plan as a `kind: FineTuning` manifest, dry-run against the Manifest API — cost ceiling,
 * who pays (SaaS credits or the organization's RunPod key), warnings — and the user's acceptance of the ceiling.
 */
function ManifestPreview({ data, accepted, onAccepted }: { data: FineTuningWizardData; accepted: boolean; onAccepted: (v: boolean) => void }) {
  const built = useMemo(() => {
    try {
      return { yaml: toFineTuningManifest(data), error: null as string | null };
    } catch (e: any) {
      return { yaml: '', error: e?.message || String(e) };
    }
  }, [data]);
  const [check, setCheck] = useState<{ loading: boolean; result?: FineTuningManifestResult; error?: string }>({ loading: false });

  useEffect(() => {
    if (!built.yaml) return;
    let live = true;
    setCheck({ loading: true });
    validateFineTuningManifest(built.yaml)
      .then((result) => live && setCheck({ loading: false, result }))
      .catch((e) => live && setCheck({ loading: false, error: e?.message || String(e) }));
    return () => { live = false; };
  }, [built.yaml]);

  const ft = check.result?.applied?.find((a) => a.kind === 'FineTuning');
  const errors = [...(built.error ? [built.error] : []), ...(check.error ? [check.error] : []), ...(check.result?.errors || [])];
  const ok = !!ft && errors.length === 0;

  return (
    <div className="bg-gray-50 rounded-lg p-4 space-y-3">
      <h3 className="font-semibold text-gray-900">FineTuning manifest</h3>
      <p className="text-sm text-gray-600">
        WebRobot runs this plan: training examples from the data, training on a RunPod GPU, evaluation of the base model
        against the adapter. The same document can be applied with the CLI or by Claude Code (manifestApply).
      </p>
      {built.yaml && (
        <pre className="text-xs bg-white border border-gray-200 rounded p-3 overflow-x-auto whitespace-pre">{built.yaml}</pre>
      )}
      {check.loading && <div className="text-sm text-gray-500">Checking the plan…</div>}
      {errors.length > 0 && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800 space-y-1">
          {errors.map((e, i) => <div key={i}>{e}</div>)}
        </div>
      )}
      {ft?.warnings?.length ? (
        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-800 space-y-1">
          {ft.warnings.map((w, i) => <div key={i}>{w}</div>)}
        </div>
      ) : null}
      {ok && (
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Who pays:</span>
            <span className="font-medium">
              {ft!.payer === 'platform' ? 'WebRobot credits (GPU time metered)' : 'your RunPod account (your credential)'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Maximum cost:</span>
            <span className="font-medium">
              {ft!.payer === 'platform' && ft!.ceilingCredits != null
                ? `${ft!.ceilingCredits} credits`
                : ft!.ceilingUsd != null ? `$${ft!.ceilingUsd.toFixed(2)} on RunPod` : 'unknown'}
            </span>
          </div>
          <label className="flex items-start gap-2 pt-2">
            <input type="checkbox" checked={accepted} onChange={(e) => onAccepted(e.target.checked)} className="mt-1" />
            <span>
              I accept this maximum cost. Pods are billed for the time they actually run and are stopped at the hour
              cap of each step.
            </span>
          </label>
        </div>
      )}
    </div>
  );
}

export function Step8Review({ data, onSubmit, ceilingAccepted = false, onCeilingAccepted = () => {} }: Step8ReviewProps) {
  const manifest = usesFineTuningManifest(data);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 8: Review & Generate</h2>
        <p className="mt-1 text-sm text-gray-600">
          Review your configuration and generate the complete fine-tuning pipeline
        </p>
      </div>

      <div className="space-y-4">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Model Configuration</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Model Name:</span>
              <span className="font-medium">{data.modelName || 'Not set'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Model Type:</span>
              <span className="font-medium capitalize">{data.modelType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Base Model:</span>
              <span className="font-medium">{data.baseModel || 'Not set'}</span>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Data Source</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Source Type:</span>
              <span className="font-medium capitalize">{data.dataSourceType}</span>
            </div>
            {data.selectedDatasetId && (
              <div className="flex justify-between">
                <span className="text-gray-600">Dataset ID:</span>
                <span className="font-medium">{data.selectedDatasetId}</span>
              </div>
            )}
            {data.pipelineTemplate.selectedAgentId && (
              <div className="flex justify-between">
                <span className="text-gray-600">Agent ID:</span>
                <span className="font-medium">{data.pipelineTemplate.selectedAgentId}</span>
              </div>
            )}
            {data.pipelineTemplate.selectedProjectId && (
              <div className="flex justify-between">
                <span className="text-gray-600">Project ID:</span>
                <span className="font-medium">{data.pipelineTemplate.selectedProjectId}</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">ETL Pipeline</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Enabled:</span>
              <span className="font-medium">{data.etlPipeline.enabled ? 'Yes' : 'No'}</span>
            </div>
            {data.etlPipeline.enabled && (
              <>
                <div className="flex justify-between">
                  <span className="text-gray-600">Output Format:</span>
                  <span className="font-medium uppercase">{data.etlPipeline.outputFormat}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Transformations:</span>
                  <span className="font-medium">{data.etlPipeline.transformations.length}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Training Configuration</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Epochs:</span>
              <span className="font-medium">{data.trainingConfig.epochs}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Learning Rate:</span>
              <span className="font-medium">{data.trainingConfig.learningRate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Batch Size:</span>
              <span className="font-medium">{data.trainingConfig.batchSize}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Validation Split:</span>
              <span className="font-medium">{data.trainingConfig.validationSplit}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Method:</span>
              <span className="font-medium uppercase">{data.trainingConfig.method || 'lora'}</span>
            </div>
            {(data.trainingConfig.method || 'lora') !== 'full' && (
              <div className="flex justify-between">
                <span className="text-gray-600">LoRA r / alpha:</span>
                <span className="font-medium">{data.trainingConfig.loraR ?? 16} / {data.trainingConfig.loraAlpha ?? 32}</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">AI Provider</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Provider:</span>
              <span className="font-medium capitalize">{data.aiProvider.provider}</span>
            </div>
            {data.aiProvider.provider === 'runpod' && data.aiProvider.runpod && (
              <>
                <div className="flex justify-between">
                  <span className="text-gray-600">GPU:</span>
                  <span className="font-medium">{data.aiProvider.runpod.gpuType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Max hours / evaluation:</span>
                  <span className="font-medium">{data.aiProvider.runpod.hours} h / {data.aiProvider.runpod.evaluate ? 'yes' : 'no'}</span>
                </div>
              </>
            )}
            {data.etlPipeline.prepare?.enabled && (
              <div className="flex justify-between">
                <span className="text-gray-600">Training examples:</span>
                <span className="font-medium">
                  {data.etlPipeline.prepare.responseTemplate ? 'from templates' : `written by ${data.etlPipeline.prepare.teacherModel || '?'}`}
                </span>
              </div>
            )}
          </div>
        </div>

        {data.huggingFace.enabled && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-semibold text-gray-900 mb-3">Hugging Face</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Repository:</span>
                <span className="font-medium">{data.huggingFace.repositoryName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Type:</span>
                <span className="font-medium capitalize">{data.huggingFace.repositoryType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Private:</span>
                <span className="font-medium">{data.huggingFace.private ? 'Yes' : 'No'}</span>
              </div>
            </div>
          </div>
        )}

        {manifest && <ManifestPreview data={data} accepted={ceilingAccepted} onAccepted={onCeilingAccepted} />}
        {manifest && data.huggingFace.enabled && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-800">
            Publishing to Hugging Face is not available yet for RunPod runs: the adapter is saved in your WebRobot
            storage (its path is shown on the fine-tuning page).
          </div>
        )}

        {!manifest && <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <h4 className="font-semibold text-green-800 mb-2">What will be generated:</h4>
          <ul className="text-sm text-green-700 space-y-1 list-disc list-inside">
            <li>Complete ETL pipeline YAML for training set preparation</li>
            <li>Training configuration file with all hyperparameters</li>
            <li>TogetherAI integration code for model training</li>
            {data.huggingFace.enabled && (
              <li>Hugging Face publishing script and configuration</li>
            )}
            <li>Project and agent setup for automated fine-tuning workflow</li>
          </ul>
        </div>}
      </div>
    </div>
  );
}


