namespace Budget.Domain;

public class Budget
{
    public Guid Id { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public string Plate { get; private set; } = string.Empty;
    public string CustomerName { get; private set; } = string.Empty;
    public string CustomerPhone { get; private set; } = string.Empty;
    public string Status { get; private set; } = "Pendente";
    public decimal Amount { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public DateTime? UpdateAt { get; private set; }

    public List<BudgetItem> Items { get; private set; } = new();

    private Budget() { }

    public static Budget Create(
        string title,
        string? description,
        decimal amount,
        string? plate = null,
        string? customerName = null,
        string? customerPhone = null,
        string? status = null,
        IEnumerable<(string Name, int Quantity, decimal UnitPrice, string? Type)>? items = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new DomainException("O título é obrigatório");
        if (amount < 0)
            throw new DomainException("O valor não pode ser negativo");

        var budget = new Budget
        {
            Id = Guid.NewGuid(),
            Title = title.Trim(),
            Description = description ?? string.Empty,
            Plate = (plate ?? string.Empty).Trim().ToUpperInvariant(),
            CustomerName = (customerName ?? string.Empty).Trim(),
            CustomerPhone = (customerPhone ?? string.Empty).Trim(),
            Status = NormalizeStatus(status),
            Amount = amount,
            CreatedAt = DateTime.UtcNow
        };

        if (items != null)
        {
            budget.SetItems(items);
        }

        return budget;
    }

    public void Update(
        string title,
        string? description,
        decimal amount,
        string? plate = null,
        string? customerName = null,
        string? customerPhone = null,
        string? status = null,
        IEnumerable<(string Name, int Quantity, decimal UnitPrice, string? Type)>? items = null)
    {
        if (string.IsNullOrWhiteSpace(title))
            throw new DomainException("O título é obrigatório");
        if (amount < 0)
            throw new DomainException("O valor não pode ser negativo");

        Title = title.Trim();
        Description = description ?? string.Empty;
        Plate = (plate ?? string.Empty).Trim().ToUpperInvariant();
        CustomerName = (customerName ?? string.Empty).Trim();
        CustomerPhone = (customerPhone ?? string.Empty).Trim();
        Status = NormalizeStatus(status);
        Amount = amount;
        UpdateAt = DateTime.UtcNow;

        if (items != null)
        {
            SetItems(items);
        }
    }

    public void SetItems(IEnumerable<(string Name, int Quantity, decimal UnitPrice, string? Type)> items)
    {
        Items.Clear();
        foreach (var item in items)
        {
            Items.Add(BudgetItem.Create(Id, item.Name, item.Quantity, item.UnitPrice, item.Type));
        }

        if (Items.Count > 0)
        {
            Amount = Items.Sum(i => i.Subtotal);
        }
    }

    private static string NormalizeStatus(string? status)
    {
        return status?.Trim() switch
        {
            "Aprovado" => "Aprovado",
            "Concluido" => "Concluido",
            _ => "Pendente"
        };
    }
}
