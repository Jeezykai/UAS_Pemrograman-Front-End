import { CurrencyPipe, registerLocaleData } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import localeId from '@angular/common/locales/id';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Barang, BarangRequest, BarangService } from '../../services/barang.service';

registerLocaleData(localeId);

interface BarangDraft {
  namaBarang: string;
  kategoriBarang: string;
  stok: string;
  harga: string;
}

type SortField = keyof Barang;

@Component({
  selector: 'app-data-barang',
  imports: [CurrencyPipe],
  templateUrl: './data-barang.html',
})
export class DataBarang implements OnInit {
  private readonly barangService = inject(BarangService);

  protected readonly barangList = signal<Barang[]>([]);
  protected readonly searchTerm = signal('');
  protected readonly selectedIds = signal<Set<number>>(new Set());
  protected readonly sortField = signal<SortField>('id');
  protected readonly sortDescending = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly draft = signal<BarangDraft>(this.emptyDraft());
  protected readonly showForm = signal(false);
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly filteredBarang = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const field = this.sortField();
    const direction = this.sortDescending() ? -1 : 1;
    return this.barangList()
      .filter((barang) =>
        [barang.id, barang.namaBarang, barang.kategoriBarang, barang.stok, barang.harga]
          .join(' ')
          .toLocaleLowerCase()
          .includes(query),
      )
      .sort((first, second) => {
        const firstValue = first[field];
        const secondValue = second[field];
        const comparison = typeof firstValue === 'string' && typeof secondValue === 'string'
          ? firstValue.localeCompare(secondValue)
          : Number(firstValue) - Number(secondValue);
        return direction * comparison;
      });
  });
  protected readonly allFilteredSelected = computed(() => {
    const rows = this.filteredBarang();
    return rows.length > 0 && rows.every((barang) => this.selectedIds().has(barang.id));
  });
  protected readonly selectedCount = computed(() => this.selectedIds().size);

  ngOnInit(): void {
    this.loadBarang();
  }

  protected updateDraft(field: keyof BarangDraft, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    this.draft.update((current) => ({ ...current, [field]: target.value }));
  }

  protected setSearchTerm(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchTerm.set(input.value);
    }
  }

  protected sortBy(field: SortField): void {
    if (this.sortField() === field) {
      this.sortDescending.update((descending) => !descending);
    } else {
      this.sortField.set(field);
      this.sortDescending.set(false);
    }
  }

  protected openCreateForm(): void {
    this.editingId.set(null);
    this.draft.set(this.emptyDraft());
    this.errorMessage.set(null);
    this.showForm.set(true);
  }

  protected editBarang(barang: Barang): void {
    this.editingId.set(barang.id);
    this.draft.set({
      namaBarang: barang.namaBarang,
      kategoriBarang: barang.kategoriBarang,
      stok: String(barang.stok),
      harga: String(barang.harga),
    });
    this.errorMessage.set(null);
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.errorMessage.set(null);
  }

  protected saveBarang(event: Event): void {
    event.preventDefault();
    const request = this.readRequest();
    if (!request || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    const id = this.editingId();
    const save: Observable<Barang | void> = id === null
      ? this.barangService.create(request)
      : this.barangService.update(id, request);
    save.subscribe({
      next: (created) => {
        if (id === null && created) {
          this.barangList.update((items) => [...items, created]);
        } else if (id !== null) {
          this.barangList.update((items) =>
            items.map((item) => (item.id === id ? { id, ...request } : item)),
          );
        }
        this.closeForm();
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Barang gagal disimpan ke database.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected deleteBarang(barang: Barang): void {
    if (this.isSaving() || !window.confirm(`Hapus barang "${barang.namaBarang}"?`)) {
      return;
    }
    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.barangService.delete(barang.id).subscribe({
      next: () => {
        this.removeRows([barang.id]);
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Barang gagal dihapus.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected deleteSelected(): void {
    const ids = [...this.selectedIds()];
    if (ids.length === 0 || this.isSaving() || !window.confirm(`Hapus ${ids.length} barang terpilih?`)) {
      return;
    }
    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.barangService.bulkDelete(ids).subscribe({
      next: () => {
        this.removeRows(ids);
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Barang terpilih gagal dihapus.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected toggleSelected(id: number, event: Event): void {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) {
      return;
    }
    this.selectedIds.update((ids) => {
      const updated = new Set(ids);
      checkbox.checked ? updated.add(id) : updated.delete(id);
      return updated;
    });
  }

  protected toggleAllFiltered(event: Event): void {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) {
      return;
    }
    const ids = this.filteredBarang().map((barang) => barang.id);
    this.selectedIds.update((selected) => {
      const updated = new Set(selected);
      ids.forEach((id) => (checkbox.checked ? updated.add(id) : updated.delete(id)));
      return updated;
    });
  }

  private loadBarang(): void {
    this.isLoading.set(true);
    this.barangService.getAll().subscribe({
      next: (barangs) => {
        this.barangList.set(barangs);
        const existingIds = new Set(barangs.map((barang) => barang.id));
        this.selectedIds.update((ids) => new Set([...ids].filter((id) => existingIds.has(id))));
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Data barang gagal dimuat dari API.', error);
        this.isLoading.set(false);
      },
    });
  }

  private readRequest(): BarangRequest | null {
    const current = this.draft();
    const namaBarang = current.namaBarang.trim();
    const kategoriBarang = current.kategoriBarang.trim();
    const stok = Number(current.stok);
    const harga = Number(current.harga);
    if (
      !namaBarang ||
      namaBarang.length > 160 ||
      !kategoriBarang ||
      kategoriBarang.length > 100 ||
      !Number.isInteger(stok) ||
      stok < 0 ||
      !Number.isFinite(harga) ||
      harga < 0 ||
      harga > 9999999999.99
    ) {
      this.errorMessage.set(
        'Isi nama dan kategori barang, stok bilangan bulat minimal 0, dan harga yang valid.',
      );
      return null;
    }
    return { namaBarang, kategoriBarang, stok, harga };
  }

  private removeRows(ids: number[]): void {
    const deletedIds = new Set(ids);
    this.barangList.update((items) => items.filter((item) => !deletedIds.has(item.id)));
    this.selectedIds.update((items) => new Set([...items].filter((id) => !deletedIds.has(id))));
  }

  private emptyDraft(): BarangDraft {
    return { namaBarang: '', kategoriBarang: '', stok: '0', harga: '0' };
  }

  private reportError(message: string, error: unknown): void {
    console.error(message, error);
    this.errorMessage.set(
      error instanceof HttpErrorResponse && error.status === 401
        ? 'Sesi login berakhir. Silakan login kembali.'
        : error instanceof HttpErrorResponse && error.status === 409
          ? error.error?.detail ?? 'Barang sudah digunakan pada transaksi.'
          : message,
    );
  }
}
