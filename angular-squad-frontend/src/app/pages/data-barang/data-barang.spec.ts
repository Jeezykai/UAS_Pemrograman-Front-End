import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Barang, BarangService } from '../../services/barang.service';
import { DataBarang } from './data-barang';

describe('DataBarang', () => {
  let fixture: ComponentFixture<DataBarang>;
  let barangService: jasmine.SpyObj<BarangService>;

  const barangs: Barang[] = [
    { id: 1, namaBarang: 'Keyboard', kategoriBarang: 'Komputer', harga: 250000, stok: 12 },
    { id: 2, namaBarang: 'Mouse', kategoriBarang: 'Komputer', harga: 125000, stok: 24 },
  ];

  beforeEach(async () => {
    barangService = jasmine.createSpyObj<BarangService>(
      'BarangService',
      ['getAll', 'create', 'update', 'delete', 'bulkDelete'],
    );
    barangService.getAll.and.returnValue(of(barangs));

    await TestBed.configureTestingModule({
      imports: [DataBarang],
      providers: [{ provide: BarangService, useValue: barangService }],
    }).compileComponents();

    fixture = TestBed.createComponent(DataBarang);
    fixture.detectChanges();
  });

  it('loads master items and filters the data table', () => {
    expect(barangService.getAll).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Keyboard');
    expect(fixture.nativeElement.textContent).toContain('Mouse');

    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'Komputer';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);

    search.value = 'Keyboard';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(1);
    expect(fixture.nativeElement.textContent).not.toContain('Mouse');
  });

  it('creates a new master item through the REST service', () => {
    const created: Barang = {
      id: 3,
      namaBarang: 'Monitor',
      kategoriBarang: 'Komputer',
      harga: 1500000,
      stok: 5,
    };
    barangService.create.and.returnValue(of(created));
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    );
    buttons.find((button) => button.textContent?.includes('Tambah Barang'))?.click();
    fixture.detectChanges();

    const fields = fixture.nativeElement.querySelectorAll(
      'form input',
    ) as NodeListOf<HTMLInputElement>;
    fields[0].value = 'Monitor';
    fields[0].dispatchEvent(new Event('input'));
    fields[1].value = 'Komputer';
    fields[1].dispatchEvent(new Event('input'));
    fields[2].value = '5';
    fields[2].dispatchEvent(new Event('input'));
    fields[3].value = '1500000';
    fields[3].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(barangService.create).toHaveBeenCalledWith({
      namaBarang: 'Monitor',
      kategoriBarang: 'Komputer',
      stok: 5,
      harga: 1500000,
    });
    expect(fixture.nativeElement.textContent).toContain('Monitor');
  });

  it('sends selected rows through one atomic bulk-delete request', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    barangService.bulkDelete.and.returnValue(of(void 0));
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

    expect(barangService.bulkDelete).toHaveBeenCalledOnceWith([1, 2]);
    expect(barangService.delete).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Belum ada barang.');
  });
});
