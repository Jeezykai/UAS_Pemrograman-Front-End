import { CurrencyPipe, DatePipe, registerLocaleData } from '@angular/common';
import localeId from '@angular/common/locales/id';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Observable, forkJoin } from 'rxjs';
import { Barang, BarangService } from '../../services/barang.service';
import {
  TransaksiItemRequest,
  TransaksiPenjualan,
  TransaksiPenjualanService,
  TransaksiRequest,
} from '../../services/transaksi-penjualan.service';

registerLocaleData(localeId);

interface DraftLine {
  kategoriBarang: string;
  barangId: string;
  jumlah: string;
}

type SortField = 'tanggal' | 'total' | 'id';

@Component({
  selector: 'app-transaksi-penjualan',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './transaksi-penjualan.html',
})
export class TransaksiPenjualanPage implements OnInit {
  private readonly barangService = inject(BarangService);
  private readonly transaksiService = inject(TransaksiPenjualanService);

  protected readonly barangList = signal<Barang[]>([]);
  protected readonly transactions = signal<TransaksiPenjualan[]>([]);
  protected readonly draftLines = signal<DraftLine[]>([this.emptyLine()]);
  protected readonly selectedIds = signal<Set<number>>(new Set());
  protected readonly searchTerm = signal('');
  protected readonly sortField = signal<SortField>('tanggal');
  protected readonly sortDescending = signal(true);
  protected readonly editingId = signal<number | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showForm = signal(false);

  protected readonly categories = computed(() =>
    [...new Set(this.barangList().map((barang) => barang.kategoriBarang.trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
  );
  protected readonly filteredTransactions = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const field = this.sortField();
    const direction = this.sortDescending() ? -1 : 1;
    return this.transactions()
      .filter((transaction) => {
        if (!query) {
          return true;
        }

        const searchable = [
          transaction.id,
          transaction.tanggal,
          ...transaction.items.flatMap((item) => [item.namaBarang, item.kategoriBarang]),
        ]
          .join(' ')
          .toLocaleLowerCase();
        return searchable.includes(query);
      })
      .sort((first, second) => {
        if (field === 'tanggal') {
          return direction * first.tanggal.localeCompare(second.tanggal);
        }
        return direction * (first[field] - second[field]);
      });
  });
  protected readonly allFilteredSelected = computed(() => {
    const rows = this.filteredTransactions();
    return rows.length > 0 && rows.every((row) => this.selectedIds().has(row.id));
  });
  protected readonly selectedCount = computed(() => this.selectedIds().size);
  protected readonly draftSubtotal = computed(() =>
    this.draftLines().reduce((total, line) => total + this.lineSubtotal(line), 0),
  );
  protected readonly draftPpn = computed(() =>
    Math.round((this.draftSubtotal() * 0.025 + Number.EPSILON) * 100) / 100,
  );

  ngOnInit(): void {
    this.loadData();
  }

  protected productsFor(category: string): Barang[] {
    const normalizedCategory = category.trim();
    return this.barangList().filter(
      (barang) => barang.kategoriBarang.trim() === normalizedCategory,
    );
  }

  protected lineSubtotal(line: DraftLine): number {
    const selected = this.barangList().find((barang) => barang.id === Number(line.barangId));
    const quantity = Number(line.jumlah);
    return selected && Number.isInteger(quantity) && quantity > 0
      ? selected.harga * quantity
      : 0;
  }

  protected updateLine(
    index: number,
    field: keyof DraftLine,
    event: Event,
  ): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement || target instanceof HTMLInputElement)) {
      return;
    }

    this.draftLines.update((lines) =>
      lines.map((line, lineIndex) => {
        if (lineIndex !== index) {
          return line;
        }
        if (field === 'kategoriBarang') {
          return { ...line, kategoriBarang: target.value, barangId: '' };
        }
        return { ...line, [field]: target.value };
      }),
    );
  }

  protected addLine(): void {
    this.draftLines.update((lines) => [...lines, this.emptyLine()]);
  }

  protected removeLine(index: number): void {
    this.draftLines.update((lines) =>
      lines.length > 1 ? lines.filter((_, lineIndex) => lineIndex !== index) : lines,
    );
  }

  protected openCreateForm(): void {
    this.errorMessage.set(null);
    this.editingId.set(null);
    this.draftLines.set([this.emptyLine()]);
    this.showForm.set(true);
  }

  protected editTransaction(transaction: TransaksiPenjualan): void {
    this.errorMessage.set(null);
    this.editingId.set(transaction.id);
    this.draftLines.set(
      transaction.items.map((item) => {
        const selectedBarang = this.barangList().find((barang) => barang.id === item.barangId);
        return {
          kategoriBarang: selectedBarang?.kategoriBarang.trim() || item.kategoriBarang.trim(),
          barangId: String(item.barangId),
          jumlah: String(item.jumlah),
        };
      }),
    );
    this.showForm.set(true);
  }

  protected cancelForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
    this.errorMessage.set(null);
  }

  protected saveTransaction(event: Event): void {
    event.preventDefault();
    const request = this.buildRequest();
    if (!request || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    const id = this.editingId();
    const save: Observable<unknown> = id === null
      ? this.transaksiService.create(request)
      : this.transaksiService.update(id, request);
    save.subscribe({
      next: () => {
        this.cancelForm();
        this.loadData();
      },
      error: (error: unknown) => {
        this.reportError('Transaksi gagal disimpan. Periksa stok dan koneksi API.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected deleteTransaction(transaction: TransaksiPenjualan): void {
    if (
      this.isSaving() ||
      !window.confirm(`Hapus transaksi #${transaction.id}? Stok barang akan dikembalikan.`)
    ) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.transaksiService.delete(transaction.id).subscribe({
      next: () => {
        this.selectedIds.update((ids) => {
          const next = new Set(ids);
          next.delete(transaction.id);
          return next;
        });
        this.loadData();
      },
      error: (error: unknown) => {
        this.reportError('Transaksi gagal dihapus.', error);
        this.isSaving.set(false);
      },
    });
  }

  protected deleteSelected(): void {
    const ids = [...this.selectedIds()];
    if (
      ids.length === 0 ||
      this.isSaving() ||
      !window.confirm(`Hapus ${ids.length} transaksi terpilih? Stok barang akan dikembalikan.`)
    ) {
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.transaksiService.bulkDelete(ids).subscribe({
      next: () => {
        this.selectedIds.set(new Set());
        this.loadData();
      },
      error: (error: unknown) => {
        this.reportError('Transaksi terpilih gagal dihapus.', error);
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
    const ids = this.filteredTransactions().map((transaction) => transaction.id);
    this.selectedIds.update((selected) => {
      const updated = new Set(selected);
      ids.forEach((id) => (checkbox.checked ? updated.add(id) : updated.delete(id)));
      return updated;
    });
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
      this.sortDescending.set(field !== 'id');
    }
  }

  protected itemSummary(transaction: TransaksiPenjualan): string {
    return transaction.items.map((item) => `${item.namaBarang} × ${item.jumlah}`).join(', ');
  }

  private buildRequest(): TransaksiRequest | null {
    const items: TransaksiItemRequest[] = [];
    for (const line of this.draftLines()) {
      const barangId = Number(line.barangId);
      const jumlah = Number(line.jumlah);
      if (
        !line.kategoriBarang ||
        !Number.isInteger(barangId) ||
        barangId < 1 ||
        !Number.isInteger(jumlah) ||
        jumlah < 1 ||
        jumlah > 100000
      ) {
        this.errorMessage.set('Pilih kategori, barang, dan jumlah yang valid pada setiap baris.');
        return null;
      }
      items.push({ barangId, jumlah });
    }
    return { items };
  }

  private loadData(): void {
    this.isLoading.set(true);
    forkJoin({
      barang: this.barangService.getAll(),
      transactions: this.transaksiService.getAll(),
    }).subscribe({
      next: ({ barang, transactions }) => {
        this.barangList.set(barang);
        this.transactions.set(transactions);
        const existingIds = new Set(transactions.map((transaction) => transaction.id));
        this.selectedIds.update((selected) => new Set([...selected].filter((id) => existingIds.has(id))));
        this.isLoading.set(false);
        this.isSaving.set(false);
      },
      error: (error: unknown) => {
        this.reportError('Data transaksi dan barang gagal dimuat dari API.', error);
        this.isLoading.set(false);
        this.isSaving.set(false);
      },
    });
  }

  private emptyLine(): DraftLine {
    return { kategoriBarang: '', barangId: '', jumlah: '1' };
  }

  private reportError(message: string, error: unknown): void {
    console.error(message, error);
    if (!(error instanceof HttpErrorResponse)) {
      this.errorMessage.set(message);
      return;
    }

    if (error.status === 401) {
      this.errorMessage.set('Sesi login berakhir. Silakan login kembali.');
      return;
    }

    if (error.status === 0) {
      this.errorMessage.set(`${message} Tidak dapat menghubungi API; periksa server HTTPS/CORS.`);
      return;
    }

    const detail = this.readProblemDetail(error.error);
    if (error.status >= 500) {
      this.errorMessage.set(`${message} (HTTP ${error.status}). Periksa log backend.`);
      return;
    }

    this.errorMessage.set(
      detail ? `${message} ${detail}` : `${message} (HTTP ${error.status}).`,
    );
  }

  private readProblemDetail(body: unknown): string | null {
    if (typeof body !== 'object' || body === null) {
      return null;
    }

    if ('detail' in body && typeof body.detail === 'string') {
      return body.detail;
    }
    if ('title' in body && typeof body.title === 'string') {
      return body.title;
    }
    if ('errors' in body && typeof body.errors === 'object' && body.errors !== null) {
      const messages = Object.values(body.errors)
        .flatMap((value) => (Array.isArray(value) ? value : []))
        .filter((value): value is string => typeof value === 'string');
      return messages.length > 0 ? messages.join(' ') : null;
    }
    return null;
  }
}
