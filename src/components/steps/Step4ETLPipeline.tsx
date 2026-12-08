'use client';

import { FineTuningWizardData } from '../ModelFineTuningWizard';

interface Step4ETLPipelineProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step4ETLPipeline({ data, onUpdate }: Step4ETLPipelineProps) {
  const prep = data.etlPipeline.prepare || { enabled: false, promptTemplate: '' };
  const cols = data.selectedDatasetColumns || [];
  const setPrep = (u: Partial<NonNullable<FineTuningWizardData['etlPipeline']['prepare']>>) =>
    onUpdate({ etlPipeline: { ...data.etlPipeline, prepare: { ...prep, ...u } } });
  const addTransformation = (type: 'filter' | 'map' | 'aggregate' | 'join' | 'custom') => {
    const newTransform = {
      type,
      config: {},
    };
    onUpdate({
      etlPipeline: {
        ...data.etlPipeline,
        transformations: [...data.etlPipeline.transformations, newTransform],
      },
    });
  };

  const removeTransformation = (index: number) => {
    const newTransforms = data.etlPipeline.transformations.filter((_, i) => i !== index);
    onUpdate({
      etlPipeline: {
        ...data.etlPipeline,
        transformations: newTransforms,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Step 4: ETL Pipeline Configuration</h2>
        <p className="mt-1 text-sm text-gray-600">
          Configure the data transformation pipeline to prepare your training dataset
        </p>
      </div>

      <div className="space-y-4 p-4 border border-purple-200 rounded-lg">
        <div className="flex items-center justify-between">
          <div>
            <label className="text-sm font-medium text-gray-700">Build training examples from the dataset</label>
            <p className="text-xs text-gray-500 mt-1">
              Each row becomes a conversation: a user message from the prompt template and the expected answer from
              the response template, or written by an open-weight teacher model. Duplicates and empty rows are dropped,
              then the examples are split into training and validation. RunPod engine.
            </p>
          </div>
          <input
            type="checkbox"
            checked={!!prep.enabled}
            onChange={(e) => setPrep({ enabled: e.target.checked })}
            className="h-5 w-5"
          />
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

      <div className="space-y-4">
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div>
            <label className="text-sm font-medium text-gray-700">
              Enable ETL Pipeline
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Generate a complete ETL pipeline to process and prepare your training data
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={data.etlPipeline.enabled}
              onChange={(e) => onUpdate({
                etlPipeline: {
                  ...data.etlPipeline,
                  enabled: e.target.checked,
                },
              })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
          </label>
        </div>

        {data.etlPipeline.enabled && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Output Format
              </label>
              <select
                value={data.etlPipeline.outputFormat}
                onChange={(e) => onUpdate({
                  etlPipeline: {
                    ...data.etlPipeline,
                    outputFormat: e.target.value as 'jsonl' | 'csv' | 'parquet',
                  },
                })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="jsonl">JSONL (JSON Lines) - Recommended for LLM training</option>
                <option value="csv">CSV</option>
                <option value="parquet">Parquet</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Output Path (optional)
              </label>
              <input
                type="text"
                value={data.etlPipeline.outputPath || ''}
                onChange={(e) => onUpdate({
                  etlPipeline: {
                    ...data.etlPipeline,
                    outputPath: e.target.value,
                  },
                })}
                placeholder="s3://bucket/path or local path"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Data Transformations
                </label>
                <div className="flex gap-2">
                  {(['filter', 'map', 'aggregate', 'join', 'custom'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addTransformation(type)}
                      className="px-3 py-1 text-xs font-medium text-purple-600 bg-purple-50 border border-purple-200 rounded hover:bg-purple-100"
                    >
                      + {type}
                    </button>
                  ))}
                </div>
              </div>

              {data.etlPipeline.transformations.length === 0 ? (
                <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg text-center text-sm text-gray-500">
                  No transformations added. Click the buttons above to add transformation steps.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.etlPipeline.transformations.map((transform, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded">
                          {transform.type}
                        </span>
                        <span className="text-sm text-gray-600">
                          Transformation {index + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeTransformation(index)}
                        className="text-red-600 hover:text-red-800 text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>💡 Tip:</strong> The ETL pipeline will be automatically generated as a YAML configuration
                that can be used with your WebRobot ETL system. This pipeline will process your data source
                and output a training-ready dataset in the specified format.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


