import { HttpClient, HttpEvent, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '@env/environment';
import { map, Observable } from 'rxjs';
import { BlogApiResponse, BlogMedia, normalizeBlogMedia } from '../models/blog.models';

@Injectable({ providedIn: 'root' })
export class MediaApi {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.NG_APP_URL_AUTH;

  upload(file: File): Observable<HttpEvent<BlogApiResponse<BlogMedia>>> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http
      .post<BlogApiResponse<unknown>>(`${this.apiUrl}/blogs/media`, body, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        map((event) => {
          if (event instanceof HttpResponse && event.body) {
            const body = event.body as BlogApiResponse<unknown>;
            const normalized = body.data ? normalizeBlogMedia(body.data) : null;
            return event.clone({ body: { ...body, data: normalized } });
          }
          return event as HttpEvent<BlogApiResponse<BlogMedia>>;
        }),
      );
  }
}
