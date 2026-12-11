import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { CartItem, StoreSettings } from '../../../core/models/commerce.models';
import { LucideMinus, LucidePlus, LucideTrash } from '@lucide/angular';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { Observable } from 'rxjs';

import { ImageFallback } from '../../../shared/directives/image-fallback';

@Component({
  selector: 'app-cart',
  imports: [ImageFallback, RouterLink, LucideMinus, LucidePlus, LucideTrash],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cart {
  readonly cart = inject(CartService);
  private readonly storefrontApi = inject(StorefrontService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly apiError = inject(ApiErrorService);
  readonly settings = signal<StoreSettings | null>(null);
  readonly updateError = signal<string | null>(null);

  constructor() {
    this.storefrontApi
      .getSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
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

  changeQuantity(item: CartItem, amount: number): void {
    this.updateBag(
      this.cart.changeQuantity(item.product.id, item.variant.id, item.quantity + amount),
    );
  }

  remove(item: CartItem): void {
    this.updateBag(this.cart.remove(item.product.id, item.variant.id));
  }

  private updateBag(request: Observable<unknown>): void {
    this.updateError.set(null);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => this.updateError.set(this.apiError.message() ?? 'Unable to update your bag.'),
    });
  }
}
