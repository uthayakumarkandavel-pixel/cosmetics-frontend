import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CartService } from './cart.service';
import { Product } from '../models/commerce.models';
import { API_BASE_URL } from '../config/api.config';

describe('CartService', () => {
  let http: HttpTestingController;
  const product: Product = {
    id: 21,
    slug: 'test-serum',
    name: 'Test Serum',
    category: 'Skincare',
    subcategory: 'Serums',
    price: 100,
    description: 'Test product',
    image: '/test.svg',
    gallery: ['/test.svg'],
    rating: 0,
    reviewCount: 0,
    stock: 5,
    variants: [{ id: '30ml', name: '30 ml', label: '30 ml', available: true }],
    concerns: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function createCart(): CartService {
    const cart = TestBed.inject(CartService);
    http
      .expectOne(`${API_BASE_URL}/cart`)
      .flush({ success: true, data: { cartId: 4, items: [], itemCount: 0, subtotal: 0 } });
    return cart;
  }

  it('sends product and variant codes to the backend and applies returned totals', () => {
    const cart = createCart();
    let completed = false;
    cart.add(product, product.variants[0], 2).subscribe(() => (completed = true));
    const request = http.expectOne(`${API_BASE_URL}/cart/items`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ productId: 21, variantId: '30ml', quantity: 2 });
    request.flush({
      success: true,
      data: {
        cartId: 4,
        items: [{ product, variant: product.variants[0], quantity: 2, lineTotal: 220 }],
        itemCount: 2,
        subtotal: 220,
      },
    });

    expect(completed).toBe(true);
    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].quantity).toBe(2);
    expect(cart.items()[0].lineTotal).toBe(220);
    expect(cart.itemCount()).toBe(2);
    expect(cart.subtotal()).toBe(220);
  });

  it('refreshes the cart from the backend rather than local product snapshots', () => {
    const cart = createCart();
    cart.refresh().subscribe();
    http.expectOne(`${API_BASE_URL}/cart`).flush({
      success: true,
      data: {
        cartId: 4,
        items: [{ product, variant: product.variants[0], quantity: 1, lineTotal: 110 }],
        itemCount: 1,
        subtotal: 110,
      },
    });
    expect(cart.subtotal()).toBe(110);
    expect(cart.items()[0].product.name).toBe('Test Serum');
  });

  it('distinguishes an unavailable cart from an empty cart and clears the failure after retry', () => {
    const cart = TestBed.inject(CartService);
    http
      .expectOne(`${API_BASE_URL}/cart`)
      .flush({}, { status: 503, statusText: 'Service Unavailable' });
    expect(cart.refreshFailed()).toBe(true);

    cart.refresh().subscribe();
    http.expectOne(`${API_BASE_URL}/cart`).flush({
      success: true,
      data: { cartId: 4, items: [], itemCount: 0, subtotal: 0 },
    });

    expect(cart.refreshFailed()).toBe(false);
    expect(cart.items()).toEqual([]);
  });
  it('queues overlapping mutations and continues after an API error', () => {
    const cart = createCart();
    const itemUrl = `${API_BASE_URL}/cart/items/21/30ml`;
    let failureStatus: number | undefined;

    cart.changeQuantity(21, '30ml', 2).subscribe({
      error: (error: { status: number }) => (failureStatus = error.status),
    });
    const update = http.expectOne(itemUrl);
    cart.remove(21, '30ml').subscribe();
    http.expectNone(itemUrl);
    expect(cart.loading()).toBe(true);

    update.flush({}, { status: 409, statusText: 'Conflict' });
    expect(failureStatus).toBe(409);
    expect(cart.loading()).toBe(true);

    const removal = http.expectOne(itemUrl);
    expect(removal.request.method).toBe('DELETE');
    removal.flush({
      success: true,
      data: { cartId: 4, items: [], itemCount: 0, subtotal: 0 },
    });
    expect(cart.loading()).toBe(false);
    expect(cart.itemCount()).toBe(0);
  });
});
