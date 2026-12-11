import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideStar } from '@lucide/angular';
import { CartService } from '../../../core/services/cart.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { Product } from '../../../core/models/commerce.models';

import { ImageFallback } from '../../directives/image-fallback';

@Component({
  selector: 'app-product-card',
  imports: [ImageFallback, RouterLink, LucideStar],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly cart = inject(CartService);
  readonly authState = inject(AuthStateService);
  readonly singleVariant = computed(() => {
    const variants = this.product().variants;
    return variants.length === 1 && variants[0].available ? variants[0] : undefined;
  });
  readonly available = computed(
    () => this.product().stock > 0 && this.product().variants.some((variant) => variant.available),
  );

  addToBag(): void {
    const product = this.product();
    const variant = this.singleVariant();
    if (this.authState.isAuthenticated() && variant && this.available() && !this.cart.loading()) {
      this.cart.add(product, variant).subscribe({ error: () => undefined });
    }
  }

  discount(product: Product): number {
    return product.originalPrice
      ? Math.round((1 - product.price / product.originalPrice) * 100)
      : 0;
  }
}
