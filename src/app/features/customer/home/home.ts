import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { forkJoin, fromEvent, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import {
  Category,
  Concern,
  ExternalCatalogue,
  HomepageBanner,
  Product,
  StoreSettings,
} from '../../../core/models/commerce.models';
import { ProductService } from '../../../core/services/product.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { ProductCard } from '../../../shared/components/product-card/product-card';

import { ImageFallback } from '../../../shared/directives/image-fallback';

@Component({
  selector: 'app-home',
  imports: [ImageFallback, RouterLink, ProductCard, LucideChevronLeft, LucideChevronRight],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  private readonly destroyRef = inject(DestroyRef);
  private readonly productsApi = inject(ProductService);
  private readonly storefrontApi = inject(StorefrontService);
  readonly apiError = inject(ApiErrorService);
  readonly categories = signal<Category[]>([]);
  readonly concerns = signal<Concern[]>([]);
  readonly concernsFailed = signal(false);
  readonly externalCatalogues = signal<ExternalCatalogue[]>([]);
  readonly products = signal<Product[]>([]);
  readonly banners = signal<HomepageBanner[]>([]);
  readonly activeSlide = signal(0);
  private readonly featuredPromotion = signal<StoreSettings['featuredPromotion']>(null);
  private readonly hovered = signal(false);
  private readonly focused = signal(false);
  private readonly reducedMotion = signal(false);
  readonly autoplayPaused = computed(
    () => this.hovered() || this.focused() || this.reducedMotion(),
  );
  readonly slideNumber = computed(() => String(this.activeSlide() + 1).padStart(2, '0'));
  readonly slideTotal = computed(() => String(this.banners().length).padStart(2, '0'));
  private swipe: { id: number; x: number; y: number } | undefined;
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly featured = computed(() => this.products().filter((product) => product.isFeatured));
  readonly newArrivals = computed(() => this.products().filter((product) => product.isNew));
  readonly featuredCollection = computed(() =>
    this.products().find((product) => product.isFeatured),
  );
  readonly featuredCollectionImage = computed(() => {
    const product = this.featuredCollection();
    const promotion = this.featuredPromotion();
    return promotion && promotion.productSlug === product?.slug ? promotion.image : product?.image;
  });

  constructor() {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion.set(motion.matches);
    fromEvent<MediaQueryListEvent>(motion, 'change')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.reducedMotion.set(event.matches));
    this.load();
    this.loadConcerns();
    this.storefrontApi
      .getSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ featuredPromotion }) => this.featuredPromotion.set(featuredPromotion),
        error: () => this.featuredPromotion.set(null),
      });
  }

  private loadConcerns(): void {
    this.concernsFailed.set(false);
    this.productsApi
      .getConcerns()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (concerns) => this.concerns.set(concerns),
        error: () => this.concernsFailed.set(true),
      });
  }

  retry(): void {
    if (!this.loading()) {
      this.load();
      if (this.concernsFailed()) this.loadConcerns();
    }
  }

  private load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    forkJoin({
      categories: this.productsApi.getCategories().pipe(
        catchError(() => {
          this.loadFailed.set(true);
          return of([]);
        }),
      ),
      products: this.productsApi.getProducts().pipe(
        catchError(() => {
          this.loadFailed.set(true);
          return of([]);
        }),
      ),
      banners: this.storefrontApi.getBanners().pipe(
        catchError(() => {
          this.loadFailed.set(true);
          return of([]);
        }),
      ),
      catalogues: this.storefrontApi.getExternalCatalogues().pipe(
        catchError(() => {
          this.loadFailed.set(true);
          return of([]);
        }),
      ),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe(({ categories, products, banners, catalogues }) => {
        this.categories.set(categories);
        this.products.set(products);
        this.activeSlide.set(0);
        this.banners.set(banners.filter((banner) => banner.title?.trim()));
        this.externalCatalogues.set(catalogues);
      });
  }

  positionHeroImage(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    image.classList.toggle('hero__image--portrait', image.naturalHeight > image.naturalWidth);
  }

  onProgressComplete(index: number): void {
    if (index === this.activeSlide() && !this.reducedMotion()) this.nextSlide();
  }

  private setSlide(index: number): void {
    if (index >= 0 && index < this.banners().length) this.activeSlide.set(index);
  }
  previousSlide(): void {
    this.stepSlide(-1);
  }
  nextSlide(): void {
    this.stepSlide(1);
  }

  private stepSlide(step: number): void {
    const count = this.banners().length;
    if (count > 1) this.setSlide((this.activeSlide() + step + count) % count);
  }

  onHeroHover(event: PointerEvent, hovered: boolean): void {
    if (event.pointerType === 'mouse') this.hovered.set(hovered);
  }

  onHeroFocus(event: FocusEvent, focused: boolean): void {
    const target = focused ? event.target : event.relatedTarget;
    this.focused.set(
      target instanceof Element &&
        (event.currentTarget as HTMLElement).contains(target) &&
        target.matches(':focus-visible'),
    );
  }

  startSwipe(event: PointerEvent): void {
    if (event.pointerType !== 'touch' || !event.isPrimary || this.banners().length < 2) return;
    this.swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  endSwipe(event: PointerEvent): void {
    const start = this.swipe;
    if (start?.id !== event.pointerId) return;
    this.cancelSwipe();
    const horizontal = event.clientX - start.x;
    const vertical = event.clientY - start.y;
    if (Math.abs(horizontal) >= 45 && Math.abs(horizontal) > Math.abs(vertical)) {
      this.stepSlide(horizontal < 0 ? 1 : -1);
    }
  }

  cancelSwipe(): void {
    this.swipe = undefined;
  }
}
