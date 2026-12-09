import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { ApiResponse, ExternalCatalogue, HomepageBanner, StoreSettings } from '../models/commerce.models';

@Injectable({ providedIn: 'root' })
export class StorefrontService {
  private readonly http = inject(HttpClient);

  getBanners(): Observable<HomepageBanner[]> {
    return this.http.get<ApiResponse<HomepageBanner[]>>(`${API_BASE_URL}/catalog/banners`).pipe(map((response) => response.data));
  }

  getExternalCatalogues(): Observable<ExternalCatalogue[]> {
    return this.http.get<ApiResponse<ExternalCatalogue[]>>(`${API_BASE_URL}/catalog/external-catalogues`).pipe(map((response) => response.data));
  }

  getSettings(): Observable<StoreSettings> {
    return this.http.get<ApiResponse<StoreSettings>>(`${API_BASE_URL}/settings/public`).pipe(map((response) => response.data));
  }
}
