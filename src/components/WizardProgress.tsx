'use client';

interface WizardProgressProps {
  currentStep: number;
  totalSteps: number;
  onStepChange: (step: number) => void;
}

export function WizardProgress({ currentStep, totalSteps, onStepChange }: WizardProgressProps) {
  const steps = [
    { step: 1, label: 'Model', icon: '1', desc: 'Choose the base model and give yours a name' },
    { step: 2, label: 'Data', icon: '2', desc: 'Choose a dataset, or have the data engineer agent collect one' },
    { step: 3, label: 'Examples', icon: '3', desc: 'Turn each row into a question and the expected answer' },
    { step: 4, label: 'Training', icon: '4', desc: 'Choose LoRA, QLoRA or full fine-tuning and its settings' },
    { step: 5, label: 'GPU', icon: '5', desc: 'Choose the GPU and the time limit, with the hourly cost' },
    { step: 6, label: 'Review', icon: '6', desc: 'Check the plan, accept the maximum cost and start' },
  ];

  return (
    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mt-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-purple-800">Fine-tuning</h3>
        <div className="text-sm text-purple-600">
          Step {currentStep} of {totalSteps}
        </div>
      </div>

      <div className="flex items-center space-x-2 mb-3 overflow-x-auto pb-2">
        {steps.map((item, index) => (
          <div key={item.step} className="flex items-center flex-shrink-0">
            <button
              type="button"
              onClick={() => onStepChange(item.step)}
              disabled={item.step > currentStep + 1}
              className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-medium transition-colors ${
                currentStep >= item.step
                  ? 'bg-purple-500 text-white shadow-md'
                  : item.step === currentStep + 1
                  ? 'bg-purple-100 text-purple-600 border-2 border-purple-300 hover:bg-purple-200'
                  : 'bg-gray-200 text-gray-500 cursor-not-allowed'
              }`}
              title={item.desc}
            >
              {currentStep > item.step ? '✓' : item.icon}
            </button>
            <div className="ml-2 text-xs">
              <div className={`font-medium ${currentStep >= item.step ? 'text-purple-700' : 'text-gray-500'}`}>
                {item.label}
              </div>
            </div>
            {index < steps.length - 1 && (
              <div className={`w-6 h-0.5 mx-2 ${
                currentStep > item.step ? 'bg-purple-500' : 'bg-gray-200'
              }`} />
            )}
          </div>
        ))}
      </div>

      <div className="text-sm text-purple-700 bg-purple-100 rounded-md p-3">
        {steps[currentStep - 1]?.desc}
      </div>
    </div>
  );
}
