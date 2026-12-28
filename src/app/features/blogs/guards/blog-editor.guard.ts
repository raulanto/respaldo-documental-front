import { CanDeactivateFn } from '@angular/router';

export interface BlogEditorCanDeactivate {
  canDeactivate(): boolean;
}

export const blogEditorCanDeactivate: CanDeactivateFn<BlogEditorCanDeactivate> = (component) =>
  component.canDeactivate();
