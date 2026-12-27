using FluentValidation;
using static Budget.Application.BudgetDTO;

namespace Budget.Application;

public class BudgetItemDtoValidator : AbstractValidator<BudgetItemDto>
{
    public BudgetItemDtoValidator()
    {
        RuleFor(i => i.Quantity)
            .GreaterThanOrEqualTo(0).WithMessage("A quantidade do item não pode ser negativa.");

        RuleFor(i => i.UnitPrice)
            .GreaterThanOrEqualTo(0).WithMessage("O preço unitário do item não pode ser negativo.");
    }
}

public class CreateBudgetRequestValidator : AbstractValidator<CreateBudgetRequest>
{
    public CreateBudgetRequestValidator()
    {
        RuleFor(u => u.Title)
            .NotEmpty().WithMessage("O título deve ser preenchido.");

        RuleFor(u => u.Amount)
            .GreaterThanOrEqualTo(0).WithMessage("O valor não pode ser negativo.");

        RuleForEach(u => u.Items)
            .SetValidator(new BudgetItemDtoValidator())
            .When(u => u.Items is not null);
    }
}

public class UpdateBudgetRequestValidator : AbstractValidator<UpdateBudgetRequest>
{
    public UpdateBudgetRequestValidator()
    {
        RuleFor(u => u.Title)
            .NotEmpty().WithMessage("O título é obrigatório.");

        RuleFor(u => u.Amount)
            .GreaterThanOrEqualTo(0).WithMessage("O valor não pode ser negativo.");

        RuleForEach(u => u.Items)
            .SetValidator(new BudgetItemDtoValidator())
            .When(u => u.Items is not null);
    }
}
