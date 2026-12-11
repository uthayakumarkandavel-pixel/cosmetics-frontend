import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  IsActiveMatchOptions,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import {
  LucideArrowUpRight,
  LucideMenu,
  LucideSearch,
  LucideShoppingBag,
  LucideUserRound,
  LucideX,
} from '@lucide/angular';
import { distinctUntilChanged, fromEvent, map, startWith } from 'rxjs';
import { Category, ExternalCatalogue, StoreSettings } from '../../../core/models/commerce.models';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CartService } from '../../../core/services/cart.service';
import { ProductService } from '../../../core/services/product.service';
import { StorefrontService } from '../../../core/services/storefront.service';

@Component({
  selector: 'app-customer-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    LucideArrowUpRight,
    LucideMenu,
    LucideSearch,
    LucideShoppingBag,
    LucideUserRound,
    LucideX,
  ],
  templateUrl: './customer-layout.html',
  styleUrl: './customer-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerLayout {
  private readonly router = inject(Router);
  private readonly productApi = inject(ProductService);
  private readonly storefrontApi = inject(StorefrontService);
  private readonly injector = inject(Injector);
  private readonly menuToggle = viewChild.required<ElementRef<HTMLButtonElement>>('menuToggle');
  private readonly searchToggle = viewChild.required<ElementRef<HTMLButtonElement>>('searchToggle');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly cart = inject(CartService);
  readonly authState = inject(AuthStateService);
  readonly categories = signal<Category[]>([]);
  readonly externalCatalogues = signal<ExternalCatalogue[]>([]);
  readonly settings = signal<StoreSettings | null>(null);
  readonly menuOpen = signal(false);
  readonly searchOpen = signal(false);
  readonly searchQuery = signal('');
  readonly headerScrolled = signal(false);
  readonly contactUrl = computed(() => {
    const settings = this.settings();
    if (!settings) return null;

    const email = 'contactEmail' in settings && typeof settings.contactEmail === 'string'
      ? settings.contactEmail.trim()
      : '';
    if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(email)) return `mailto:${email}`;

    const whatsapp = settings.whatsappNumber?.replace(/[\s()+-]/g, '');
    if (whatsapp && /^[1-9]\d{6,14}$/.test(whatsapp)) return `https://wa.me/${whatsapp}`;

    const telephone = 'contactPhone' in settings && typeof settings.contactPhone === 'string'
      ? settings.contactPhone.replace(/[\s()-]/g, '')
      : '';
    return /^\+?\d{7,15}$/.test(telephone) ? `tel:${telephone}` : null;
  });
  readonly navigationMatch: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'subset',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
  readonly currentYear = new Date().getFullYear();

  constructor() {
    fromEvent(window, 'scroll', { passive: true })
      .pipe(
        startWith(null),
        map(() => window.scrollY > 8),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((scrolled) => this.headerScrolled.set(scrolled));
    this.productApi.getCategories().subscribe({
      next: (categories) => this.categories.set(categories),
      error: () => this.categories.set([]),
    });
    this.storefrontApi.getExternalCatalogues().subscribe({
      next: (catalogues) => this.externalCatalogues.set(catalogues),
      error: () => this.externalCatalogues.set([]),
    });
    this.storefrontApi
      .getSettings()
      .subscribe({ next: (settings) => this.settings.set(settings), error: () => undefined });
  }

  toggleMenu(): void {
    this.searchOpen.set(false);
    this.menuOpen.update((open) => !open);
  }
  closeHeaderPanels(): void {
    this.menuOpen.set(false);
    this.searchOpen.set(false);
  }
  closeHeaderPanel(event: Event): void {
    if (!this.searchOpen() && !this.menuOpen()) return;
    event.preventDefault();
    const toggle = this.searchOpen() ? this.searchToggle() : this.menuToggle();
    this.closeHeaderPanels();
    toggle.nativeElement.focus();
  }
  toggleSearch(): void {
    this.menuOpen.set(false);
    this.searchOpen.update((open) => !open);
    if (this.searchOpen()) {
      afterNextRender(() => this.searchInput()?.nativeElement.focus(), { injector: this.injector });
    }
  }
  setSearchQuery(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.searchQuery.set(event.target.value);
  }
  submitSearch(): void {
    const search = this.searchQuery().trim();
    if (!search) return;
    void this.router.navigate(['/products'], { queryParams: { search } });
    this.closeHeaderPanels();
  }
}
