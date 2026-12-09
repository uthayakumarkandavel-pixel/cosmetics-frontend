import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Category, ExternalCatalogue, StoreSettings } from '../../../core/models/commerce.models';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CartService } from '../../../core/services/cart.service';
import { ProductService } from '../../../core/services/product.service';
import { StorefrontService } from '../../../core/services/storefront.service';

@Component({
  selector: 'app-customer-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  templateUrl: './customer-layout.html',
  styleUrls: ['./customer-layout.scss', './customer-layout-api.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerLayout {
  private readonly router = inject(Router);
  private readonly productApi = inject(ProductService);
  private readonly storefrontApi = inject(StorefrontService);
  readonly cart = inject(CartService);
  readonly authState = inject(AuthStateService);
  readonly apiError = inject(ApiErrorService);
  readonly categories = signal<Category[]>([]);
  readonly externalCatalogues = signal<ExternalCatalogue[]>([]);
  readonly settings = signal<StoreSettings | null>(null);
  readonly menuOpen = signal(false);
  readonly searchOpen = signal(false);
  readonly searchQuery = signal('');

  constructor() {
    this.productApi.getCategories().subscribe({ next: (categories) => this.categories.set(categories), error: () => this.categories.set([]) });
    this.storefrontApi.getExternalCatalogues().subscribe({ next: (catalogues) => this.externalCatalogues.set(catalogues), error: () => this.externalCatalogues.set([]) });
    this.storefrontApi.getSettings().subscribe({ next: (settings) => this.settings.set(settings), error: () => undefined });
  }

  toggleMenu(): void { this.menuOpen.update((open) => !open); }
  closeMenu(): void { this.menuOpen.set(false); }
  submitSearch(): void {
    const search = this.searchQuery().trim();
    if (!search) return;
    this.apiError.clear();
    void this.router.navigate(['/products'], { queryParams: { search } });
    this.searchOpen.set(false);
  }
}
