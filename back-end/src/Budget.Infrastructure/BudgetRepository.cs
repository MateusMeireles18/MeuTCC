using Budget.Domain;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using BudgetEntity = Budget.Domain.Budget;

namespace Budget.Infrastructure
{
    public class BudgetRepository : IBudgetRepository
    {
        private readonly BudgetsDbContext _context;

        public BudgetRepository(BudgetsDbContext context)
        {
            _context = context;
        }

        public async Task<BudgetEntity?> GetByIdAsync(Guid id, CancellationToken ct = default)
            => await _context.Budgets
                .Include(b => b.Items)
                .FirstOrDefaultAsync(b => b.Id == id, ct);

        public async Task<IEnumerable<BudgetEntity>> GetAllAsync(CancellationToken ct = default)
            => await _context.Budgets
                .Include(b => b.Items)
                .AsNoTracking()
                .OrderByDescending(b => b.CreatedAt)
                .ToListAsync(ct);

        public async Task AddAsync(BudgetEntity budget, CancellationToken ct = default)
        {
            await _context.Budgets.AddAsync(budget, ct);
            await _context.SaveChangesAsync(ct);
        }

        public async Task UpdateAsync(BudgetEntity budget, CancellationToken ct = default)
        {
            // Como o orçamento já foi carregado rastreado com .Include(b => b.Items),
            // o EF Core detecta automaticamente os itens removidos e os novos itens adicionados.
            await _context.SaveChangesAsync(ct);
        }

        public async Task DeleteAsync(Guid id, CancellationToken ct = default)
        {
            var budget = await GetByIdAsync(id, ct);
            if (budget != null)
            {
                _context.Budgets.Remove(budget);
                await _context.SaveChangesAsync(ct);
            }
        }
    }
}
