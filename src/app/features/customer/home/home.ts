import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { Category, HomepageBanner, Product } from '../../../core/models/commerce.models';
import { ProductService } from '../../../core/services/product.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ProductCard],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly productsApi = inject(ProductService);
  private readonly storefrontApi = inject(StorefrontService);
  readonly apiError = inject(ApiErrorService);
  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly banners = signal<HomepageBanner[]>([]);
  readonly activeSlide = signal(0);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly featured = computed(() => this.products().filter((product) => product.isFeatured));
  readonly newArrivals = computed(() => this.products().filter((product) => product.isNew));
  readonly activeBanner = computed(() => this.banners()[this.activeSlide()] ?? this.banners()[0]);
  readonly featuredCollection = computed(() => this.products().find((product) => product.isFeatured));
  readonly concerns = computed(() => [...new Set(this.products().flatMap((product) => product.concerns))]);

  constructor() {
    this.load();
  }

  retry(): void { this.load(); }

  private load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    forkJoin({
      categories: this.productsApi.getCategories().pipe(catchError(() => { this.loadFailed.set(true); return of([]); })),
      products: this.productsApi.getProducts().pipe(catchError(() => { this.loadFailed.set(true); return of([]); })),
      banners: this.storefrontApi.getBanners().pipe(catchError(() => { this.loadFailed.set(true); return of([]); })),
    }).pipe(finalize(() => this.loading.set(false))).subscribe(({ categories, products, banners }) => {
      this.categories.set(categories);
      this.products.set(products);
      this.banners.set(banners);
    });
  }

  setSlide(index: number): void { if (index >= 0 && index < this.banners().length) this.activeSlide.set(index); }
}
