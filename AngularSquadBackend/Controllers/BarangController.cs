using System.ComponentModel.DataAnnotations;
using AngularSquadBackend.Data;
using AngularSquadBackend.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AngularSquadBackend.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class BarangController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<BarangResponse>>> GetAll(CancellationToken cancellationToken)
    {
        var barangs = await dbContext.Barangs
            .AsNoTracking()
            .OrderBy(barang => barang.Id)
            .Select(barang => new BarangResponse(
                barang.Id,
                barang.NamaBarang,
                barang.KategoriBarang,
                barang.Stok,
                barang.Harga))
            .ToListAsync(cancellationToken);

        return Ok(barangs);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<BarangResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs.FindAsync([id], cancellationToken);
        return barang is null
            ? NotFound()
            : Ok(new BarangResponse(
                barang.Id,
                barang.NamaBarang,
                barang.KategoriBarang,
                barang.Stok,
                barang.Harga));
    }

    [HttpPost]
    public async Task<ActionResult<BarangResponse>> Create(
        BarangRequest request,
        CancellationToken cancellationToken)
    {
        var barang = new Barang
        {
            NamaBarang = request.NamaBarang.Trim(),
            KategoriBarang = request.KategoriBarang?.Trim() is { Length: > 0 } category
                ? category
                : "Lainnya",
            Stok = request.Stok,
            Harga = request.Harga,
        };
        dbContext.Barangs.Add(barang);
        await dbContext.SaveChangesAsync(cancellationToken);

        var response = new BarangResponse(
            barang.Id,
            barang.NamaBarang,
            barang.KategoriBarang,
            barang.Stok,
            barang.Harga);
        return CreatedAtAction(nameof(GetById), new { id = barang.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(
        int id,
        BarangRequest request,
        CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs.FindAsync([id], cancellationToken);
        if (barang is null)
        {
            return NotFound();
        }

        barang.NamaBarang = request.NamaBarang.Trim();
        barang.KategoriBarang = request.KategoriBarang?.Trim() is { Length: > 0 } category
            ? category
            : "Lainnya";
        barang.Stok = request.Stok;
        barang.Harga = request.Harga;
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Deletes an unused barang master record.</summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs.FindAsync([id], cancellationToken);
        if (barang is null)
        {
            return NotFound();
        }

        var isUsedByTransaction = await dbContext.DetailTransaksiPenjualans
            .AnyAsync(detail => detail.BarangId == id, cancellationToken);
        if (isUsedByTransaction)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Barang tidak dapat dihapus.",
                Detail = "Barang sudah tercatat pada transaksi penjualan.",
            });
        }

        dbContext.Barangs.Remove(barang);
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Deletes several unused barang records atomically.</summary>
    [HttpPost("bulk-delete")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> BulkDelete(
        BulkDeleteBarangRequest request,
        CancellationToken cancellationToken)
    {
        var ids = request.Ids.Distinct().ToList();
        if (ids.Count != request.Ids.Count)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "ID barang tidak valid.",
                Detail = "Daftar ID tidak boleh berisi duplikat.",
            });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var barangs = await dbContext.Barangs
            .Where(barang => ids.Contains(barang.Id))
            .ToListAsync(cancellationToken);
        if (barangs.Count != ids.Count)
        {
            return NotFound();
        }

        var containsSoldItem = await dbContext.DetailTransaksiPenjualans
            .AnyAsync(detail => ids.Contains(detail.BarangId), cancellationToken);
        if (containsSoldItem)
        {
            return Conflict(new ProblemDetails
            {
                Title = "Barang tidak dapat dihapus.",
                Detail = "Satu atau beberapa barang sudah tercatat pada transaksi penjualan.",
            });
        }

        dbContext.Barangs.RemoveRange(barangs);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Payload containing barang identifiers for one atomic bulk delete.</summary>
    public sealed record BulkDeleteBarangRequest
    {
        [Required, MinLength(1), MaxLength(100)]
        public required IReadOnlyList<int> Ids { get; init; }
    }

    /// <summary>Input data for creating or updating a barang master record.</summary>
    public sealed record BarangRequest(
        [Required, StringLength(160, MinimumLength = 1)]
        string NamaBarang,
        [StringLength(100)]
        string? KategoriBarang,
        [Range(0, int.MaxValue)]
        int Stok,
        decimal Harga) : IValidatableObject
    {
        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(NamaBarang))
            {
                yield return new ValidationResult(
                    "Nama barang wajib diisi.",
                    [nameof(NamaBarang)]);
            }

            if (Harga < 0 || Harga > 9999999999.99m)
            {
                yield return new ValidationResult(
                    "Harga harus di antara 0 dan 9999999999.99.",
                    [nameof(Harga)]);
            }
        }
    }

    /// <summary>Barang master data returned by the REST API.</summary>
    public sealed record BarangResponse(
        int Id,
        string NamaBarang,
        string KategoriBarang,
        int Stok,
        decimal Harga);
}
