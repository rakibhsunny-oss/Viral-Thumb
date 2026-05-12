/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ThumbnailReference {
  id: string;
  dataUrl: string;
  type: 'competitor' | 'reference';
}

export interface GenerationState {
  isAnalyzing: boolean;
  isGenerating: boolean;
  error: string | null;
  generatedImageUrl: string | null;
}

export interface AppSettings {
  theme: 'light' | 'dark';
}

export interface ThumbnailSuggestion {
  id: string;
  concept: string;
  description: string;
  visualHook: string;
  exampleImageUrl: string | null;
}
