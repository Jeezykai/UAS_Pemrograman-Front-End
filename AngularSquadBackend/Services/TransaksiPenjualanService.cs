using AngularSquadBackend.Data;
using AngularSquadBackend.Dtos;
using AngularSquadBackend.Models;
using Microsoft.EntityFrameworkCore;

namespace AngularSquadBackend.Services;

public sealed class TransaksiPenjualanService(AppDbContext dbContext) : ITransaksiPenjualanService
{
    private const decimal PpnRate = 0.025m;

    public async Task<IReadOnlyList<TransaksiPenjualanResponse>> GetAllAsync(
        CancellationToken cancellationToken)
    {
        var transactions = await dbContext.TransaksiPenjualans
            .AsNoTracking()
            .Include(transaction => transaction.Details)
            .OrderByDescending(transaction => transaction.Tanggal)
            .ThenByDescending(transaction => transaction.Id)
            .ToListAsync(cancellationToken);

        return transactions.Select(Map).ToArray();
    }

    public async Task<TransaksiPenjualanResponse?> GetByIdAsync(
        int id,
        CancellationToken cancellationToken)
    {
        var transaction = await dbContext.TransaksiPenjualans
            .AsNoTracking()
            .Include(item => item.Details)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);

        return transaction is null ? null : Map(transaction);
    }

    public async Task<TransaksiPenjualanResponse> CreateAsync(
        CreateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken)
    {
        await using var databaseTransaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var details = await ReserveItemsAsync(request.Items, cancellationToken);
        var transaction = BuildTransaction(details);
        dbContext.TransaksiPenjualans.Add(transaction);
        await dbContext.SaveChangesAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);
        return Map(transaction);
    }

    public async Task<TransaksiPenjualanResponse?> UpdateAsync(
        int id,
        UpdateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken)
    {
        await using var databaseTransaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var transaction = await dbContext.TransaksiPenjualans
            .Include(item => item.Details)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (transaction is null)
        {
            return null;
        }

        await RestoreItemsAsync(transaction.Details, cancellationToken);
        var details = await ReserveItemsAsync(request.Items, cancellationToken);
        transaction.Details.Clear();
        foreach (var detail in details)
        {
            transaction.Details.Add(detail);
        }

        SetAmounts(transaction, transaction.Details);
        await dbContext.SaveChangesAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);
        return Map(transaction);
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken cancellationToken)
    {
        await using var databaseTransaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var transaction = await dbContext.TransaksiPenjualans
            .Include(item => item.Details)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (transaction is null)
        {
            return false;
        }

        await RestoreItemsAsync(transaction.Details, cancellationToken);
        dbContext.TransaksiPenjualans.Remove(transaction);
        await dbContext.SaveChangesAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<bool> BulkDeleteAsync(
        IReadOnlyList<int> ids,
        CancellationToken cancellationToken)
    {
        var distinctIds = ids.Distinct().ToList();
        if (distinctIds.Count != ids.Count)
        {
            throw new ArgumentException("ID transaksi tidak boleh duplikat.", nameof(ids));
        }

        await using var databaseTransaction =
            await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var transactions = await dbContext.TransaksiPenjualans
            .Include(item => item.Details)
            .Where(item => distinctIds.Contains(item.Id))
            .ToListAsync(cancellationToken);
        if (transactions.Count != distinctIds.Count)
        {
            return false;
        }

        await RestoreItemsAsync(
            transactions.SelectMany(item => item.Details).ToArray(),
            cancellationToken);
        dbContext.TransaksiPenjualans.RemoveRange(transactions);
        await dbContext.SaveChangesAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);
        return true;
    }

    private async Task<List<DetailTransaksiPenjualan>> ReserveItemsAsync(
        IReadOnlyList<TransaksiPenjualanItemRequest> requestedItems,
        CancellationToken cancellationToken)
    {
        if (requestedItems.Count == 0)
        {
            throw new ArgumentException("Transaksi harus memiliki setidaknya satu barang.");
        }

        var quantities = requestedItems
            .GroupBy(item => item.BarangId)
            .Select(group => new { BarangId = group.Key, Jumlah = group.Sum(item => item.Jumlah) })
            .OrderBy(item => item.BarangId)
            .ToArray();
        if (quantities.Any(item => item.Jumlah > 100000))
        {
            throw new ArgumentException("Jumlah barang per transaksi tidak boleh melebihi 100000.");
        }

        var barangIds = quantities.Select(item => item.BarangId).ToList();
        var barangs = await dbContext.Barangs
            .AsNoTracking()
            .Where(barang => barangIds.Contains(barang.Id))
            .ToDictionaryAsync(barang => barang.Id, cancellationToken);
        if (barangs.Count != barangIds.Count)
        {
            throw new KeyNotFoundException("Salah satu barang yang dipilih tidak ditemukan.");
        }

        var details = new List<DetailTransaksiPenjualan>(quantities.Length);
        foreach (var item in quantities)
        {
            var affected = await dbContext.Barangs
                .Where(barang => barang.Id == item.BarangId && barang.Stok >= item.Jumlah)
                .ExecuteUpdateAsync(
                    setters => setters.SetProperty(barang => barang.Stok, barang => barang.Stok - item.Jumlah),
                    cancellationToken);
            if (affected == 0)
            {
                throw new InsufficientStockException(
                    $"Stok barang '{barangs[item.BarangId].NamaBarang}' tidak mencukupi.");
            }

            var barang = barangs[item.BarangId];
            details.Add(new DetailTransaksiPenjualan
            {
                BarangId = barang.Id,
                KategoriBarang = barang.KategoriBarang,
                NamaBarang = barang.NamaBarang,
                Jumlah = item.Jumlah,
                HargaSatuan = barang.Harga,
                Subtotal = decimal.Round(barang.Harga * item.Jumlah, 2, MidpointRounding.AwayFromZero),
            });
        }

        return details;
    }

    private async Task RestoreItemsAsync(
        IEnumerable<DetailTransaksiPenjualan> details,
        CancellationToken cancellationToken)
    {
        foreach (var item in details.GroupBy(detail => detail.BarangId))
        {
            var quantity = item.Sum(detail => detail.Jumlah);
            await dbContext.Barangs
                .Where(barang => barang.Id == item.Key)
                .ExecuteUpdateAsync(
                    setters => setters.SetProperty(barang => barang.Stok, barang => barang.Stok + quantity),
                    cancellationToken);
        }
    }

    private static TransaksiPenjualan BuildTransaction(
        ICollection<DetailTransaksiPenjualan> details)
    {
        var transaction = new TransaksiPenjualan
        {
            Tanggal = DateOnly.FromDateTime(DateTime.Today),
        };
        foreach (var detail in details)
        {
            transaction.Details.Add(detail);
        }

        SetAmounts(transaction, transaction.Details);
        return transaction;
    }

    private static void SetAmounts(
        TransaksiPenjualan transaction,
        IEnumerable<DetailTransaksiPenjualan> details)
    {
        transaction.Subtotal = decimal.Round(details.Sum(item => item.Subtotal), 2);
        transaction.Ppn = decimal.Round(
            transaction.Subtotal * PpnRate,
            2,
            MidpointRounding.AwayFromZero);
        transaction.Total = transaction.Subtotal + transaction.Ppn;
    }

    private static TransaksiPenjualanResponse Map(TransaksiPenjualan transaction) =>
        new(
            transaction.Id,
            transaction.Tanggal,
            transaction.Subtotal,
            transaction.Ppn,
            transaction.Total,
            transaction.Details
                .OrderBy(item => item.Id)
                .Select(item => new DetailTransaksiPenjualanResponse(
                    item.Id,
                    item.BarangId,
                    item.KategoriBarang,
                    item.NamaBarang,
                    item.Jumlah,
                    item.HargaSatuan,
                    item.Subtotal))
                .ToArray());
}
