// Public surface of the saving-images feature (PRD: features/browser-extension/saving-images.md).
export { CancelSave, CleanUpPendingSaves, GetSave, KeepSave } from './application/cancel-save';
export { markSignedOut, type SavingDeps } from './application/deps';
export { PrepareSave, type PrepareInput, type Prepared } from './application/prepare-save';
export { SaveImage, type SaveRequest } from './application/save-image';
export { ListSections, type SectionsRequest } from './application/list-sections';
export {
  filterSections,
  SECTION_PAGE_LIMIT,
  SECTION_PAGES_MAX,
  type SectionChoice,
  type SectionsAnswer,
} from './domain/sections';
export {
  checkCollectionName,
  collectionList,
  COLLECTION_NAME_MAX,
  filterCollections,
  sameTarget,
  SEARCH_ABOVE,
  UNSORTED,
  type CollectionList,
  type CollectionName,
  type CollectionNameProblem,
  type CollectionTarget,
} from './domain/collections';
export { imageFileName } from './domain/file-name';
export { isSavableFormat, sniffImageFormat, type ImageFormat } from './domain/image-format';
export { checkLimits, type ImageLimits, type LimitProblem } from './domain/image-limits';
export type { CompressionSettings, SaveOptions } from './domain/save-options';
export {
  FIRST_MODE,
  PENDING_SAVE_MAX_AGE_MS,
  type ImageSummary,
  type NotSavedReason,
  type PendingSave,
  type SaveChoice,
  type SaveMode,
  type SaveOutcome,
  type SaveView,
  type ScreenshotReason,
} from './domain/save';
export { screenshotArea, type Rect, type ScreenshotInput } from './domain/screenshot-area';
export type { ImageTools } from './ports/image-tools';
export type {
  CallProblem,
  CallResult,
  CollectionsApi,
  CreateCollectionResult,
  ImageLimitsReader,
  ImageUploader,
  SaveOptionsReader,
  SectionsApi,
  SectionsPageResult,
  UploadProblem,
  UploadRequest,
  UploadResult,
} from './ports/server-api';
export type { PendingSaveStore, SavePreferences, SavePreferencesStore } from './ports/stores';
export {
  BASIC_FEATURES,
  SAVE_OPTIONS_API,
  SECTIONS_API,
  serverFeatures,
  type ServerFeatures,
} from './domain/server-features';
