import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import {
  Address,
  ApiResponse,
  CartItem,
  CheckoutDetails,
  Customer,
  Order,
  OrderSummary,
} from '../models/commerce.models';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);

  updateProfile(profile: { name: string; email?: string; phone?: string; currentPassword?: string }): Observable<Customer> {
    return this.http
      .patch<ApiResponse<Customer>>(`${API_BASE_URL}/auth/profile`, profile)
      .pipe(map((response) => response.data));
  }

  getAddresses(): Observable<Address[]> {
    return this.http
      .get<ApiResponse<Address[]>>(`${API_BASE_URL}/addresses`)
      .pipe(map((response) => response.data));
  }

  createAddress(address: CheckoutDetails & { isDefault?: boolean }): Observable<Address> {
    return this.http
      .post<ApiResponse<Address>>(`${API_BASE_URL}/addresses`, address)
      .pipe(map((response) => response.data));
  }

  updateAddress(
    id: number,
    address: CheckoutDetails & { isDefault?: boolean },
  ): Observable<Address> {
    return this.http
      .put<ApiResponse<Address>>(`${API_BASE_URL}/addresses/${id}`, address)
      .pipe(map((response) => response.data));
  }

  deleteAddress(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE_URL}/addresses/${id}`);
  }

  createOrder(
    details: CheckoutDetails,
    items: Array<Pick<CartItem, 'product' | 'variant' | 'quantity'>>,
  ): Observable<Order> {
    const orderItems = items.map((item) => ({
      productId: item.product.id,
      variantId: item.variant.id,
      quantity: item.quantity,
    }));
    return this.http
      .post<ApiResponse<Order>>(`${API_BASE_URL}/orders`, { ...details, items: orderItems })
      .pipe(map((response) => response.data));
  }

  getOrderHistory(): Observable<OrderSummary[]> {
    return this.http
      .get<ApiResponse<OrderSummary[]>>(`${API_BASE_URL}/orders/history`)
      .pipe(map((response) => response.data));
  }
}
