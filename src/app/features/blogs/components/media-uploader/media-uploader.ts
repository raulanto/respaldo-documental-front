import { HttpEventType, HttpResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AppFileUploadComponent } from '@shared/ui';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  concatMap,
  filter,
  finalize,
  map,
  of,
  tap,
} from 'rxjs';
import type { BlogApiResponse, BlogMedia } from '@/features/blogs/models/blog.models';
import { MediaApi } from '@/features/blogs/services/media.api';

interface MediaFileRule {
  kind: 'image' | 'video' | 'pdf';
  mimeTypes: readonly string[];
  maxSize: number;
}

export interface BlogMediaUploadResult {
  media: BlogMedia;
  markdown: string;
}

const MEGABYTE = 1024 * 1024;
const MEDIA_FILE_RULES: Readonly<Record<string, MediaFileRule>> = {
  png: { kind: 'image', mimeTypes: ['image/png'], maxSize: 10 * MEGABYTE },
  jpg: { kind: 'image', mimeTypes: ['image/jpeg', 'image/jpg'], maxSize: 10 * MEGABYTE },
  jpeg: { kind: 'image', mimeTypes: ['image/jpeg', 'image/jpg'], maxSize: 10 * MEGABYTE },
  webp: { kind: 'image', mimeTypes: ['image/webp'], maxSize: 10 * MEGABYTE },
  gif: { kind: 'image', mimeTypes: ['image/gif'], maxSize: 10 * MEGABYTE },
  svg: { kind: 'image', mimeTypes: ['image/svg+xml'], maxSize: 10 * MEGABYTE },
  mp4: { kind: 'video', mimeTypes: ['video/mp4'], maxSize: 200 * MEGABYTE },
  webm: { kind: 'video', mimeTypes: ['video/webm'], maxSize: 200 * MEGABYTE },
  pdf: { kind: 'pdf', mimeTypes: ['application/pdf'], maxSize: 20 * MEGABYTE },
};

const ACCEPTED_MEDIA_TYPES =
  '.png,.jpg,.jpeg,.webp,.gif,.svg,.mp4,.webm,image/png,image/jpeg,image/webp,image/gif,image/svg+xml,video/mp4,video/webm';
const ACCEPTED_IMAGE_TYPES =
  '.png,.jpg,.jpeg,.webp,.gif,.svg,image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
const ACCEPTED_PDF_TYPES = '.pdf,application/pdf';

function getFileRule(file: File): MediaFileRule | null {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';
  const rule = MEDIA_FILE_RULES[extension];
  if (!rule) return null;

  const mimeType = file.type.toLowerCase();
  return !mimeType || rule.mimeTypes.includes(mimeType) ? rule : null;
}

function getValidationError(file: File): string | null {
  const rule = getFileRule(file);

  if (!rule) {
    return `El archivo "${file.name}" no tiene un formato de imagen, video o PDF permitido.`;
  }
  if (file.size > rule.maxSize) {
    const maximumMegabytes = rule.maxSize / MEGABYTE;
    return `El archivo "${file.name}" supera el límite de ${maximumMegabytes} MB.`;
  }
  return null;
}

function getAllowedTypes(fileType: 'all' | 'image' | 'pdf'): string {
  if (fileType === 'image') return ACCEPTED_IMAGE_TYPES;
  if (fileType === 'pdf') return ACCEPTED_PDF_TYPES;
  return ACCEPTED_MEDIA_TYPES;
}

function getMarkdownUrl(url: string): string {
  return url.replace(/[\s()[\]]/g, (character) => encodeURIComponent(character));
}

function createMarkdownInsertion(file: File, media: BlogMedia): string {
  const url = getMarkdownUrl(media.url);
  const rule = getFileRule(file);

  if (rule?.kind === 'video') return `::video[${url}]`;
  // El PDF no se inserta como Markdown: se guarda aparte (`contenidoPdfMediaId`) y
  // reemplaza al contenido renderizado, no se mezcla con él.
  if (rule?.kind === 'pdf') return '';

  const rawName = media.nombreOriginal || media.nombre || file.name || 'imagen';
  const alt = rawName
    .replaceAll('\\', '\\\\')
    .replaceAll('[', '\\[')
    .replaceAll(']', '\\]')
    .replace(/[\r\n]+/g, ' ');
  return `![${alt}](${url})`;
}

export function getBlogMediaFiles(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) return [];
  const files = Array.from(dataTransfer.files);
  if (files.length > 0) return files;

  return Array.from(dataTransfer.items)
    .filter((item) => item.kind === 'file')
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

@Component({
  selector: 'app-blog-media-uploader',
  imports: [AppFileUploadComponent],
  template: `
    <div
      class="blog-media-uploader"
      [class.blog-media-uploader--compact]="compact()"
    >
      <app-file-upload
        variant="button"
        [label]="compact() ? null : label()"
        [buttonText]="buttonText()"
        [multiple]="false"
        [accept]="acceptedTypes()"
        [maxFileSizeMb]="200"
        [disabled]="disabled() || uploading()"
        (filesChange)="onFilesSelected($event)"
        (errorChange)="error.set($event)"
      />

      @if (uploading()) {
        <div class="blog-media-uploader__progress">
          <span role="status" aria-live="polite">Subiendo {{ uploadingFile() }}…</span>
          @if (progress() !== null) {
            <span>{{ progress() }}%</span>
          }
          <progress
            max="100"
            [attr.value]="progress()"
            [attr.aria-label]="'Progreso de carga de ' + uploadingFile()"
          ></progress>
        </div>
      }

      @if (error(); as message) {
        <p class="blog-media-uploader__error" role="alert">{{ message }}</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .blog-media-uploader {
      display: grid;
      justify-items: start;
      gap: 0.35rem;
    }

    .blog-media-uploader__progress {
      display: grid;
      width: min(100%, 20rem);
      gap: 0.25rem;
      color: var(--mat-sys-on-surface-variant);
      font-size: 0.8rem;
    }

    .blog-media-uploader__progress progress {
      width: 100%;
      accent-color: var(--mat-sys-primary);
    }

    .blog-media-uploader__error {
      margin: 0;
      color: var(--mat-sys-error);
      font-size: 0.875rem;
    }

    :host ::ng-deep .blog-media-uploader--compact .app-file-upload__btn-trigger {
      gap: 0.3rem;
      padding: 0.3rem 0.5rem;
      border-radius: 0.5rem;
      border: 0;
      background: transparent;
      font-size: 0.75rem;
    }

    :host ::ng-deep .blog-media-uploader--compact .app-file-upload__btn-trigger mat-icon {
      width: 1rem;
      height: 1rem;
      font-size: 1rem;
    }
  `,
})
export class MediaUploaderComponent {
  private readonly mediaApi = inject(MediaApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fileUpload = viewChild(AppFileUploadComponent);
  private readonly uploadQueue = new Subject<File>();

  readonly allowedType = input<'all' | 'image' | 'pdf'>('all');
  readonly compact = input(false);
  readonly label = input('Insertar imagen o video');
  readonly buttonText = input('Subir imagen o video');
  readonly acceptedTypes = computed(() => getAllowedTypes(this.allowedType()));
  readonly disabled = input(false);
  readonly mediaUploaded = output<BlogMediaUploadResult>();
  readonly uploading = signal(false);
  readonly uploadingFile = signal('');
  readonly progress = signal<number | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    this.uploadQueue
      .pipe(
        concatMap((file) => this.uploadFile(file)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  onFilesSelected(files: File[]): void {
    if (files.length === 0) return;
    this.fileUpload()?.clearAll();
    this.uploadFiles(files);
  }

  uploadFiles(files: readonly File[]): void {
    if (files.length === 0 || this.disabled()) return;
    this.error.set(null);
    files.forEach((file) => this.uploadQueue.next(file));
  }

  private uploadFile(file: File): Observable<void> {
    const validationError = getValidationError(file);
    const rule = getFileRule(file);
    const allowed = this.allowedType();
    if (validationError || (allowed !== 'all' && rule?.kind !== allowed)) {
      this.error.set(
        validationError ||
          (allowed === 'pdf'
            ? 'Solo se permite un archivo PDF de hasta 20 MB.'
            : 'Para la portada solo se permiten archivos de imagen de hasta 10 MB.'),
      );
      return of(undefined);
    }

    this.error.set(null);
    this.uploading.set(true);
    this.uploadingFile.set(file.name);
    this.progress.set(0);

    return this.mediaApi.upload(file).pipe(
      tap((event) => {
        if (event.type === HttpEventType.UploadProgress) {
          this.progress.set(event.total ? Math.round((event.loaded / event.total) * 100) : null);
        }
      }),
      filter(
        (event): event is HttpResponse<BlogApiResponse<BlogMedia>> =>
          event.type === HttpEventType.Response,
      ),
      map((response) => response.body),
      tap((response) => {
        if (!response?.success || !response.data) {
          this.error.set(response?.message || 'No se pudo completar la carga del archivo.');
          return;
        }

        this.progress.set(100);
        this.mediaUploaded.emit({
          media: response.data,
          markdown: createMarkdownInsertion(file, response.data),
        });
      }),
      map(() => undefined),
      catchError(() => {
        this.error.set('No se pudo subir el archivo. Inténtalo nuevamente.');
        return EMPTY;
      }),
      finalize(() => {
        this.uploading.set(false);
        this.uploadingFile.set('');
        this.progress.set(null);
      }),
    );
  }
}
