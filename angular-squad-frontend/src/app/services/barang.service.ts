import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api-config';

export interface Barang {
  id: number;
  namaBarang: string;
  kategoriBarang: string;
  stok: number;
  harga: number;
}

export type BarangRequest = Omit<Barang, 'id'>;

@Injectable({ providedIn: 'root' })
export class BarangService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/barang`;

  getAll(): Observable<Barang[]> {
    return this.http.get<Barang[]>(this.endpoint);
  }

  create(request: BarangRequest): Observable<Barang> {
    return this.http.post<Barang>(this.endpoint, request);
  }

  update(id: number, request: BarangRequest): Observable<void> {
    return this.http.put<void>(`${this.endpoint}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }

  bulkDelete(ids: number[]): Observable<void> {
    return this.http.post<void>(`${this.endpoint}/bulk-delete`, { ids });
  }
}
