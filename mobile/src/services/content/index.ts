// Owner: Opencode
// Responsibility: Module/pathway content packaging, CloudFront CDN asset/content
// loading, and offline caching. See
// docs/plans/handoff-opencode-content-cloudfront.md for the full handoff spec.

export * from './types';
export {
  IMAGE_BLURHASH,
  getLevelImageKey,
  getModuleImageKey,
  imageUrlFromKey,
  levelImageSource,
  levelImageUrl,
  moduleImageSource,
  moduleImageUrl,
  prefetchImages,
} from './imageResolver';
export {
  clearContentCache,
  fetchManifest,
  getBundledCatalog,
  getCatalog,
  getCachedCatalog,
  getCachedModule,
  getContentCacheStats,
  getFlashcardIndex,
  getFlashcards,
  getModule,
  isModuleCached,
  prefetchModule,
  prefetchModuleImages,
} from './contentLoader';
export type {
  GetCatalogOptions,
  GetModuleOptions,
} from './contentLoader';
export {
  notifyLessonCompleted,
  registerLessonCompletionHandler,
} from './progressBridge';
export type {
  LessonCompletionHandler,
  LessonCompletionPayload,
} from './progressBridge';
