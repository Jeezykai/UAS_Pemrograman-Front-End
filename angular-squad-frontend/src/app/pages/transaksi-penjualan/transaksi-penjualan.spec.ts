import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { Barang, BarangService } from '../../services/barang.service';
import {
  TransaksiPenjualan,
  TransaksiPenjualanService,
} from '../../services/transaksi-penjualan.service';
import { TransaksiPenjualanPage } from './transaksi-penjualan';

describe('TransaksiPenjualanPage', () => {
  let fixture: ComponentFixture<TransaksiPenjualanPage>;
  let barangService: jasmine.SpyObj<BarangService>;
  let transactionService: jasmine.SpyObj<TransaksiPenjualanService>;

  const barangs: Barang[] = [
    {
      id: 1,
      namaBarang: 'Keyboard',
      kategoriBarang: 'Perangkat Komputer',
      stok: 8,
      harga: 10000,
    },
    {
      id: 2,
      namaBarang: 'Mouse',
      kategoriBarang: 'Perangkat Komputer',
      stok: 5,
      harga: 5000,
    },
    {
      id: 3,
      namaBarang: 'Flash Drive',
      kategoriBarang: 'Media Penyimpanan',
      stok: 10,
      harga: 25000,
    },
  ];

  const transaction: TransaksiPenjualan = {
    id: 20,
    tanggal: '2026-12-03',
    subtotal: 20000,
    ppn: 500,
    total: 20500,
    items: [
      {
        id: 1,
        barangId: 1,
        kategoriBarang: 'Kategori sebelumnya',
        namaBarang: 'Keyboard',
        jumlah: 2,
        hargaSatuan: 10000,
        subtotal: 20000,
      },
    ],
  };
  const secondTransaction: TransaksiPenjualan = {
    ...transaction,
    id: 19,
    tanggal: '2026-12-02',
    subtotal: 5000,
    ppn: 125,
    total: 5125,
    items: [
      {
        ...transaction.items[0],
        id: 2,
        barangId: 2,
        namaBarang: 'Mouse',
        jumlah: 1,
        hargaSatuan: 5000,
        subtotal: 5000,
      },
    ],
  };

  beforeEach(async () => {
    barangService = jasmine.createSpyObj<BarangService>('BarangService', ['getAll']);
    transactionService = jasmine.createSpyObj<TransaksiPenjualanService>(
      'TransaksiPenjualanService',
      ['getAll', 'create', 'update', 'delete', 'bulkDelete'],
    );
    barangService.getAll.and.returnValue(of(barangs));
    transactionService.getAll.and.returnValue(of([transaction, secondTransaction]));

    await TestBed.configureTestingModule({
      imports: [TransaksiPenjualanPage],
      providers: [
        { provide: BarangService, useValue: barangService },
        { provide: TransaksiPenjualanService, useValue: transactionService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransaksiPenjualanPage);
    fixture.detectChanges();
  });

  it('filters the product dropdown by category and previews the 2.5% tax', () => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    );
    buttons.find((button) => button.textContent?.includes('Transaksi Baru'))?.click();
    fixture.detectChanges();

    const category = fixture.nativeElement.querySelector(
      'form select',
    ) as HTMLSelectElement;
    category.value = 'Perangkat Komputer';
    category.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const product = fixture.nativeElement.querySelectorAll(
      'form select',
    )[1] as HTMLSelectElement;
    expect(product.options.length).toBe(3);
    expect(product.options[1].textContent).toContain('Keyboard');
    expect(product.options[2].textContent).toContain('Mouse');

    product.value = '1';
    product.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const quantity = fixture.nativeElement.querySelector('form input[type="number"]') as HTMLInputElement;
    quantity.value = '2';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('PPN (2,5%)');
    expect(fixture.nativeElement.textContent).toContain('Rp500,00');
    expect(fixture.nativeElement.textContent).toContain('Rp20.500,00');
  });

  it('submits item identifiers and quantities, leaving price and tax calculation to the API', () => {
    transactionService.create.and.returnValue(of(transaction));
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    );
    buttons.find((button) => button.textContent?.includes('Transaksi Baru'))?.click();
    fixture.detectChanges();

    const selects = fixture.nativeElement.querySelectorAll('form select') as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'Media Penyimpanan';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    selects[1].value = '3';
    selects[1].dispatchEvent(new Event('change'));

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(transactionService.create).toHaveBeenCalledWith({
      items: [{ barangId: 3, jumlah: 1 }],
    });
  });

  it('prefills the current category, product, and quantity when editing a transaction', () => {
    transactionService.update.and.returnValue(of(void 0));
    const editButton = fixture.nativeElement.querySelector(
      '[aria-label="Edit transaksi 20"]',
    ) as HTMLButtonElement;
    editButton.click();
    fixture.detectChanges();

    const selects = fixture.nativeElement.querySelectorAll(
      'form select',
    ) as NodeListOf<HTMLSelectElement>;
    const quantity = fixture.nativeElement.querySelector(
      'form input[type="number"]',
    ) as HTMLInputElement;

    expect(selects[0].value).toBe('Perangkat Komputer');
    expect(selects[1].value).toBe('1');
    expect(quantity.value).toBe('2');

    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(transactionService.update).toHaveBeenCalledOnceWith(20, {
      items: [{ barangId: 1, jumlah: 2 }],
    });
  });

  it('filters and sorts transaction rows', () => {
    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'mouse';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    let rows = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('#19');

    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const sortById = Array.from(
      fixture.nativeElement.querySelectorAll('thead button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('No. Transaksi'));
    sortById?.click();
    fixture.detectChanges();

    rows = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    expect(rows[0].textContent).toContain('#19');
    expect(rows[1].textContent).toContain('#20');
  });

  it('sends selected rows to one bulk-delete API call', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    transactionService.bulkDelete.and.returnValue(of(void 0));
    const checkboxes = fixture.nativeElement.querySelectorAll(
      'tbody input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;
    checkboxes[0].click();
    checkboxes[1].click();
    fixture.detectChanges();

    const deleteButton = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Hapus Terpilih'));
    deleteButton?.click();
    fixture.detectChanges();

    expect(transactionService.bulkDelete).toHaveBeenCalledOnceWith([20, 19]);
    expect(transactionService.delete).not.toHaveBeenCalled();
  });

  it('shows the HTTP status when the server returns an unexpected error', () => {
    transactionService.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500 })),
    );
    const newTransaction = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Transaksi Baru'));
    newTransaction?.click();
    fixture.detectChanges();

    const selects = fixture.nativeElement.querySelectorAll('form select') as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'Perangkat Komputer';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    selects[1].value = '1';
    selects[1].dispatchEvent(new Event('change'));
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('HTTP 500');
    expect(fixture.nativeElement.textContent).toContain('Periksa log backend.');
  });
});
