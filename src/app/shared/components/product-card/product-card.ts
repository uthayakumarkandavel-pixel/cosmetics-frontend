import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { Product } from '../../../core/models/commerce.models';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly cart = inject(CartService);

  addToBag(): void {
    const product = this.product();
    const variant = product.variants.find((item) => item.available);
    if (variant) this.cart.add(product, variant).subscribe({ error: () => undefined });
  }

  discount(product: Product): number {
    return product.originalPrice
      ? Math.round((1 - product.price / product.originalPrice) * 100)
      : 0;
  }
}
