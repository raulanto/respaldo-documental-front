import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  PLATFORM_ID,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { basicSetup } from 'codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { Compartment, EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { AppButtonComponent } from '@shared/ui';
import { BLOG_LIST_STYLES, type BlogListStyle } from '../list-style-markdown.extension/list-style-markdown.extension';
import type { BlogMedia } from '@/features/blogs/models/blog.models';
import { getBlogMediaFiles, MediaUploaderComponent } from '../media-uploader/media-uploader';
import type { BlogMediaUploadResult } from '../media-uploader/media-uploader';
import type { EditorScrollPosition } from './markdown-scroll-sync';

type ToolbarActionId =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bold'
  | 'italic'
  | 'align-left'
  | 'align-center'
  | 'align-right'
  | 'align-justify'
  | 'page-break'
  | 'list'
  | 'quote'
  | 'table'
  | 'code'
  | 'link'
  | 'image'
  | 'video'
  | 'mermaid'
  | 'formula';

interface ToolbarAction {
  id: ToolbarActionId;
  label: string;
  icon: string;
}

const valueAccessor = {
  provide: NG_VALUE_ACCESSOR,
  useExisting: forwardRef(() => MarkdownEditorComponent),
  multi: true,
};

@Component({
  selector: 'app-markdown-editor',
  imports: [AppButtonComponent, MediaUploaderComponent],
  providers: [valueAccessor],
  templateUrl: './markdown-editor.html',
  styleUrl: './markdown-editor.scss',
  host: {
    '(document:click)': 'closeListMenuOnOutsideClick($event)',
    '(document:keydown.escape)': 'listMenuOpen.set(false)',
  },
})
export class MarkdownEditorComponent implements ControlValueAccessor, AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly editorHost = viewChild.required<ElementRef<HTMLDivElement>>('editorHost');
  private readonly mediaUploader = viewChild(MediaUploaderComponent);
  private readonly editableCompartment = new Compartment();

  readonly label = input('Contenido Markdown');
  readonly disabled = input(false);
  readonly mediaUploaded = output<BlogMedia>();
  readonly scrollChange = output<void>();
  readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());
  private readonly cvaDisabled = signal(false);
  private editorView: EditorView | null = null;
  private currentValue = '';
  private writingValue = false;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private readonly reportEditorScroll = (): void => this.scrollChange.emit();

  readonly toolbarActions: readonly ToolbarAction[] = [
    { id: 'h1', label: 'Encabezado nivel 1', icon: 'title' },
    { id: 'h2', label: 'Encabezado nivel 2', icon: 'looks_two' },
    { id: 'h3', label: 'Encabezado nivel 3', icon: 'looks_3' },
    { id: 'bold', label: 'Negrita', icon: 'format_bold' },
    { id: 'italic', label: 'Cursiva', icon: 'format_italic' },
    { id: 'align-left', label: 'Alinear a la izquierda', icon: 'format_align_left' },
    { id: 'align-center', label: 'Centrar texto', icon: 'format_align_center' },
    { id: 'align-right', label: 'Alinear a la derecha', icon: 'format_align_right' },
    { id: 'align-justify', label: 'Justificar texto', icon: 'format_align_justify' },
    { id: 'page-break', label: 'Insertar salto de página', icon: 'insert_page_break' },
    { id: 'list', label: 'Lista (elige el estilo)', icon: 'format_list_bulleted' },
    { id: 'quote', label: 'Cita', icon: 'format_quote' },
    { id: 'table', label: 'Tabla', icon: 'table_chart' },
    { id: 'code', label: 'Bloque de código', icon: 'code' },
    { id: 'link', label: 'Enlace', icon: 'link' },
    { id: 'image', label: 'Imagen', icon: 'image' },
    { id: 'video', label: 'Video', icon: 'videocam' },
    { id: 'mermaid', label: 'Diagrama Mermaid', icon: 'account_tree' },
    { id: 'formula', label: 'Fórmula KaTeX', icon: 'functions' },
  ];

  /** Desplegable del botón Lista: viñetas y numeraciones (números, letras, romanos…). */
  readonly listMenuOpen = signal(false);
  readonly bulletListStyles = BLOG_LIST_STYLES.filter((style) => !style.ordered);
  readonly orderedListStyles = BLOG_LIST_STYLES.filter((style) => style.ordered);
  private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      this.isDisabled();
      this.updateEditableState();
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.editorView = new EditorView({
      parent: this.editorHost().nativeElement,
      state: EditorState.create({
        doc: this.currentValue,
        extensions: [
          basicSetup,
          markdown(),
          this.editableCompartment.of(EditorView.editable.of(!this.isDisabled())),
          EditorView.contentAttributes.of({
            role: 'textbox',
            'aria-label': this.label(),
            'aria-multiline': 'true',
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              this.currentValue = update.state.doc.toString();
              if (!this.writingValue) this.onChange(this.currentValue);
            }
            if (update.focusChanged && !update.view.hasFocus) this.onTouched();
          }),
          EditorView.domEventHandlers({
            paste: (event) => this.handlePaste(event),
            drop: (event, view) => this.handleDrop(event, view),
          }),
          EditorView.theme({
            '&': {
              height: 'var(--markdown-editor-height, auto)',
              minHeight: 'var(--markdown-editor-min-height, 18rem)',
              color: 'var(--mat-sys-on-surface)',
              backgroundColor: 'var(--mat-sys-surface)',
            },
            '.cm-content': {
              minHeight: 'var(--markdown-editor-min-height, 18rem)',
              padding: '1rem',
              caretColor: 'var(--mat-sys-primary)',
              fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
            },
            '.cm-scroller': {
              maxHeight: 'var(--markdown-editor-max-height, 65vh)',
              overflow: 'auto',
            },
            '.cm-gutters': {
              color: 'var(--mat-sys-on-surface-variant)',
              backgroundColor: 'var(--mat-sys-surface-container-low)',
              border: '0',
            },
            '&.cm-focused': {
              outline: '2px solid var(--mat-sys-primary)',
              outlineOffset: '-2px',
            },
          }),
        ],
      }),
    });
    this.editorView.scrollDOM.addEventListener('scroll', this.reportEditorScroll, {
      passive: true,
    });

    this.updateEditableState();
  }

  ngOnDestroy(): void {
    this.editorView?.scrollDOM.removeEventListener('scroll', this.reportEditorScroll);
    this.editorView?.destroy();
    this.editorView = null;
  }

  writeValue(value: unknown): void {
    this.currentValue = typeof value === 'string' ? value : '';
    const view = this.editorView;
    if (!view || view.state.doc.toString() === this.currentValue) return;

    this.writingValue = true;
    try {
      view.dispatch({
        changes: {
          from: 0,
          to: view.state.doc.length,
          insert: this.currentValue,
        },
      });
    } finally {
      this.writingValue = false;
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  /** Línea visible arriba del editor, para alinear la vista previa con el mismo contenido. */
  getScrollPosition(): EditorScrollPosition | null {
    const view = this.editorView;
    if (!view) return null;

    const { scrollTop, scrollHeight, clientHeight } = view.scrollDOM;
    const maximumScroll = Math.max(0, scrollHeight - clientHeight);
    return {
      line: this.lineAtScrollTop(view, scrollTop),
      lastTopLine: this.lineAtScrollTop(view, maximumScroll),
    };
  }

  private lineAtScrollTop(view: EditorView, scrollTop: number): number {
    const height = Math.max(0, scrollTop - view.documentPadding.top);
    const block = view.lineBlockAtHeight(height);
    const offset = block.height > 0 ? (height - block.top) / block.height : 0;
    return view.state.doc.lineAt(block.from).number + Math.min(Math.max(offset, 0), 1);
  }

  applyToolbarAction(action: ToolbarActionId): void {
    const view = this.editorView;
    if (!view || this.isDisabled()) return;

    switch (action) {
      case 'h1':
      case 'h2':
      case 'h3':
        this.setHeading(action === 'h1' ? 1 : action === 'h2' ? 2 : 3);
        break;
      case 'bold':
        this.wrapSelection('**', '**', 'texto');
        break;
      case 'italic':
        this.wrapSelection('*', '*', 'texto');
        break;
      case 'align-left':
        this.wrapBlockSelection('left', 'Texto alineado a la izquierda');
        break;
      case 'align-center':
        this.wrapBlockSelection('center', 'Texto centrado');
        break;
      case 'align-right':
        this.wrapBlockSelection('right', 'Texto alineado a la derecha');
        break;
      case 'align-justify':
        this.wrapBlockSelection('justify', 'Texto justificado');
        break;
      case 'page-break':
        this.insertPageBreak();
        break;
      case 'list':
        this.applyListStyle(BLOG_LIST_STYLES[0]);
        break;
      case 'quote':
        this.prefixSelectedLines('> ');
        break;
      case 'table':
        this.insertTemplate(
          '| Encabezado | Encabezado |\n| --- | --- |\n| Contenido | Contenido |',
          2,
        );
        break;
      case 'code':
        this.wrapSelection('```\n', '\n```', 'código');
        break;
      case 'link':
        this.insertLink();
        break;
      case 'image':
        this.insertUrlTemplate('![alt](', ')', 'url');
        break;
      case 'video':
        this.insertUrlTemplate('::video[', ']', 'url');
        break;
      case 'mermaid':
        this.insertTemplate('```mermaid\nflowchart TD\n  A[Inicio] --> B[Fin]\n```', 24);
        break;
      case 'formula':
        this.insertTemplate('$$\nfórmula\n$$', 3);
        break;
    }
  }

  handleUploadedMedia(result: BlogMediaUploadResult): void {
    this.insertTextAtSelection(result.markdown);
    this.mediaUploaded.emit(result.media);
  }

  private updateEditableState(): void {
    const view = this.editorView;
    if (!view) return;

    view.dispatch({
      effects: this.editableCompartment.reconfigure(EditorView.editable.of(!this.isDisabled())),
    });
  }

  private handlePaste(event: ClipboardEvent): boolean {
    const files = getBlogMediaFiles(event.clipboardData);
    if (files.length === 0) return false;

    event.preventDefault();
    this.mediaUploader()?.uploadFiles(files);
    return true;
  }

  private handleDrop(event: DragEvent, view: EditorView): boolean {
    const files = getBlogMediaFiles(event.dataTransfer);
    if (files.length === 0) return false;

    event.preventDefault();
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (position !== null) {
      view.dispatch({ selection: EditorSelection.cursor(position) });
    }
    this.mediaUploader()?.uploadFiles(files);
    return true;
  }

  private setHeading(level: 1 | 2 | 3): void {
    const view = this.editorView;
    if (!view) return;

    const line = view.state.doc.lineAt(view.state.selection.main.head);
    const text = line.text.replace(/^#{1,6}\s+/, '');
    const prefix = `${'#'.repeat(level)} `;
    view.dispatch({
      changes: { from: line.from, to: line.to, insert: `${prefix}${text}` },
      selection: EditorSelection.cursor(line.from + prefix.length),
    });
    view.focus();
  }

  private wrapSelection(prefix: string, suffix: string, placeholder: string): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const selected = view.state.doc.sliceString(from, to) || placeholder;
    const selectionStart = from + prefix.length;
    view.dispatch({
      changes: { from, to, insert: `${prefix}${selected}${suffix}` },
      selection: EditorSelection.range(selectionStart, selectionStart + selected.length),
    });
    view.focus();
  }

  private prefixSelectedLines(prefix: string): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const firstLine = view.state.doc.lineAt(from);
    const lastPosition = to > from && view.state.doc.lineAt(to).from === to ? to - 1 : to;
    const lastLine = view.state.doc.lineAt(lastPosition);
    const selectedLines = view.state.doc.sliceString(firstLine.from, lastLine.to);
    const replacement = selectedLines
      .split('\n')
      .map((line) => `${prefix}${line}`)
      .join('\n');

    view.dispatch({
      changes: { from: firstLine.from, to: lastLine.to, insert: replacement },
      selection: EditorSelection.range(firstLine.from, firstLine.from + replacement.length),
    });
    view.focus();
  }

  toggleListMenu(): void {
    if (this.isDisabled()) return;
    this.listMenuOpen.update((open) => !open);
  }

  chooseListStyle(style: BlogListStyle): void {
    this.listMenuOpen.set(false);
    this.applyListStyle(style);
  }

  /** Cierra el desplegable al hacer clic fuera de él (el botón y el panel están dentro del contenedor). */
  closeListMenuOnOutsideClick(event: MouseEvent): void {
    if (!this.listMenuOpen()) return;
    const target = event.target;
    const container = this.hostElement.nativeElement.querySelector('.markdown-editor__list-menu');
    if (target instanceof Node && container?.contains(target)) return;
    this.listMenuOpen.set(false);
  }

  /**
   * Convierte las líneas seleccionadas en una lista con el estilo elegido. Quita viñetas o números
   * previos; los estilos que no son nativos de Markdown se envuelven en `:::lista-<estilo> … :::`.
   */
  applyListStyle(style: BlogListStyle): void {
    const view = this.editorView;
    if (!view || this.isDisabled()) return;

    const { from, to } = view.state.selection.main;
    const firstLine = view.state.doc.lineAt(from);
    const lastPosition = to > from && view.state.doc.lineAt(to).from === to ? to - 1 : to;
    const lastLine = view.state.doc.lineAt(lastPosition);
    const selected = from === to && firstLine.text.trim() === '' ? '' : view.state.doc.sliceString(firstLine.from, lastLine.to);

    const items = (selected ? selected.split('\n') : ['Elemento', 'Elemento', 'Elemento'])
      .map((line) => line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trimEnd())
      .filter((line, index, all) => line !== '' || all.length === 1);
    const listBody = items
      .map((item, index) => `${style.ordered ? `${index + 1}.` : '-'} ${item}`)
      .join('\n');
    const replacement = style.native ? listBody : `:::lista-${style.key}\n${listBody}\n:::`;
    const bodyStart = firstLine.from + (style.native ? 0 : `:::lista-${style.key}\n`.length);

    view.dispatch({
      changes: { from: firstLine.from, to: lastLine.to, insert: replacement },
      selection: EditorSelection.range(bodyStart, bodyStart + listBody.length),
    });
    view.focus();
  }

  private wrapBlockSelection(
    alignment: 'left' | 'center' | 'right' | 'justify',
    placeholder: string,
  ): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const firstLine = view.state.doc.lineAt(from);
    const lastPosition = to > from && view.state.doc.lineAt(to).from === to ? to - 1 : to;
    const lastLine = view.state.doc.lineAt(lastPosition);
    const selected = view.state.doc.sliceString(firstLine.from, lastLine.to) || placeholder;
    const directive = `:::${alignment}`;
    const replacement = `${directive}\n${selected}\n:::`;
    const selectionStart = firstLine.from + directive.length + 1;

    view.dispatch({
      changes: { from: firstLine.from, to: lastLine.to, insert: replacement },
      selection: EditorSelection.range(selectionStart, selectionStart + selected.length),
    });
    view.focus();
  }

  private insertPageBreak(): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const before = view.state.doc.sliceString(0, from);
    const after = view.state.doc.sliceString(to);
    const prefix = !before
      ? ''
      : before.endsWith('\n\n')
        ? ''
        : before.endsWith('\n')
          ? '\n'
          : '\n\n';
    const suffix = !after
      ? ''
      : after.startsWith('\n\n')
        ? ''
        : after.startsWith('\n')
          ? '\n'
          : '\n\n';
    const marker = ':::pagebreak';

    view.dispatch({
      changes: { from, to, insert: `${prefix}${marker}${suffix}` },
      selection: EditorSelection.cursor(from + prefix.length + marker.length),
    });
    view.focus();
  }

  private insertLink(): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const text = view.state.doc.sliceString(from, to) || 'texto';
    const urlStart = from + text.length + 3;
    view.dispatch({
      changes: { from, to, insert: `[${text}](url)` },
      selection: EditorSelection.range(urlStart, urlStart + 3),
    });
    view.focus();
  }

  private insertUrlTemplate(prefix: string, suffix: string, placeholder: string): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    const value = `${prefix}${placeholder}${suffix}`;
    const placeholderStart = from + prefix.length;
    view.dispatch({
      changes: { from, to, insert: value },
      selection: EditorSelection.range(placeholderStart, placeholderStart + placeholder.length),
    });
    view.focus();
  }

  private insertTemplate(template: string, selectionOffset: number): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: template },
      selection: EditorSelection.cursor(from + selectionOffset),
    });
    view.focus();
  }

  private insertTextAtSelection(text: string): void {
    const view = this.editorView;
    if (!view) return;

    const { from, to } = view.state.selection.main;
    view.dispatch({
      changes: { from, to, insert: text },
      selection: EditorSelection.cursor(from + text.length),
    });
    view.focus();
  }
}
