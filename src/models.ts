/**
 * Base models offered by the wizard, grouped by kind. Hugging Face ids of open-weight models; licence and gating
 * checked on huggingface.co on 2026-12-07 (re-check before publishing an adapter).
 */
export type ModelKind = 'llm' | 'image' | 'music' | 'embedding';

export interface BaseModel {
  id: string;
  name: string;
  kind: ModelKind;
  license: string;
  /** The weights need the licence accepted on Hugging Face (an HF token of an account that did). */
  gated?: boolean;
  /** The licence forbids commercial use. */
  nonCommercial?: boolean;
  /** Listed for planning, but the RunPod engine has no trainer for it yet (its kind may have one). */
  notTrainable?: boolean;
}

export const MODEL_KINDS: Array<{ kind: ModelKind; label: string; desc: string; trainable: boolean }> = [
  // The wizard trains language models (full, LoRA, QLoRA); the other kinds are shown as in progress.
  { kind: 'llm', label: 'Language model', desc: 'Classify, extract, summarise, answer in your format', trainable: true },
  { kind: 'image', label: 'Image', desc: 'Text-to-image: a style, a product, a subject', trainable: false },
  { kind: 'music', label: 'Music', desc: 'Text-to-music: a composer, a genre, instruments', trainable: false },
  { kind: 'embedding', label: 'Embedding', desc: 'Vectors for search and RAG', trainable: false },
];

export const BASE_MODELS: BaseModel[] = [
  { id: 'Qwen/Qwen3-0.6B', name: 'Qwen3 0.6B (fast tests, any GPU)', kind: 'llm', license: 'Apache-2.0' },
  { id: 'Qwen/Qwen3-4B-Instruct-2507', name: 'Qwen3 4B Instruct', kind: 'llm', license: 'Apache-2.0' },
  { id: 'Qwen/Qwen3-8B', name: 'Qwen3 8B', kind: 'llm', license: 'Apache-2.0' },
  { id: 'mistralai/Mistral-7B-Instruct-v0.3', name: 'Mistral 7B Instruct v0.3', kind: 'llm', license: 'Apache-2.0' },
  { id: 'meta-llama/Llama-3.1-8B-Instruct', name: 'Llama 3.1 8B Instruct', kind: 'llm', license: 'Llama 3.1', gated: true },
  { id: 'microsoft/Phi-3.5-mini-instruct', name: 'Phi-3.5 mini', kind: 'llm', license: 'MIT' },

  { id: 'Qwen/Qwen-Image', name: 'Qwen-Image (20B, 48 GB+ GPU)', kind: 'image', license: 'Apache-2.0' },
  { id: 'stabilityai/stable-diffusion-xl-base-1.0', name: 'Stable Diffusion XL base 1.0', kind: 'image', license: 'OpenRAIL++' },
  { id: 'black-forest-labs/FLUX.1-schnell', name: 'FLUX.1 schnell', kind: 'image', license: 'Apache-2.0', gated: true },
  { id: 'stabilityai/stable-diffusion-3.5-medium', name: 'Stable Diffusion 3.5 medium', kind: 'image', license: 'Stability Community', gated: true },

  { id: 'ACE-Music/Ace-Step1.5', name: 'ACE-Step 1.5 (instrumental and songs, LoRA on 24 GB)', kind: 'music', license: 'MIT' },
  { id: 'stabilityai/stable-audio-open-1.0', name: 'Stable Audio Open 1.0', kind: 'music', license: 'Stability Community', gated: true, notTrainable: true },
  { id: 'facebook/musicgen-small', name: 'MusicGen small', kind: 'music', license: 'CC-BY-NC-4.0', nonCommercial: true, notTrainable: true },

  { id: 'BAAI/bge-base-en-v1.5', name: 'BGE base (English)', kind: 'embedding', license: 'MIT' },
  { id: 'BAAI/bge-m3', name: 'BGE-M3 (multilingual)', kind: 'embedding', license: 'MIT' },
];

/** The kind of a known model id; undefined for a custom one. */
export function kindOf(id: string): ModelKind | undefined {
  return BASE_MODELS.find((m) => m.id === id)?.kind;
}
