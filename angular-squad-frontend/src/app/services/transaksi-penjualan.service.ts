import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api-config';

export interface TransaksiItemRequest {
  barangId: number;
  jumlah: number;
}

export interface TransaksiItem {
  id: number;
  barangId: number;
  kategoriBarang: string;
  namaBarang: string;
  jumlah: number;
  hargaSatuan: number;
  subtotal: number;
}

export interface TransaksiPenjualan {
  id: number;
  tanggal: string;
  subtotal: number;
  ppn: number;
  total: number;
  items: TransaksiItem[];
}

export interface TransaksiRequest {
  items: TransaksiItemRequest[];
}

@Injectable({ providedIn: 'root' })
export class TransaksiPenjualanService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/transaksi-penjualan`;

  getAll(): Observable<TransaksiPenjualan[]> {
    return this.http.get<TransaksiPenjualan[]>(this.endpoint);
  }

  create(request: TransaksiRequest): Observable<TransaksiPenjualan> {
    return this.http.post<TransaksiPenjualan>(this.endpoint, request);
  }

  update(id: number, request: TransaksiRequest): Observable<void> {
    return this.http.put<void>(`${this.endpoint}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }

  bulkDelete(ids: number[]): Observable<void> {
    return this.http.post<void>(`${this.endpoint}/bulk-delete`, { ids });
  }
}
