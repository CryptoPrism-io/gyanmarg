// Shared content types for the Polymind mobile CDN content pipeline.
// Domain types come from @polymind/core so web and mobile never drift.

import type { PathwayLevel, PathwayLesson, SpacedRepetitionCard } from '@polymind/core';

export type { PathwayLevel, PathwayLesson, SpacedRepetitionCard };

export interface CatalogCategory {
  id: string;
  name: string;
  icon: string;
  description: string;
  color: string;
  order: number;
}

export interface CatalogModule {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  categoryId: string;
  categoryName: string;
  isAvailable: boolean;
  levelCount: number;
  lessonCount: number;
  estimatedMinutes: number;
  /** Asset key relative to `mobile-assets/images/`, e.g. `modules/module-ai-ml.webp`. */
  imageKey: string;
}

export interface MobileCatalog {
  schemaVersion: number;
  contentVersion: string;
  generatedAt: string;
  basePath: string;
  categories: CatalogCategory[];
  modules: CatalogModule[];
}

export interface MobileLevel extends PathwayLevel {
  /** Asset key relative to `mobile-assets/images/`. */
  imageKey?: string;
}

export interface MobileModuleContent {
  schemaVersion: number;
  id: string;
  number: number;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  categoryId: string;
  categoryName: string;
  imageKey: string;
  meta: {
    levelCount: number;
    lessonCount: number;
    estimatedMinutes: number;
  };
  levels: MobileLevel[];
}

export interface ManifestFile {
  bytes: number;
  sha256: string;
}

export interface ContentManifest {
  schemaVersion: number;
  contentVersion: string;
  generatedAt: string;
  basePath: string;
  counts: {
    modules: number;
    levels: number;
    lessons: number;
    flashcards: number;
  };
  files: Record<string, ManifestFile>;
}

export interface FlashcardIndex {
  schemaVersion: number;
  contentVersion: string;
  generatedAt: string;
  total: number;
  byModule: Record<string, number>;
}

export interface CachedModuleRecord {
  contentVersion: string;
  savedAt: string;
  data: MobileModuleContent;
}

export interface CachedFlashcardRecord {
  contentVersion: string;
  savedAt: string;
  data: SpacedRepetitionCard[];
}

export interface ContentCacheStats {
  catalogCached: boolean;
  moduleCount: number;
  flashcardModuleCount: number;
  bytes: number;
}

export type ContentErrorCode =
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR'
  | 'INVALID_PAYLOAD'
  | 'OFFLINE_NO_CACHE';

export class ContentError extends Error {
  readonly code: ContentErrorCode;
  readonly status?: number;

  constructor(message: string, code: ContentErrorCode, status?: number) {
    super(message);
    this.name = 'ContentError';
    this.code = code;
    this.status = status;
  }
}
