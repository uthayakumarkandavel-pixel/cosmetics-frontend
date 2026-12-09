import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, of, Subject, switchMap, tap } from 'rxjs';
import { Category, Product } from '../../../core/models/commerce.models';
import { ProductQuery, ProductService } from '../../../core/services/product.service';
import { ProductCard } from '../../../shared/components/product-card/product-card';

@Component({
  selector: 'app-products',
  imports: [ProductCard],
  templateUrl: './products.html',
  styleUrl: './products.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Products {
  private readonly productService = inject(ProductService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryChanges = new Subject<ProductQuery>();

  readonly categories = signal<Category[]>([]);
  readonly allProducts = signal<Product[]>([]);
  readonly search = signal('');
  readonly category = signal('All');
  readonly subcategory = signal('All');
  readonly concern = signal('');
  readonly maxPrice = signal<number | null>(null);
  readonly sort = signal('featured');
  readonly mobileFiltersOpen = signal(false);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly priceCeiling = signal(0);

  constructor() {
    this.productService.getCategories().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => this.categories.set([]),
    });
    this.queryChanges.pipe(
      debounceTime(250),
      tap(() => { this.loading.set(true); this.loadFailed.set(false); }),
      switchMap((query) => this.productService.getProducts(query).pipe(catchError(() => of(null)))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((products) => {
      if (products) {
        this.allProducts.set(products);
        if (this.maxPrice() === null) this.priceCeiling.update((ceiling) => Math.max(ceiling, ...products.map((product) => product.price)));
      } else this.loadFailed.set(true);
      this.loading.set(false);
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.category.set(params.get('category') || 'All');
      this.search.set(params.get('search') || '');
      this.sort.set(params.get('sort') || 'featured');
      this.concern.set(params.get('concern') || '');
      this.loadProducts();
    });
  }

  filteredProducts(): Product[] { return this.allProducts(); }

  subcategories(): string[] {
    return this.categories().find((category) => category.name === this.category())?.subcategories ?? [];
  }

  setSearch(value: string): void { this.search.set(value); this.loadProducts(); }
  setSort(value: string): void { this.sort.set(value); this.loadProducts(); }
  setMaxPrice(value: number): void { this.maxPrice.set(value); this.loadProducts(); }
  setCategory(category: string): void { this.category.set(category); this.subcategory.set('All'); this.loadProducts(); }
  setSubcategory(subcategory: string): void { this.subcategory.set(subcategory); this.loadProducts(); }
  clearFilters(): void { this.search.set(''); this.category.set('All'); this.subcategory.set('All'); this.concern.set(''); this.maxPrice.set(null); this.sort.set('featured'); this.loadProducts(); }
  retry(): void { this.loadProducts(); }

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
