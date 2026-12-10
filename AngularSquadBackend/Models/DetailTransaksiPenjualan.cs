namespace AngularSquadBackend.Models;

public class DetailTransaksiPenjualan
{
    public int Id { get; set; }

    public int TransaksiPenjualanId { get; set; }

    public int BarangId { get; set; }

    public required string KategoriBarang { get; set; }

    public required string NamaBarang { get; set; }

    public int Jumlah { get; set; }

    public decimal HargaSatuan { get; set; }

    public decimal Subtotal { get; set; }

    public TransaksiPenjualan TransaksiPenjualan { get; set; } = null!;

    public Barang Barang { get; set; } = null!;
}
