using Budget.Domain;
using Microsoft.EntityFrameworkCore;
using BudgetEntity = Budget.Domain.Budget;

namespace Budget.Infrastructure;

public class BudgetsDbContext : DbContext
{
    public BudgetsDbContext(DbContextOptions<BudgetsDbContext> options) : base(options) { }

    public DbSet<BudgetEntity> Budgets => Set<BudgetEntity>();
    public DbSet<BudgetItem> BudgetItems => Set<BudgetItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<BudgetEntity>(builder =>
        {
            builder.ToTable("Budgets");
            builder.HasKey(p => p.Id);
            builder.Property(p => p.Id).ValueGeneratedNever();
            builder.Property(p => p.Title).IsRequired();
            builder.Property(p => p.Description).HasDefaultValue(string.Empty);
            builder.Property(p => p.Plate).HasDefaultValue(string.Empty);
            builder.Property(p => p.CustomerName).HasDefaultValue(string.Empty);
            builder.Property(p => p.CustomerPhone).HasDefaultValue(string.Empty);
            builder.Property(p => p.Status).HasDefaultValue("Pendente");
            builder.Property(p => p.Amount);

            builder.HasMany(p => p.Items)
                   .WithOne()
                   .HasForeignKey(i => i.BudgetId)
                   .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<BudgetItem>(builder =>
        {
            builder.ToTable("BudgetItems");
            builder.HasKey(i => i.Id);
            builder.Property(i => i.Id).ValueGeneratedNever();
            builder.Property(i => i.BudgetId).IsRequired();
            builder.Property(i => i.Name).IsRequired();
            builder.Property(i => i.Quantity).HasDefaultValue(1);
            builder.Property(i => i.UnitPrice);
            builder.Property(i => i.Type).HasDefaultValue("peca");
            builder.Ignore(i => i.Subtotal);
        });
    }
}
