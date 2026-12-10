using System.ComponentModel.DataAnnotations;

namespace AngularSquadBackend.Models;

public class Barang
{
    public int Id { get; set; }

    [Required, MaxLength(160)]
    public required string NamaBarang { get; set; }

    [Required, MaxLength(100)]
    public string KategoriBarang { get; set; } = "Lainnya";

    public decimal Harga { get; set; }

    public int Stok { get; set; }
}