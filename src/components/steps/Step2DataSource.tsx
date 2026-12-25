'use client';

import { useState, useEffect } from 'react';
import { FineTuningWizardData } from '../ModelFineTuningWizard';
import { EtlDesigner } from '../EtlDesigner';
import { listDatasets } from '../../client';

interface Step2DataSourceProps {
  data: FineTuningWizardData;
  onUpdate: (updates: Partial<FineTuningWizardData>) => void;
}

export function Step2DataSource({ data, onUpdate }: Step2DataSourceProps) {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (data.dataSourceType === 'dataset') {
      loadDatasets();
    }
  }, [data.dataSourceType]);

  const loadDatasets = async () => {
    try {
      setLoading(true);
      const result = await listDatasets();
      setDatasets(result);
    } catch (error) {
      console.error('Error loading datasets:', error);
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Data</h2>
        <p className="mt-1 text-sm text-gray-600">
          Select where your training data comes from
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Data Source Type
          </label>
          <div className="grid grid-cols-3 gap-3">
            {(['dataset', 'new', 'external'] as const).map((type) => (
              <button
                key={type}
                type="button"
                disabled={type === 'external'}
                onClick={() => onUpdate({ dataSourceType: type })}
                className={`p-3 rounded-lg border-2 transition-colors disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed ${
                  data.dataSourceType === type
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                {type === 'external' ? 'External URL (in progress)' : type === 'new' ? 'New data (data engineer agent)' : 'Existing dataset'}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Each row of the dataset becomes a training example in the next step. For a file of your own, upload it as a dataset first.
          </p>
        </div>

        {data.dataSourceType === 'dataset' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Dataset
            </label>
            {loading ? (
              <div className="text-sm text-gray-500">Loading datasets...</div>
            ) : (
              <select
                value={data.selectedDatasetId || ''}
                onChange={(e) => {
                  const ds = datasets.find((d) => String(d.id) === e.target.value);
                  let cols: string[] = [];
                  try {
                    const sc = ds?.trinoSchema ?? ds?.attributes?.trinoSchema;
                    cols = (typeof sc === 'string' ? JSON.parse(sc) : sc || []).map((c: any) => c.name).filter(Boolean);
                  } catch { cols = []; }
                  onUpdate({
                    selectedDatasetId: e.target.value,
                    selectedDatasetColumns: cols,
                    selectedDatasetPath: ds?.storagePath ?? ds?.attributes?.storagePath,
                  });
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Select a dataset...</option>
                {datasets.map((dataset) => (
                  <option key={dataset.id} value={dataset.id}>
                    {dataset.name || dataset.attributes?.name || `Dataset ${dataset.id}`}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}


        {data.dataSourceType === 'new' && <EtlDesigner data={data} onUpdate={onUpdate} />}

      </div>
    </div>
  );
}
