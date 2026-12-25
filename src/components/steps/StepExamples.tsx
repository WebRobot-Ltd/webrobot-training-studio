'use client';

import { FineTuningWizardData } from '../ModelFineTuningWizard';

interface StepExamplesProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function StepExamples({ data, onUpdate }: StepExamplesProps) {
  const prep = data.etlPipeline.prepare || { enabled: true, promptTemplate: '' };
  const cols = data.selectedDatasetColumns || [];
  const setPrep = (u: Partial<NonNullable<FineTuningWizardData['etlPipeline']['prepare']>>) =>
    onUpdate({ etlPipeline: { ...data.etlPipeline, prepare: { ...prep, ...u, enabled: true } } });
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Training examples</h2>
        <p className="mt-1 text-sm text-gray-600">
          Turn each row into a question and the answer you expect
        </p>
      </div>

      <div className="space-y-4 p-4 border border-purple-200 rounded-lg">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-medium text-gray-700">Build training examples from the dataset</label>
            <p className="text-xs text-gray-500 mt-1">
              Each row becomes a conversation: a user message from the prompt template and the expected answer from
              the response template, or written by an open-weight teacher model. Duplicates and empty rows are dropped,
              then the examples are split into training and validation.
            </p>
          </div>
        </div>
        {prep.enabled && data.modelType === 'music' && (
          <div className="space-y-3" data-music-examples>
            {cols.length > 0 && (
              <div className="text-xs text-gray-600">
                Columns:{' '}
                {cols.map((c) => (
                  <code key={c} className="mr-1 px-1 bg-gray-100 rounded">{'{' + c + '}'}</code>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Audio column *</label>
                <input
                  type="text"
                  value={prep.audioColumn ?? 'media_path'}
                  onChange={(e) => setPrep({ audioColumn: e.target.value.trim() })}
                  placeholder="media_path"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">The file of each piece, as stored by the ETL stage downloadMedia.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Clip length (seconds)</label>
                <input
                  type="number"
                  min={10}
                  max={240}
                  value={prep.clipSeconds ?? 60}
                  onChange={(e) => setPrep({ clipSeconds: e.target.value ? parseInt(e.target.value) : undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                />
                <p className="mt-1 text-xs text-gray-500">One clip per piece, taken after the opening.</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Caption template * (what each clip sounds like)</label>
              <textarea
                rows={2}
                value={prep.promptTemplate || ''}
                onChange={(e) => setPrep({ promptTemplate: e.target.value })}
                placeholder={'Classical-era {form} in the style of Mozart, {instruments}, {tempo}'}
                className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Listening prompts (one per line, up to 12)</label>
              <textarea
                rows={4}
                value={prep.listenPrompts || ''}
                onChange={(e) => setPrep({ listenPrompts: e.target.value })}
                placeholder={'A graceful piano sonata movement, solo piano, bright major key\nA minuet in 3/4 for small orchestra'}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
              <p className="mt-1 text-xs text-gray-500">
                After the training the same prompts and seeds are played by the base model and by the fine-tuned one:
                you listen to both on the run page.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Max pieces (empty = up to 200)</label>
              <input
                type="number"
                min={4}
                value={prep.maxRows ?? ''}
                onChange={(e) => setPrep({ maxRows: e.target.value ? parseInt(e.target.value) : undefined })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
          </div>
        )}
        {prep.enabled && data.modelType !== 'music' && (
          <div className="space-y-3">
            {cols.length > 0 && (
              <div className="text-xs text-gray-600">
                Columns:{' '}
                {cols.map((c) => (
                  <code key={c} className="mr-1 px-1 bg-gray-100 rounded">{'{' + c + '}'}</code>
                ))}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Prompt template *</label>
              <textarea
                rows={3}
                value={prep.promptTemplate || ''}
                onChange={(e) => setPrep({ promptTemplate: e.target.value })}
                placeholder={'Classify this tender:\n{title}\n{description}'}
                className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Response template (the expected answer; leave empty to have a teacher model write it)
              </label>
              <input
                type="text"
                value={prep.responseTemplate || ''}
                onChange={(e) => setPrep({ responseTemplate: e.target.value })}
                placeholder="{category}"
                className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
              />
            </div>
            {!prep.responseTemplate && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Teacher model (Hugging Face id, needs a GPU)</label>
                  <input
                    type="text"
                    value={prep.teacherModel || ''}
                    onChange={(e) => setPrep({ teacherModel: e.target.value.trim() })}
                    placeholder="Qwen/Qwen3-4B-Instruct-2507"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Instruction for the teacher</label>
                  <input
                    type="text"
                    value={prep.teacherInstruction || ''}
                    onChange={(e) => setPrep({ teacherInstruction: e.target.value })}
                    placeholder="Answer with the category only."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  />
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">System prompt (optional, kept in the examples)</label>
                <input
                  type="text"
                  value={prep.systemPrompt || ''}
                  onChange={(e) => setPrep({ systemPrompt: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Max rows (empty = all)</label>
                <input
                  type="number"
                  min={10}
                  value={prep.maxRows ?? ''}
                  onChange={(e) => setPrep({ maxRows: e.target.value ? parseInt(e.target.value) : undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
