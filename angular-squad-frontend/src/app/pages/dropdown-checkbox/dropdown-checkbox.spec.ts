import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { Barang, BarangService } from '../../services/barang.service';
import { DropdownCheckbox } from './dropdown-checkbox';

describe('DropdownCheckbox', () => {
  let fixture: ComponentFixture<DropdownCheckbox>;
  let barangService: jasmine.SpyObj<BarangService>;

  const barangs: Barang[] = [
    { id: 1, namaBarang: 'Keyboard', kategoriBarang: 'Perangkat Komputer', stok: 12, harga: 250000 },
    { id: 2, namaBarang: 'Mouse', kategoriBarang: 'Perangkat Komputer', stok: 24, harga: 125000 },
  ];

  beforeEach(async () => {
    barangService = jasmine.createSpyObj<BarangService>('BarangService', [
      'getAll',
      'create',
      'update',
      'delete',
    ]);
    barangService.getAll.and.returnValue(of(barangs));

    await TestBed.configureTestingModule({
      imports: [DropdownCheckbox],
      providers: [{ provide: BarangService, useValue: barangService }],
    }).compileComponents();

    fixture = TestBed.createComponent(DropdownCheckbox);
    fixture.detectChanges();
  });

  it('loads database items and filters them with substring autocomplete', () => {
    expect(barangService.getAll).toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Keyboard');
    expect(fixture.nativeElement.textContent).toContain('Mouse');

    const search = fixture.nativeElement.querySelector('#item-search') as HTMLInputElement;
    search.value = 'eyb';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Keyboard');
    expect(fixture.nativeElement.textContent).not.toContain('Mouse');
    expect(fixture.nativeElement.querySelector('[role="option"]').textContent).toContain(
      'Keyboard',
    );

    (fixture.nativeElement.querySelector('[role="option"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
  });

  it('shows a third category with its own cascading item options', () => {
    const selects = fixture.nativeElement.querySelectorAll(
      'form select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(Array.from(selects[0].options).map((option) => option.textContent?.trim())).toEqual([
      'Pilih kategori',
      'Perangkat Komputer',
      'Aksesoris',
      'Media Penyimpanan',
    ]);

    selects[0].value = 'storage';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(Array.from(selects[1].options).map((option) => option.textContent?.trim())).toEqual([
      'Pilih barang',
      'Flash Drive',
      'Hard Disk Eksternal',
      'SSD Eksternal',
    ]);
  });

  it('creates a barang record through the database service', () => {
    const created: Barang = {
      id: 3,
      namaBarang: 'Monitor',
      kategoriBarang: 'Perangkat Komputer',
      stok: 5,
      harga: 1500000,
    };
    barangService.create.and.returnValue(of(created));

    const selects = fixture.nativeElement.querySelectorAll(
      'form select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(selects[1].disabled).toBeTrue();
    selects[0].value = 'peripherals';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(selects[1].disabled).toBeFalse();
    expect(Array.from(selects[1].options).map((option) => option.value)).toEqual(['', 'monitor']);
    selects[1].value = 'monitor';
    selects[1].dispatchEvent(new Event('change'));

    const inputs = fixture.nativeElement.querySelectorAll(
      'form input',
    ) as NodeListOf<HTMLInputElement>;
    inputs[0].value = '5';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '1500000';
    inputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(barangService.create).toHaveBeenCalledWith({
      namaBarang: 'Monitor',
      kategoriBarang: 'Perangkat Komputer',
      stok: 5,
      harga: 1500000,
    });
    expect(fixture.nativeElement.textContent).toContain('Monitor');
    expect(fixture.nativeElement.textContent).toContain('1 dipilih dari 3 barang');
    expect(Array.from(selects[1].options).map((option) => option.value)).toEqual(['']);
  });

  it('updates and deletes a row through the database service', () => {
    barangService.update.and.returnValue(of(void 0));
    barangService.delete.and.returnValue(of(void 0));

    (
      fixture.nativeElement.querySelector('button[aria-label="Edit Keyboard"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    const name = fixture.nativeElement.querySelector('#edit-name-1') as HTMLInputElement;
    name.value = 'Gaming Keyboard';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const rowButtons = fixture.nativeElement.querySelectorAll(
      'tbody tr:first-child button',
    ) as NodeListOf<HTMLButtonElement>;
    rowButtons[0].click();
    fixture.detectChanges();

    expect(barangService.update).toHaveBeenCalledWith(1, {
      namaBarang: 'Gaming Keyboard',
      kategoriBarang: 'Perangkat Komputer',
      stok: 12,
      harga: 250000,
    });
    expect(fixture.nativeElement.textContent).toContain('Gaming Keyboard');

    (
      fixture.nativeElement.querySelector(
        'button[aria-label="Hapus Gaming Keyboard"]',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(barangService.delete).toHaveBeenCalledWith(1);
    expect(fixture.nativeElement.textContent).not.toContain('Gaming Keyboard');
  });

  it('shows bulk delete after checking two rows and deletes both records', () => {
    barangService.delete.and.returnValue(of(void 0));

    const checkboxes = fixture.nativeElement.querySelectorAll(
      'tbody input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;
    checkboxes[0].click();
    checkboxes[1].click();
    fixture.detectChanges();

    const bulkDelete = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes('Hapus 2 barang terpilih'));
    expect(bulkDelete).toBeDefined();
    bulkDelete?.click();
    fixture.detectChanges();

    expect(barangService.delete).toHaveBeenCalledWith(1);
    expect(barangService.delete).toHaveBeenCalledWith(2);
    expect(fixture.nativeElement.textContent).toContain('Belum ada barang di table_barang.');
  });

  it('selects and deselects all currently displayed rows from the header checkbox', () => {
    const selectAll = fixture.nativeElement.querySelector('#select-all-barang') as HTMLInputElement;
    const rowCheckboxes = fixture.nativeElement.querySelectorAll(
      'tbody input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;

    selectAll.click();
    fixture.detectChanges();

    expect(Array.from(rowCheckboxes).every((checkbox) => checkbox.checked)).toBeTrue();
    expect(selectAll.checked).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('2 dipilih dari 2 barang');

    selectAll.click();
    fixture.detectChanges();

    expect(Array.from(rowCheckboxes).every((checkbox) => !checkbox.checked)).toBeTrue();
    expect(selectAll.checked).toBeFalse();
    expect(fixture.nativeElement.textContent).toContain('0 dipilih dari 2 barang');
  });

  it('selects only the rows currently visible after searching', () => {
    const search = fixture.nativeElement.querySelector('#item-search') as HTMLInputElement;
    search.value = 'key';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const selectAll = fixture.nativeElement.querySelector('#select-all-barang') as HTMLInputElement;
    selectAll.click();
    fixture.detectChanges();

    expect(selectAll.checked).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('1 dipilih dari 2 barang');
    const visibleCheckboxes = fixture.nativeElement.querySelectorAll(
      'tbody input[type="checkbox"]',
    ) as NodeListOf<HTMLInputElement>;
    expect(visibleCheckboxes.length).toBe(1);
    expect(visibleCheckboxes[0].checked).toBeTrue();
  });
});
