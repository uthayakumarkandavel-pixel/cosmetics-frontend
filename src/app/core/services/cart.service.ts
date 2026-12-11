import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  concatMap,
  defer,
  finalize,
  map,
  tap,
  throwError,
} from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  ApiResponse,
  CartItem,
  CartSnapshot,
  Product,
  ProductVariant,
} from '../models/commerce.models';
import { AuthStateService } from './auth-state.service';
import { NotificationService } from './notification.service';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthStateService);
  private readonly notifications = inject(NotificationService);
  private readonly snapshot = signal<{ version: number; cart: CartSnapshot } | null>(null);
  private readonly currentCart = computed(() => {
    const snapshot = this.snapshot();
    return snapshot?.version === this.auth.sessionVersion() ? snapshot.cart : null;
  });
  private readonly pending = signal(0);
  private readonly refreshFailedSignal = signal(false);
  private readonly requests = new Subject<Observable<unknown>>();

  readonly items = computed<CartItem[]>(() => this.currentCart()?.items ?? []);
  readonly itemCount = computed(() =>
    this.items().reduce((total, item) => total + item.quantity, 0),
  );
  readonly subtotal = computed(() => this.currentCart()?.subtotal ?? 0);
  readonly loading = computed(() => this.pending() > 0);
  readonly refreshFailed = this.refreshFailedSignal.asReadonly();

  constructor() {
    this.requests.pipe(concatMap((request) => request)).subscribe();
    if (this.auth.isAuthenticated()) {
      this.mergeGuestCart().subscribe({
        error: () => this.refresh().subscribe({ error: () => undefined }),
      });
    } else {
      this.refresh().subscribe({ error: () => undefined });
    }
  }

  refresh(): Observable<CartSnapshot> {
    return this.enqueue(
      defer(() => {
        this.refreshFailedSignal.set(false);
        return this.http.get<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart`).pipe(
          catchError((error: unknown) => {
            this.refreshFailedSignal.set(true);
            return throwError(() => error);
          }),
        );
      }).pipe(map((response) => response.data)),
    );
  }

  add(product: Product, variant: ProductVariant, quantity = 1): Observable<CartSnapshot> {
    if (!variant.available || !Number.isInteger(quantity) || quantity < 1)
      return throwError(() => new RangeError('Select an available variant and a valid quantity.'));
    return this.mutate(
      this.http.post<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/items`, {
        productId: product.id,
        variantId: variant.id,
        quantity,
      }),
      `${product.name} added to your bag.`,
    );
  }

  changeQuantity(productId: number, variantId: string, quantity: number): Observable<CartSnapshot> {
    if (quantity < 1) return this.remove(productId, variantId);
    return this.mutate(
      this.http.put<ApiResponse<CartSnapshot>>(
        `${API_BASE_URL}/cart/items/${productId}/${encodeURIComponent(variantId)}`,
        { quantity },
      ),
      'Your bag has been updated.',
    );
  }

  remove(productId: number, variantId: string): Observable<CartSnapshot> {
    return this.mutate(
      this.http.delete<ApiResponse<CartSnapshot>>(
        `${API_BASE_URL}/cart/items/${productId}/${encodeURIComponent(variantId)}`,
      ),
      'Item removed from your bag.',
    );
  }

  clear(): Observable<void> {
    return this.enqueue(
      this.http
        .delete<void>(`${API_BASE_URL}/cart`)
        .pipe(map(() => ({ cartId: 0, items: [], itemCount: 0, subtotal: 0 }))),
    ).pipe(map(() => undefined));
  }

  mergeGuestCart(): Observable<CartSnapshot> {
    return this.mutate(this.http.post<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/merge`, {}));
  }

  private mutate(
    request: Observable<ApiResponse<CartSnapshot>>,
    successMessage?: string,
  ): Observable<CartSnapshot> {
    return this.enqueue(request.pipe(map((response) => response.data)), successMessage);
  }

  private enqueue(
    request: Observable<CartSnapshot>,
    successMessage?: string,
  ): Observable<CartSnapshot> {
    return new Observable((subscriber) => {
      const version = this.auth.sessionVersion();
      this.pending.update((count) => count + 1);

      // Finish accepted operations in order even if their originating view closes.
      this.requests.next(
        defer(() => {
          if (version !== this.auth.sessionVersion()) {
            return throwError(() => new Error('The cart session changed.'));
          }
          return request;
        }).pipe(
          tap((snapshot) => {
            if (version !== this.auth.sessionVersion()) throw new Error('The cart session changed.');
            this.snapshot.set({ version, cart: snapshot });
            this.refreshFailedSignal.set(false);
            if (successMessage) this.notifications.success(successMessage);
            subscriber.next(snapshot);
          }),
          catchError((error: unknown) => {
            subscriber.error(error);
            return EMPTY;
          }),
          finalize(() => {
            this.pending.update((count) => count - 1);
            subscriber.complete();
          }),
        ),
      );
    });
  }
}
