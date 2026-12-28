import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { BlogTemplatePdfViewer, DEFAULT_PDF_VIEWER } from '@/features/blogs/models/blog-template.models';
import { BlogsApi } from '@/features/blogs/services/blogs.api';
import { ToastService } from '@shared/ui';

@Component({
  selector: 'app-pdf-viewer-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, NgxExtendedPdfViewerModule],
  templateUrl: './pdf-viewer-dialog.html',
  styles: [`
    :host {
      display: block;
      height: 100%;
    }
    .full-screen-pdf-dialog .mdc-dialog__surface {
      padding: 0 !important;
      border-radius: 0 !important;
      background: #323639 !important;
    }
    .full-screen-pdf-dialog .mat-mdc-dialog-container {
      padding: 0 !important;
    }
    .pdf-dialog-spinner {
      width: 1.75rem;
      height: 1.75rem;
      border: 2.5px solid rgba(255, 255, 255, 0.25);
      border-top-color: #fff;
      border-radius: 50%;
      animation: pdf-dialog-spin 0.8s linear infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      .pdf-dialog-spinner { animation: none; }
    }
    @keyframes pdf-dialog-spin {
      to { transform: rotate(360deg); }
    }
  `],
  encapsulation: ViewEncapsulation.None
})
export class PdfViewerDialog {
  public data: { pdfUrl: string; fileName: string; blogId: number; viewerSettings?: BlogTemplatePdfViewer } =
    inject(MAT_DIALOG_DATA);
  public dialogRef = inject(MatDialogRef<PdfViewerDialog>);
  private readonly blogsApi = inject(BlogsApi);
  private readonly toast = inject(ToastService);

  public viewerSettings: BlogTemplatePdfViewer = this.data.viewerSettings ?? DEFAULT_PDF_VIEWER;
  readonly downloading = signal(false);

  readonly loadState = signal<'loading' | 'loaded' | 'error'>('loading');
  readonly loadPercent = signal(0);
  private retryNonce = signal(0);
  readonly src = () => {
    const nonce = this.retryNonce();
    return nonce ? `${this.data.pdfUrl}${this.data.pdfUrl.includes('?') ? '&' : '?'}retry=${nonce}` : this.data.pdfUrl;
  };

  onLoadingStarts(): void {
    this.loadState.set('loading');
    this.loadPercent.set(0);
  }
  onProgress(percent: number): void {
    this.loadPercent.set(percent);
  }
  onLoaded(): void {
    this.loadState.set('loaded');
  }
  onLoadingFailed(): void {
    this.loadState.set('error');
  }
  retry(): void {
    this.loadState.set('loading');
    this.loadPercent.set(0);
    this.retryNonce.update((n) => n + 1);
  }

  downloadPdf() {
    if (this.downloading()) return;
    this.downloading.set(true);
    this.blogsApi.downloadPdf(this.data.blogId).subscribe({
      next: (blob) => {
        this.downloading.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = this.data.fileName || 'reporte.pdf';
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.downloading.set(false);
        this.toast.error('No se pudo descargar el PDF.');
      },
    });
  }

  close() {
    this.dialogRef.close();
  }
}
