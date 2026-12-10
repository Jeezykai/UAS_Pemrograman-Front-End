using System.ComponentModel.DataAnnotations;

namespace AngularSquadBackend.Dtos;

/// <summary>One inventory item and quantity in a sales transaction.</summary>
public sealed record TransaksiPenjualanItemRequest(
    [param: Range(1, int.MaxValue)] int BarangId,
    [param: Range(1, 100000)] int Jumlah);

/// <summary>Payload for creating a sales transaction.</summary>
public sealed record CreateTransaksiPenjualanRequest
{
    [Required, MinLength(1), MaxLength(100)]
    public required IReadOnlyList<TransaksiPenjualanItemRequest> Items { get; init; }
}

/// <summary>Payload for replacing the items in a sales transaction.</summary>
public sealed record UpdateTransaksiPenjualanRequest
{
    [Required, MinLength(1), MaxLength(100)]
    public required IReadOnlyList<TransaksiPenjualanItemRequest> Items { get; init; }
}

/// <summary>A sales transaction with its tax and item snapshots.</summary>
public sealed record TransaksiPenjualanResponse(
    int Id,
    DateOnly Tanggal,
    decimal Subtotal,
    decimal Ppn,
    decimal Total,
    IReadOnlyList<DetailTransaksiPenjualanResponse> Items);

/// <summary>An item snapshot recorded at the time of sale.</summary>
public sealed record DetailTransaksiPenjualanResponse(
    int Id,
    int BarangId,
    string KategoriBarang,
    string NamaBarang,
    int Jumlah,
    decimal HargaSatuan,
    decimal Subtotal);

/// <summary>Payload containing transaction identifiers for bulk deletion.</summary>
public sealed record BulkDeleteTransaksiPenjualanRequest
{
    [Required, MinLength(1), MaxLength(100)]
    public required IReadOnlyList<int> Ids { get; init; }
}
