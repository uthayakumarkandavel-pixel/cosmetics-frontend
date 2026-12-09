import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { StoreSettings } from '../../../core/models/commerce.models';
import { signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { ApiErrorService } from '../../../core/services/api-error.service';

@Component({ selector: 'app-cart', imports: [RouterLink], templateUrl: './cart.html', styleUrl: './cart.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class Cart {
  readonly cart = inject(CartService);
  private readonly storefrontApi = inject(StorefrontService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly apiError = inject(ApiErrorService);
  readonly settings = signal<StoreSettings | null>(null);

  constructor() {
    this.storefrontApi.getSettings().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (settings) => this.settings.set(settings),
      error: () => undefined,
    });
  }

  deliveryChargeForTotal(total: number): number {
    const settings = this.settings();
    return !settings || total >= settings.freeDeliveryMinimum ? 0 : settings.deliveryCharge;
  }

  retry(): void {
    this.apiError.clear();
    this.cart.refresh().subscribe({ error: () => undefined });
  }
}
