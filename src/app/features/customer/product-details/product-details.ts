import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, map, of, switchMap } from 'rxjs';
import { LucideArrowLeft, LucideMinus, LucidePlus, LucideStar } from '@lucide/angular';
import { ProductService } from '../../../core/services/product.service';
import { CartService } from '../../../core/services/cart.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { Product, ProductVariant } from '../../../core/models/commerce.models';
import { ProductCard } from '../../../shared/components/product-card/product-card';

import { ImageFallback } from '../../../shared/directives/image-fallback';

@Component({
  selector: 'app-product-details',
  imports: [
    ImageFallback,
    RouterLink,
    ProductCard,
    LucideArrowLeft,
    LucideMinus,
    LucidePlus,
    LucideStar,
  ],
  templateUrl: './product-details.html',
  styleUrl: './product-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetails {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly productService = inject(ProductService);
  readonly cart = inject(CartService);
  readonly authState = inject(AuthStateService);
  readonly product = signal<Product | undefined>(undefined);
  readonly selectedVariant = signal<ProductVariant | undefined>(undefined);
  readonly quantity = signal(1);
  readonly activeImage = signal(0);
  readonly related = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);

  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.loading.set(true);
          this.loadFailed.set(false);
          return this.productService.getProduct(params.get('slug') ?? '').pipe(
            switchMap((product) =>
              product
                ? this.productService.getProducts({ category: product.category }).pipe(
                    map((products) => ({
                      product,
                      related: products.filter((item) => item.id !== product.id).slice(0, 4),
                    })),
                    catchError(() => of({ product, related: [] as Product[] })),
                  )
                : of({ product: undefined, related: [] as Product[] }),
            ),
            catchError(() => {
              this.loadFailed.set(true);
              return of({ product: undefined, related: [] as Product[] });
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ product, related }) => {
        this.product.set(product);
        const variants = product?.variants ?? [];
        this.selectedVariant.set(
          variants.length === 1 && variants[0].available ? variants[0] : undefined,
        );
        this.quantity.set(1);
        this.activeImage.set(0);
        this.related.set(related);
      });
  }

  selectVariant(variant: ProductVariant): void {
    if (this.authState.isAuthenticated() && variant.available) this.selectedVariant.set(variant);
  }

  changeQuantity(amount: number): void {
    if (!this.authState.isAuthenticated()) return;
    const stock = this.product()?.stock ?? 1;
    this.quantity.update((value) => Math.max(1, Math.min(stock, value + amount)));
  }

  addToCart(buyNow = false): void {
    const product = this.product();
    const variant = this.selectedVariant();
    if (!this.authState.isAuthenticated() || !product?.stock || !variant || this.cart.loading()) return;
    this.cart
      .add(product, variant, this.quantity())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (buyNow) void this.router.navigate(['/checkout']);
        },
        error: () => undefined,
      });
  }
}
