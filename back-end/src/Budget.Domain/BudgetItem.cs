namespace Budget.Domain;

public class BudgetItem
{
    public Guid Id { get; private set; }
    public Guid BudgetId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public int Quantity { get; private set; }
    public decimal UnitPrice { get; private set; }
    public string Type { get; private set; } = "peca";

    private BudgetItem() { }

    public static BudgetItem Create(Guid budgetId, string name, int quantity, decimal unitPrice, string? type)
    {
        if (quantity < 1)
            quantity = 1;

        if (unitPrice < 0)
            throw new DomainException("O preço unitário do item não pode ser negativo.");

        var normalizedType = string.Equals(type, "servico", StringComparison.OrdinalIgnoreCase)
            ? "servico"
            : "peca";

        return new BudgetItem
        {
            Id = Guid.NewGuid(),
            BudgetId = budgetId,
            Name = name?.Trim() ?? string.Empty,
            Quantity = normalizedType == "servico" ? 1 : quantity,
            UnitPrice = unitPrice,
            Type = normalizedType
        };
    }

    public decimal Subtotal => Quantity * UnitPrice;
}
