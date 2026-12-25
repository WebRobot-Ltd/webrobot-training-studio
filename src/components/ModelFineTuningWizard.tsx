'use client';

// Training Studio: fine-tunes an open-weight LANGUAGE model (full, LoRA or QLoRA) in six steps: model → data →
// training examples → training → GPU → review. The plan is a `kind: FineTuning` manifest (manifest.ts) that the
// WebRobot API runs. Other kinds of model and other GPU providers are shown as in progress.
// API calls go through the injected client (configureTrainingStudio); the host navigates with onJobCreated.

import { useState } from 'react';
import { WizardProgress } from './WizardProgress';
import { WizardNavigation } from './WizardNavigation';
import { Step1ModelSelection } from './steps/Step1ModelSelection';
import { Step2DataSource } from './steps/Step2DataSource';
import { StepExamples } from './steps/StepExamples';
import { Step5TrainingConfig } from './steps/Step5TrainingConfig';
import { StepGpu } from './steps/StepGpu';
import { Step8Review } from './steps/Step8Review';
import { applyFineTuningManifest, startFineTuning } from '../client';
import { stepProblem, toFineTuningManifest } from '../manifest';
import { PlanAssistant } from './PlanAssistant';

export interface FineTuningWizardData {
  // Step 1: Model Selection
  baseModel: string;
  /** Hugging Face id typed when baseModel === 'custom'. */
  customBaseModel?: string;
  modelType: 'llm' | 'image' | 'music' | 'embedding' | 'classification' | 'custom';
  modelName: string;
  modelDescription: string;

  // Step 2: Data Source (only raw data sources)
  dataSourceType: 'dataset' | 'external' | 'new';
  /** New data collected by an ETL pipeline designed by the data engineer agent (Step 2, 'new'). */
  etlDraft?: {
    goal: string;
    pipelineYaml?: string;
    questions?: string[];
    run?: { projectId: string; jobId: string; executionId: string; status?: string };
  };
  selectedDatasetId?: string;
  /** Columns of the selected dataset (from its schema), offered as {placeholders} in the examples step. */
  selectedDatasetColumns?: string[];
  /** MinIO path of the selected dataset (s3a://…), used by the RunPod / EuroHPC engines. */
  selectedDatasetPath?: string;
  externalDataSource?: {
    url?: string;
    format?: 'json' | 'csv' | 'parquet';
  };

  // Kept for saved plans: no step sets it
  pipelineTemplate: {
    useTemplate: boolean;
    templateType?: 'agent' | 'project' | 'none';
    selectedAgentId?: string;
    selectedProjectId?: string;
  };

  // Step 3: Training examples
  etlPipeline: {
    enabled: boolean;
    transformations: Array<{
      type: 'filter' | 'map' | 'aggregate' | 'join' | 'custom';
      config: any;
    }>;
    outputFormat: 'jsonl' | 'csv' | 'parquet';
    outputPath?: string;
    /** Dataset rows -> training examples (RunPod engine): templates with {column}, optional teacher model. */
    prepare?: {
      enabled: boolean;
      promptTemplate: string;
      responseTemplate?: string;
      systemPrompt?: string;
      teacherModel?: string;
      teacherInstruction?: string;
      maxRows?: number;
      /** Music models: the column with the audio file (downloadMedia's media_path), the clip length, listening prompts. */
      audioColumn?: string;
      clipSeconds?: number;
      listenPrompts?: string;
    };
  };

  // Step 4: Training Configuration
  trainingConfig: {
    epochs: number;
    learningRate: number;
    batchSize: number;
    validationSplit: number;
    /** full | lora | qlora (RunPod / EuroHPC engines). */
    method?: 'full' | 'lora' | 'qlora';
    loraR?: number;
    loraAlpha?: number;
    maxExamples?: number;
    hyperparameters: Record<string, any>;
  };

  // Step 5: GPU
  aiProvider: {
    /** Who rents the GPU. RunPod today; other providers are added here. */
    provider: 'runpod';
    apiKey?: string;
    endpoint?: string;
    modelEndpoint?: string;
    /** RunPod engine (WebRobot runs the pod on the tenant's RunPod key). */
    runpod?: {
      credentialId?: number;
      gpuType: string;
      hours: number;
      evaluate: boolean;
    };
  };

  // Kept for saved plans: publishing is not part of the wizard
  huggingFace: {
    enabled: boolean;
    repositoryName: string;
    repositoryType: 'model' | 'dataset';
    private: boolean;
    token?: string;
    description?: string;
    tags?: string[];
  };
}

export interface ModelFineTuningWizardProps {
  /**
   * Called with the created job once submit succeeds. The host decides what to do — e.g. route to
   * the job detail page. When omitted, the wizard navigates to the app's job detail route via
   * window.location, preserving the original dashboard behaviour.
   */
  onJobCreated?: (job: { id: string; [k: string]: unknown }) => void;
  /** Href for the Cancel button. Defaults to the dashboard's models page. */
  cancelHref?: string;
}

const TOTAL_STEPS = 6;

export default function ModelFineTuningWizard({ onJobCreated, cancelHref }: ModelFineTuningWizardProps = {}) {
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** What is missing in the current step to go on. */
  const [stepError, setStepError] = useState<string | null>(null);
  /** RunPod engine: the user accepted the cost ceiling shown in the last step (starting spends money). */
  const [ceilingAccepted, setCeilingAccepted] = useState(false);
  const [wizardData, setWizardData] = useState<FineTuningWizardData>({
    baseModel: '',
    modelType: 'llm',
    modelName: '',
    modelDescription: '',
    dataSourceType: 'dataset',
    pipelineTemplate: {
      useTemplate: false,
      templateType: 'none',
    },
    etlPipeline: {
      enabled: true,
      transformations: [],
      outputFormat: 'jsonl',
      prepare: { enabled: true, promptTemplate: '' },
    },
    trainingConfig: {
      epochs: 3,
      learningRate: 0.0002,
      batchSize: 4,
      validationSplit: 0.1,
      method: 'lora',
      hyperparameters: {},
    },
    aiProvider: {
      provider: 'runpod',
      runpod: { gpuType: 'NVIDIA RTX A5000', hours: 1, evaluate: true },
    },
    huggingFace: {
      enabled: false,
      repositoryName: '',
      repositoryType: 'model',
      private: false,
      tags: [],
    },
  });

  const updateWizardData = (updates: Partial<FineTuningWizardData>) => {
    setWizardData((prev) => ({ ...prev, ...updates }));
    setStepError(null);
    setCeilingAccepted(false);   // a changed plan has a different cost: accept it again
  };

  const handleNext = () => {
    const problem = stepProblem(currentStep, wizardData);
    setStepError(problem);
    if (!problem && currentStep < TOTAL_STEPS) setCurrentStep(currentStep + 1);
  };

  const handlePrev = () => {
    setStepError(null);
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleStepChange = (step: number) => {
    if (step > currentStep) { if (step === currentStep + 1) handleNext(); return; }
    setStepError(null);
    setCurrentStep(step);
  };

  // RunPod engine: the plan becomes a `kind: FineTuning` manifest, applied and then started; Jersey runs the
  // chain (ETL output → examples → training → evaluation) and keeps the fine_tuning_jobs row up to date.
  const submitManifest = async () => {
    if (!ceilingAccepted) throw new Error('Accept the cost ceiling in the last step first.');
    const res = await applyFineTuningManifest(toFineTuningManifest(wizardData));
    const ft = res.applied?.find((a) => a.kind === 'FineTuning');
    if (res.errors?.length || !ft?.id) throw new Error(res.errors?.join('; ') || 'The FineTuning was not saved');
    try {
      await startFineTuning(ft.id);
    } catch (e: any) {
      // saved but not started (e.g. not enough credits): it can be started later from its page
      throw new Error(`Saved as fine-tuning ${ft.id} but not started: ${e?.message || e}`);
    }
    return { id: String(ft.id) };
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const job = await submitManifest();
      // Hand the created job to the host (which shows the progress of the training).
      if (onJobCreated) onJobCreated(job);
      else if (typeof window !== 'undefined') window.location.assign(`/dashboard/models/fine-tuning/${job.id}`);
    } catch (e: any) {
      setSubmitError(e?.message || 'Submit failed');
      setSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1ModelSelection data={wizardData} onUpdate={updateWizardData} />;
      case 2:
        return <Step2DataSource data={wizardData} onUpdate={updateWizardData} />;
      case 3:
        return <StepExamples data={wizardData} onUpdate={updateWizardData} />;
      case 4:
        return <Step5TrainingConfig data={wizardData} onUpdate={updateWizardData} />;
      case 5:
        return <StepGpu data={wizardData} onUpdate={updateWizardData} />;
      case 6:
        return (
          <Step8Review
            data={wizardData}
            onSubmit={handleSubmit}
            ceilingAccepted={ceilingAccepted}
            onCeilingAccepted={setCeilingAccepted}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Fine-tune a language model</h1>
        <p className="mt-2 text-gray-600">
          Full fine-tuning, LoRA or QLoRA on your data. You see the maximum cost before anything starts
        </p>
      </div>

      <PlanAssistant data={wizardData} onApply={updateWizardData} />

      <WizardProgress
        currentStep={currentStep}
        totalSteps={TOTAL_STEPS}
        onStepChange={handleStepChange}
      />

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
        {renderStep()}
      </div>

      {stepError && (
        <div role="alert" className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-900">{stepError}</div>
      )}

      {submitError && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-800">
          Not started: {submitError}
        </div>
      )}

      <WizardNavigation
        currentStep={currentStep}
        totalSteps={TOTAL_STEPS}
        onNext={handleNext}
        onPrev={handlePrev}
        onSubmit={handleSubmit}
        submitting={submitting}
        canSubmit={ceilingAccepted}
        cancelHref={cancelHref}
      />
    </div>
  );
}
