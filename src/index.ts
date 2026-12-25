/**
 * webrobot-training-studio — the WebRobot fine-tuning wizard as host-agnostic React.
 *
 * Six steps to fine-tune an open-weight language model (full, LoRA, QLoRA) on your data: model, data, training
 * examples, training settings, GPU with its hourly cost, review. Other kinds of model are in progress.
 *
 * configureTrainingStudio() once with an apiBase + token provider, then mount
 * <ModelFineTuningWizard />.
 */
export * from './client';
export * from './manifest';

export { default as ModelFineTuningWizard } from './components/ModelFineTuningWizard';
export type { FineTuningWizardData, ModelFineTuningWizardProps } from './components/ModelFineTuningWizard';

export { WizardProgress } from './components/WizardProgress';
export { WizardNavigation } from './components/WizardNavigation';
export { Button } from './components/Button';
export { PlanAssistant, extractPlan, planToWizard } from './components/PlanAssistant';
export { EtlDesigner, readDesignerAnswer } from './components/EtlDesigner';
export type { FineTuningPlan } from './components/PlanAssistant';

export { Step1ModelSelection } from './components/steps/Step1ModelSelection';
export { Step2DataSource } from './components/steps/Step2DataSource';
export { StepExamples } from './components/steps/StepExamples';
export { Step5TrainingConfig } from './components/steps/Step5TrainingConfig';
export { StepGpu } from './components/steps/StepGpu';
export { Step8Review } from './components/steps/Step8Review';
