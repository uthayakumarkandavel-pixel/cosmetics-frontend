import { computed, Directive, input, linkedSignal } from '@angular/core';
import { API_BASE_URL } from '../../core/config/api.config';

@Directive({
  selector: 'img[appImageFallback]',
  host: {
    '[attr.src]': 'source()',
    '[attr.data-image-state]': 'state()',
    '(load)': 'onLoad()',
    '(error)': 'onError()',
  },
})
export class ImageFallback {
  readonly appImageFallback = input<string | null | undefined>();
  private readonly requestedSource = computed(() => {
    const url = this.appImageFallback()?.trim();
    return url?.startsWith('/')
      ? new URL(url, new URL(API_BASE_URL, window.location.origin)).href
      : url || null;
  });
  protected readonly state = linkedSignal<'loading' | 'ready' | 'unavailable'>(() =>
    this.requestedSource() ? 'loading' : 'unavailable',
  );
  protected readonly source = computed(() =>
    this.state() === 'unavailable' ? null : this.requestedSource(),
  );

  protected onLoad(): void {
    if (this.state() === 'loading') this.state.set('ready');
  }

  protected onError(): void {
    this.state.set('unavailable');
  }
}
