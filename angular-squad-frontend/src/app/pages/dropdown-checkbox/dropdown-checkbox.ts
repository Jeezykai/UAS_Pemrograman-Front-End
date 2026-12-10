import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Barang, BarangRequest, BarangService } from '../../services/barang.service';

interface CatalogItem {
  id: string;
  name: string;
}

interface CatalogCategory {
  id: string;
  name: string;
  items: CatalogItem[];
}

@Component({
  selector: 'app-dropdown-checkbox',
  templateUrl: './dropdown-checkbox.html',
})
export class DropdownCheckbox implements OnInit {
  private readonly barangService = inject(BarangService);

  protected readonly categories: CatalogCategory[] = [
    {
      id: 'peripherals',
      name: 'Perangkat Komputer',
      items: [
        { id: 'keyboard', name: 'Keyboard' },
        { id: 'mouse', name: 'Mouse' },
        { id: 'monitor', name: 'Monitor' },
      ],
    },
    {
      id: 'accessories',
      name: 'Aksesoris',
      items: [
        { id: 'headset', name: 'Headset' },
        { id: 'webcam', name: 'Webcam' },
        { id: 'usb-hub', name: 'USB Hub' },
      ],
    },
    {
      id: 'storage',
      name: 'Media Penyimpanan',
      items: [
        { id: 'flash-drive', name: 'Flash Drive' },
        { id: 'external-hdd', name: 'Hard Disk Eksternal' },
        { id: 'external-ssd', name: 'SSD Eksternal' },
      ],
    },
  ];

  protected readonly barangList = signal<Barang[]>([]);
  protected readonly checkedIds = signal<Set<number>>(new Set());
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly editingId = signal<number | null>(null);
  protected readonly editName = signal('');
  protected readonly editCategory = signal('');
  protected readonly editStock = signal('');
  protected readonly editPrice = signal('');
  protected readonly selectedCategoryId = signal('');
  protected readonly selectedBarangId = signal('');
  protected readonly newStock = signal('0');
  protected readonly newPrice = signal('0');
  protected readonly searchTerm = signal('');
  protected readonly isSuggestionListOpen = signal(false);
  protected readonly matchingItems = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const items = this.barangList();

    return query
      ? items.filter((item) => item.namaBarang.toLocaleLowerCase().includes(query))
      : items;
  });
  protected readonly areAllMatchingChecked = computed(() => {
    const items = this.matchingItems();
    return items.length > 0 && items.every((item) => this.checkedIds().has(item.id));
  });
  protected readonly areSomeMatchingChecked = computed(() =>
    this.matchingItems().some((item) => this.checkedIds().has(item.id)),
  );
  protected readonly suggestions = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    if (!this.isSuggestionListOpen() || !query) {
      return [];
    }

    return this.barangList().filter((item) => item.namaBarang.toLocaleLowerCase().includes(query));
  });
  protected readonly checkedCount = computed(() => this.checkedIds().size);
  protected readonly availableItems = computed(() => {
    const category = this.categories.find((item) => item.id === this.selectedCategoryId());
    const existingNames = new Set(
      this.barangList().map((barang) => barang.namaBarang.toLocaleLowerCase()),
    );

    return (
      category?.items.filter((item) => !existingNames.has(item.name.toLocaleLowerCase())) ?? []
    );
  });

  ngOnInit(): void {
    this.loadBarang();
  }

  protected selectCategory(event: Event): void {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement)) {
      return;
    }

    this.selectedCategoryId.set(select.value);
    this.selectedBarangId.set('');
  }

  protected selectBarang(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      this.selectedBarangId.set(select.value);
    }
  }

  protected updateField(field: 'stock' | 'price', event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    if (field === 'stock') {
      this.newStock.set(input.value);
    } else {
      this.newPrice.set(input.value);
    }
  }

  protected updateEditField(
    field: 'name' | 'category' | 'stock' | 'price',
    event: Event,
  ): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    if (field === 'name') {
      this.editName.set(input.value);
    } else if (field === 'category') {
      this.editCategory.set(input.value);
    } else if (field === 'stock') {
      this.editStock.set(input.value);
    } else {
      this.editPrice.set(input.value);
    }
  }

  protected addBarang(event: Event): void {
    event.preventDefault();
    const selectedItem = this.availableItems().find((item) => item.id === this.selectedBarangId());
    if (!selectedItem) {
      this.errorMessage.set('Pilih kategori dan barang sebelum menyimpan.');
      return;
    }

    const category = this.categories.find((item) => item.id === this.selectedCategoryId());
    const request = this.readRequest(
      selectedItem.name,
      category?.name ?? '',
      this.newStock(),
      this.newPrice(),
    );
    if (!request || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.barangService.create(request).subscribe({
      next: (barang) => {
        this.barangList.update((items) => [...items, barang]);
        this.checkedIds.update((ids) => new Set(ids).add(barang.id));
        this.selectedBarangId.set('');
        this.newStock.set('0');
        this.newPrice.set('0');
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Gagal menyimpan barang ke database.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected startEditing(barang: Barang): void {
    this.editingId.set(barang.id);
    this.editName.set(barang.namaBarang);
    this.editCategory.set(barang.kategoriBarang);
    this.editStock.set(String(barang.stok));
    this.editPrice.set(String(barang.harga));
  }

  protected saveEdit(barang: Barang): void {
    const request = this.readRequest(
      this.editName(),
      this.editCategory(),
      this.editStock(),
      this.editPrice(),
    );
    if (!request || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.barangService.update(barang.id, request).subscribe({
      next: () => {
        this.barangList.update((items) =>
          items.map((item) => (item.id === barang.id ? { ...item, ...request } : item)),
        );
        this.cancelEdit();
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Gagal memperbarui barang di database.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.editName.set('');
    this.editCategory.set('');
    this.editStock.set('');
    this.editPrice.set('');
  }

  protected deleteBarang(id: number): void {
    if (this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.barangService.delete(id).subscribe({
      next: () => {
        this.removeBarangFromView(id);
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Gagal menghapus barang dari database.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected deleteCheckedBarang(): void {
    const ids = [...this.checkedIds()];
    if (ids.length < 2 || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    forkJoin(ids.map((id) => this.barangService.delete(id))).subscribe({
      next: () => {
        this.barangList.update((items) => items.filter((item) => !this.checkedIds().has(item.id)));
        this.checkedIds.set(new Set());
        this.cancelEdit();
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Gagal menghapus sebagian atau seluruh barang terpilih.', error);
        this.isSaving.set(false);
        this.loadBarang();
      },
    });
  }

  protected toggleChecked(id: number, event: Event): void {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) {
      return;
    }

    this.checkedIds.update((ids) => {
      const updatedIds = new Set(ids);
      if (checkbox.checked) {
        updatedIds.add(id);
      } else {
        updatedIds.delete(id);
      }

      return updatedIds;
    });
  }

  protected toggleAllMatching(event: Event): void {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) {
      return;
    }

    const matchingIds = this.matchingItems().map((item) => item.id);
    this.checkedIds.update((ids) => {
      const updatedIds = new Set(ids);
      for (const id of matchingIds) {
        if (checkbox.checked) {
          updatedIds.add(id);
        } else {
          updatedIds.delete(id);
        }
      }

      return updatedIds;
    });
  }

  protected updateSearchTerm(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLInputElement) {
      this.searchTerm.set(input.value);
      this.isSuggestionListOpen.set(true);
    }
  }

  protected selectSuggestion(name: string): void {
    this.searchTerm.set(name);
    this.isSuggestionListOpen.set(false);
  }

  private loadBarang(): void {
    this.isLoading.set(true);
    this.barangService.getAll().subscribe({
      next: (items) => {
        this.barangList.set(items);
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Data barang gagal dimuat dari database.', error);
        this.isLoading.set(false);
      },
    });
  }

  private readRequest(
    name: string,
    category: string,
    stock: string,
    price: string,
  ): BarangRequest | null {
    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const parsedStock = Number(stock);
    const parsedPrice = Number(price);
    if (
      !trimmedName ||
      trimmedName.length > 160 ||
      !trimmedCategory ||
      trimmedCategory.length > 100 ||
      !Number.isInteger(parsedStock) ||
      parsedStock < 0 ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0 ||
      parsedPrice > 9999999999.99
    ) {
      this.errorMessage.set(
        'Isi nama dan kategori barang, stok bilangan bulat positif, dan harga antara 0 sampai 9999999999.99.',
      );
      return null;
    }

    return {
      namaBarang: trimmedName,
      kategoriBarang: trimmedCategory,
      stok: parsedStock,
      harga: parsedPrice,
    };
  }

  private removeBarangFromView(id: number): void {
    this.barangList.update((items) => items.filter((item) => item.id !== id));
    this.checkedIds.update((ids) => {
      const updatedIds = new Set(ids);
      updatedIds.delete(id);
      return updatedIds;
    });
    if (this.editingId() === id) {
      this.cancelEdit();
    }
  }

  private reportError(message: string, error: unknown): void {
    console.error(message, error);
    this.errorMessage.set(
      error instanceof HttpErrorResponse && error.status === 401
        ? 'Sesi login berakhir. Silakan login kembali.'
        : message,
    );
  }
}
