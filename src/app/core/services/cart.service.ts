import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, CartItem, CartSnapshot, Product, ProductVariant } from '../models/commerce.models';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);
  private readonly itemsSignal = signal<CartItem[]>([]);
  private readonly subtotalSignal = signal(0);
  private readonly loadingSignal = signal(false);
  private readonly refreshFailedSignal = signal(false);

  readonly items = this.itemsSignal.asReadonly();
  readonly itemCount = computed(() => this.items().reduce((total, item) => total + item.quantity, 0));
  readonly subtotal = this.subtotalSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly refreshFailed = this.refreshFailedSignal.asReadonly();

  constructor() {
    this.refresh().subscribe({ error: () => undefined });
  }

  refresh(): Observable<CartSnapshot> {
    this.loadingSignal.set(true);
    this.refreshFailedSignal.set(false);
    return this.http.get<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart`).pipe(
      map((response) => response.data),
      tap((snapshot) => this.applySnapshot(snapshot)),
      catchError((error: unknown) => {
        this.refreshFailedSignal.set(true);
        return throwError(() => error);
      }),
      finalize(() => this.loadingSignal.set(false)),
    );
  }

  add(product: Product, variant: ProductVariant, quantity = 1): Observable<CartSnapshot> {
    if (!variant.available || quantity < 1) return new Observable((subscriber) => subscriber.complete());
    this.loadingSignal.set(true);
    return this.http.post<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/items`, {
      productId: product.id,
      variantId: variant.id,
      quantity,
    }).pipe(
      map((response) => response.data),
      tap((snapshot) => this.applySnapshot(snapshot)),
      finalize(() => this.loadingSignal.set(false)),
    );
  }

  changeQuantity(productId: number, variantId: string, quantity: number): void {
    if (quantity < 1) {
      this.remove(productId, variantId);
      return;
    }
    this.mutate(this.http.put<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/items/${productId}/${encodeURIComponent(variantId)}`, { quantity }));
  }

  remove(productId: number, variantId: string): void {
    this.mutate(this.http.delete<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/items/${productId}/${encodeURIComponent(variantId)}`));
  }

  clear(): Observable<void> {
    this.loadingSignal.set(true);
    return this.http.delete<void>(`${API_BASE_URL}/cart`).pipe(
      tap(() => this.applySnapshot({ cartId: 0, items: [], itemCount: 0, subtotal: 0 })),
      finalize(() => this.loadingSignal.set(false)),
    );
  }

  mergeGuestCart(): Observable<CartSnapshot> {
    this.loadingSignal.set(true);
    return this.http.post<ApiResponse<CartSnapshot>>(`${API_BASE_URL}/cart/merge`, {}).pipe(
      map((response) => response.data),
      tap((snapshot) => this.applySnapshot(snapshot)),
      finalize(() => this.loadingSignal.set(false)),
    );
  }

  private mutate(request: Observable<ApiResponse<CartSnapshot>>): void {
    this.loadingSignal.set(true);
    request.pipe(
      map((response) => response.data),
      tap((snapshot) => this.applySnapshot(snapshot)),
      finalize(() => this.loadingSignal.set(false)),
    ).subscribe({ error: () => undefined });
  }

  private applySnapshot(snapshot: CartSnapshot): void {
    this.itemsSignal.set(snapshot.items);
    this.subtotalSignal.set(snapshot.subtotal);
    this.refreshFailedSignal.set(false);
  }
}
