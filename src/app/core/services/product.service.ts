import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { inject } from '@angular/core';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, Category, Concern, Product } from '../models/commerce.models';

export interface ProductQuery {
  category?: string;
  subcategory?: string;
  concern?: string;
  search?: string;
  maxPrice?: number | null;
  sort?: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  getProducts(query: ProductQuery = {}): Observable<Product[]> {
    let params = new HttpParams();
    if (query.category && query.category !== 'All') params = params.set('category', query.category);
    if (query.subcategory && query.subcategory !== 'All')
      params = params.set('subcategory', query.subcategory);
    if (query.concern) params = params.set('concern', query.concern);
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    if (query.maxPrice !== null && query.maxPrice !== undefined)
      params = params.set('maxPrice', query.maxPrice);
    if (query.sort && query.sort !== 'featured') params = params.set('sort', query.sort);
    return this.http
      .get<ApiResponse<Product[]>>(`${API_BASE_URL}/catalog/products`, { params })
      .pipe(map((response) => response.data));
  }

  getProduct(idOrSlug: string): Observable<Product | undefined> {
    return this.http
      .get<ApiResponse<Product>>(`${API_BASE_URL}/catalog/products/${encodeURIComponent(idOrSlug)}`)
      .pipe(
        map((response) => response.data),
        catchError((error: unknown) => {
          if (
            typeof error === 'object' &&
            error !== null &&
            'status' in error &&
            error.status === 404
          )
            return of(undefined);
          throw error;
        }),
      );
  }

  private readonly categories = this.http
    .get<ApiResponse<Category[]>>(`${API_BASE_URL}/catalog/categories`)
    .pipe(
      map((response) => response.data),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

  getCategories(): Observable<Category[]> {
    return this.categories;
  }

  getConcerns(): Observable<Concern[]> {
    return this.http
      .get<ApiResponse<Concern[]>>(`${API_BASE_URL}/catalog/concerns`)
      .pipe(map((response) => response.data));
  }
}
