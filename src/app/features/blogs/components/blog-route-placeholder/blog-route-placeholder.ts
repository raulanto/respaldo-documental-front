import { Component, input } from '@angular/core';

@Component({
  selector: 'app-blog-route-placeholder',
  template: `
    <main>
      <h1>{{ title() }}</h1>
      <p>Esta sección se implementará en los siguientes pasos del módulo de blogs.</p>
    </main>
  `,
})
export class BlogRoutePlaceholder {
  readonly title = input('Blogs');
}
