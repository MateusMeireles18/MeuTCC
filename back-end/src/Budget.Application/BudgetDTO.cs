using System;
using System.Collections.Generic;

namespace Budget.Application
{
    public class BudgetDTO
    {
        public record BudgetItemDto(
            string Name,
            int Quantity,
            decimal UnitPrice,
            string? Type = "peca"
        );

        public record BudgetItemResponse(
            Guid Id,
            string Name,
            int Quantity,
            decimal UnitPrice,
            string Type,
            decimal Subtotal
        );

        public record CreateBudgetRequest(
            string Title,
            string? Description,
            decimal Amount,
            string? Plate = null,
            string? CustomerName = null,
            string? CustomerPhone = null,
            string? Status = "Pendente",
            List<BudgetItemDto>? Items = null
        );

        public record UpdateBudgetRequest(
            Guid Id,
            string Title,
            string? Description,
            decimal Amount,
            string? Plate = null,
            string? CustomerName = null,
            string? CustomerPhone = null,
            string? Status = "Pendente",
            List<BudgetItemDto>? Items = null
        );

        public record BudgetResponse(
            Guid Id,
            string Title,
            string? Description,
            string Plate,
            string CustomerName,
            string CustomerPhone,
            string Status,
            decimal Amount,
            DateTime CreatedAt,
            DateTime? UpdatedAt,
            List<BudgetItemResponse> Items
        );
    }
}
