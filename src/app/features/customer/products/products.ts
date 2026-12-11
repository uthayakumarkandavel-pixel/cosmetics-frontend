import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, pairwise, startWith, Subject, switchMap, tap, timer } from 'rxjs';
import { LucideChevronDown, LucideSearch } from '@lucide/angular';
import { Category, Concern, Product } from '../../../core/models/commerce.models';
import { ProductQuery, ProductService } from '../../../core/services/product.service';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-products',
  imports: [ProductCard, LucideChevronDown, LucideSearch],
  templateUrl: './products.html',
  styleUrl: './products.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Products {
  private readonly productService = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryChanges = new Subject<ProductQuery>();

  readonly categories = signal<Category[]>([]);
  readonly concerns = signal<Concern[]>([]);
  readonly concernsFailed = signal(false);
  readonly allProducts = signal<Product[]>([]);
  readonly search = signal('');
  readonly category = signal('All');
  readonly selectedCategory = computed(() =>
    this.categories().find((item) => item.name === this.category()),
  );
  readonly subcategory = signal('All');
  readonly concern = signal('');
  readonly selectedConcern = computed(() => {
    const filter = this.concern();
    return (
      this.concerns().find((item) => item.slug === filter) ??
      this.concerns().find((item) => item.name === filter)
    );
  });
  readonly maxPrice = signal<number | null>(null);
  readonly sort = signal('featured');
  readonly inStockOnly = signal(false);
  readonly filteredProducts = computed(() =>
    this.inStockOnly()
      ? this.allProducts().filter(
          (product) => product.stock > 0 && product.variants.some((variant) => variant.available),
        )
      : this.allProducts(),
  );
  readonly draftMaxPrice = signal(0);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly priceCeiling = signal(0);
  readonly skeletonCards = [0, 1, 2, 3, 4, 5];

  constructor() {
    this.loadConcerns();
    this.productService
      .getCategories()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categories) => this.categories.set(categories),
        error: () => this.categories.set([]),
      });
    this.queryChanges
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.loadFailed.set(false);
        }),
        switchMap((query) =>
          timer(250).pipe(
            switchMap(() => this.productService.getProducts(query)),
            catchError(() => of(null)),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((products) => {
        if (products) {
          this.allProducts.set(products);
          if (this.maxPrice() === null)
            this.priceCeiling.update((ceiling) =>
              Math.max(ceiling, ...products.map((product) => product.price)),
            );
        } else this.loadFailed.set(true);
        this.loading.set(false);
      });
    this.route.queryParamMap
      .pipe(startWith(convertToParamMap({})), pairwise(), takeUntilDestroyed(this.destroyRef))
      .subscribe(([previous, params]) => {
        if (previous.get('category') !== params.get('category')) {
          this.category.set(params.get('category') || 'All');
          this.subcategory.set('All');
        }
        if (previous.get('search') !== params.get('search'))
          this.search.set(params.get('search') || '');
        if (previous.get('sort') !== params.get('sort'))
          this.sort.set(params.get('sort') || 'featured');
        this.concern.set(params.get('concern') || '');
        this.loadProducts();
      });
  }

  loadConcerns(): void {
    this.concernsFailed.set(false);
    this.productService
      .getConcerns()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (concerns) => this.concerns.set(concerns),
        error: () => this.concernsFailed.set(true),
      });
  }

  setConcern(slug: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { concern: slug || null },
      queryParamsHandling: 'merge',
    });
  }

  subcategories(): string[] {
    return this.selectedCategory()?.subcategories ?? [];
  }

  setSearch(value: string): void {
    this.search.set(value);
    this.loadProducts();
  }
  setSort(value: string): void {
    this.sort.set(value);
    this.loadProducts();
  }
  setMaxPrice(value: number | null): void {
    this.maxPrice.set(value);
    this.loadProducts();
  }
  onSearchInput(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.setSearch(event.target.value);
  }
  onSortChange(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.setSort(event.target.value);
  }
  setCategory(category: string): void {
    this.category.set(category);
    this.subcategory.set('All');
    this.loadProducts();
  }
  setSubcategory(subcategory: string): void {
    this.subcategory.set(subcategory);
    this.loadProducts();
  }
  clearFilters(): void {
    this.search.set('');
    this.category.set('All');
    this.subcategory.set('All');
    this.maxPrice.set(null);
    this.sort.set('featured');
    this.inStockOnly.set(false);
    const params = this.route.snapshot.queryParamMap;
    if (['category', 'concern', 'search', 'sort'].some((key) => params.has(key))) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { category: null, concern: null, search: null, sort: null },
        queryParamsHandling: 'merge',
      });
    } else {
      this.loadProducts();
    }
  }
  retry(): void {
    this.loadProducts();
  }

  private loadProducts(): void {
    this.queryChanges.next({
      category: this.category(),
      subcategory: this.subcategory(),
      concern: this.concern(),
      search: this.search(),
      maxPrice: this.maxPrice(),
      sort: this.sort(),
    });
  }
}
