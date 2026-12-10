namespace AngularSquadBackend.Models;

public class TransaksiPenjualan
{
    public int Id { get; set; }

    public DateOnly Tanggal { get; set; }

    public decimal Subtotal { get; set; }

    public decimal Ppn { get; set; }

    public decimal Total { get; set; }

    public ICollection<DetailTransaksiPenjualan> Details { get; set; } = [];
}
