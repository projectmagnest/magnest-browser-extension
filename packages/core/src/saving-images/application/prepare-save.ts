import { collectionList } from '../domain/collections';
import { imageFileName } from '../domain/file-name';
import { isSavableFormat, sniffImageFormat } from '../domain/image-format';
import { checkLimits } from '../domain/image-limits';
import { FIRST_MODE, type ImageSummary, type PendingSave, type SaveView } from '../domain/save';
import type { SaveOptions } from '../domain/save-options';
import { serverFeatures, type ServerFeatures } from '../domain/server-features';
import type { CallResult } from '../ports/server-api';
import { markSignedOut, newId, signedIn, type SavingDeps, type SignedIn } from './deps';

export interface PrepareInput {
  /** The page the image was clicked on; saved as its source (EXT-IMG-1). */
  readonly pageUrl: string;
  readonly imageUrl: string;
  /** The image's file, when the page or the background could read it. */
  readonly file?: Uint8Array;
  /** The visible part of the image as PNG, cut from the capture taken before the popup (EXT-IMG-5). */
  readonly screenshot?: Uint8Array;
  /** The user already allowed reading images from every website (EXT-IMG-5): asking again would not help. */
  readonly originalAllowed?: boolean;
}

export type Prepared =
  { readonly kind: 'not-connected' } | { readonly kind: 'view'; readonly id?: string; readonly view: SaveView };

/**
 * After the click on "Save to Magnest" (EXT-IMG-1): decides what is saved (the file, or a screenshot when the
 * file is blocked or in a format Magnest does not save, EXT-IMG-5), asks the server for its save options (or only
 * its limits, below API 1.2.0) and the collections (EXT-IMG-2, 4, 7), and keeps the image as a pending save until the user decides.
 */
export class PrepareSave {
  constructor(private readonly deps: SavingDeps) {}

  async run(input: PrepareInput): Promise<Prepared> {
    const connection = await this.deps.connections.load();
    if (!connection) return { kind: 'not-connected' };

    const image = await this.chooseImage(input);
    if (!image) return { kind: 'view', view: { kind: 'cannot-save-here' } };

    const view = signedIn(connection)
      ? await this.viewFor(image.summary, connection, input.originalAllowed === true)
      : ({ kind: 'signed-out', image: image.summary } as const);

    const id = newId(this.deps);
    const save: PendingSave = {
      id,
      idempotencyKey: newId(this.deps),
      createdAt: this.deps.now(),
      serverKey: connection.serverKey,
      pageUrl: input.pageUrl,
      imageUrl: input.imageUrl,
      fileName: imageFileName(input.imageUrl, image.summary.format, image.summary.screenshot !== undefined),
      view,
    };
    await this.deps.pending.put(save, image.bytes);
    return { kind: 'view', id, view };
  }

  private async chooseImage(
    input: PrepareInput,
  ): Promise<{ readonly bytes: Uint8Array; readonly summary: ImageSummary } | undefined> {
    if (input.file) {
      const format = sniffImageFormat(input.file);
      const size = isSavableFormat(format) ? await this.deps.images.dimensions(input.file) : undefined;
      if (size) {
        const preview = (await this.deps.images.preview(input.file)) ?? '';
        return { bytes: input.file, summary: { ...size, bytes: input.file.length, format, preview } };
      }
    }
    if (!input.screenshot) return undefined;
    const size = await this.deps.images.dimensions(input.screenshot);
    if (!size) return undefined;
    const preview = (await this.deps.images.preview(input.screenshot)) ?? '';
    const summary: ImageSummary = {
      ...size,
      bytes: input.screenshot.length,
      format: 'png',
      preview,
      screenshot: input.file ? 'unsupported' : 'blocked',
    };
    return { bytes: input.screenshot, summary };
  }

  private async viewFor(image: ImageSummary, connection: SignedIn, originalAllowed: boolean): Promise<SaveView> {
    const { addresses, serverKey, token } = connection;
    const server = await this.deps.resolver.first(addresses, serverKey);
    if (!server) return { kind: 'unreachable', image };
    const features = serverFeatures(server.info.apiVersion);
    const [options, names] = await Promise.all([
      this.options(features, server.origin, token),
      this.deps.collections.listNames(server.origin, token),
    ]);
    if (!names.ok || (!options.ok && (options.problem === 'token-invalid' || !features.saveOptions))) {
      const ended =
        (!options.ok && options.problem === 'token-invalid') || (!names.ok && names.problem === 'token-invalid');
      if (!ended) return { kind: 'unreachable', image };
      await markSignedOut(this.deps.connections, token);
      return { kind: 'signed-out', image };
    }

    // From API 1.2.0 the save options may fail on their own: the user can still save (the server checks the limits).
    const known = options.ok ? options.value : undefined;
    const problem = known && checkLimits(image, known.limits);
    if (problem) return { kind: 'too-large', image, problem };

    const preferences = await this.deps.preferences.load(serverKey);
    // EXT-IMG-4, CORE-IMG-16: no switch while originals are off; the extension's own last choice is kept for later.
    const originalsAllowed = known?.originalsAllowed !== false;
    return {
      kind: 'ready',
      image,
      collections: collectionList(names.value, preferences.lastCollectionId, features.hidden),
      // EXT-IMG-4: a screenshot follows the switch like any other image.
      mode: originalsAllowed ? (preferences.mode ?? FIRST_MODE) : 'compressed',
      modeSwitch: originalsAllowed,
      canGetOriginal: image.screenshot === 'blocked' && !originalAllowed,
      features,
      originalsAllowed,
      ...(known?.compression ? { compression: known.compression } : {}),
      ...(features.saveOptions && !options.ok ? { optionsMissing: true } : {}),
    };
  }

  /** The save options from API 1.2.0; only the limits from older servers. */
  private async options(
    features: ServerFeatures,
    origin: string,
    token: string,
  ): Promise<CallResult<Partial<SaveOptions> & Pick<SaveOptions, 'limits'>>> {
    if (features.saveOptions) return this.deps.saveOptions.readOptions(origin, token);
    const limits = await this.deps.limits.read(origin, token);
    return limits.ok ? { ok: true, value: { limits: limits.value } } : limits;
  }
}
