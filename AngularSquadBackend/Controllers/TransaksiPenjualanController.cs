using AngularSquadBackend.Dtos;
using AngularSquadBackend.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AngularSquadBackend.Controllers;

/// <summary>Creates and manages sales transactions and inventory stock.</summary>
[ApiController]
[Route("api/transaksi-penjualan")]
[Authorize]
public sealed class TransaksiPenjualanController(
    ITransaksiPenjualanService transaksiService) : ControllerBase
{
    /// <summary>Gets all sales transactions.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<TransaksiPenjualanResponse>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TransaksiPenjualanResponse>>> GetAll(
        CancellationToken cancellationToken) =>
        Ok(await transaksiService.GetAllAsync(cancellationToken));

    /// <summary>Gets one sales transaction.</summary>
    [HttpGet("{id:int}")]
    [ProducesResponseType<TransaksiPenjualanResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TransaksiPenjualanResponse>> GetById(
        int id,
        CancellationToken cancellationToken)
    {
        var transaction = await transaksiService.GetByIdAsync(id, cancellationToken);
        return transaction is null ? NotFound() : Ok(transaction);
    }

    /// <summary>Creates a sales transaction and deducts its items from inventory.</summary>
    [HttpPost]
    [ProducesResponseType<TransaksiPenjualanResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TransaksiPenjualanResponse>> Create(
        CreateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var transaction = await transaksiService.CreateAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetById), new { id = transaction.Id }, transaction);
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Data transaksi tidak valid.", Detail = exception.Message });
        }
        catch (KeyNotFoundException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Barang tidak ditemukan.", Detail = exception.Message });
        }
        catch (InsufficientStockException exception)
        {
            return Conflict(new ProblemDetails { Title = "Stok tidak mencukupi.", Detail = exception.Message });
        }
    }

    /// <summary>Replaces transaction items and updates inventory stock.</summary>
    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Update(
        int id,
        UpdateTransaksiPenjualanRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var transaction = await transaksiService.UpdateAsync(id, request, cancellationToken);
            return transaction is null ? NotFound() : NoContent();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Data transaksi tidak valid.", Detail = exception.Message });
        }
        catch (KeyNotFoundException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Barang tidak ditemukan.", Detail = exception.Message });
        }
        catch (InsufficientStockException exception)
        {
            return Conflict(new ProblemDetails { Title = "Stok tidak mencukupi.", Detail = exception.Message });
        }
    }

    /// <summary>Deletes a transaction and returns its items to inventory.</summary>
    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken) =>
        await transaksiService.DeleteAsync(id, cancellationToken) ? NoContent() : NotFound();

    /// <summary>Deletes several transactions in one operation.</summary>
    [HttpPost("bulk-delete")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> BulkDelete(
        BulkDeleteTransaksiPenjualanRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            return await transaksiService.BulkDeleteAsync(request.Ids, cancellationToken)
                ? NoContent()
                : NotFound();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "ID transaksi tidak valid.", Detail = exception.Message });
        }
    }
}
