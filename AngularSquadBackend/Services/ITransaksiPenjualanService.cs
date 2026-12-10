using AngularSquadBackend.Dtos;

namespace AngularSquadBackend.Services;

public interface ITransaksiPenjualanService
{
    Task<IReadOnlyList<TransaksiPenjualanResponse>> GetAllAsync(CancellationToken cancellationToken);

    Task<TransaksiPenjualanResponse?> GetByIdAsync(int id, CancellationToken cancellationToken);

    Task<TransaksiPenjualanResponse> CreateAsync(
        CreateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken);

    Task<TransaksiPenjualanResponse?> UpdateAsync(
        int id,
        UpdateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken);

    Task<bool> DeleteAsync(int id, CancellationToken cancellationToken);

    Task<bool> BulkDeleteAsync(
        IReadOnlyList<int> ids,
        CancellationToken cancellationToken);
}
