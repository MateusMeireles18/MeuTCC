using Budget.Application;
using Budget.Domain;
using Budget.Infrastructure;
using FluentValidation;
using FluentValidation.AspNetCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Porta configurável via variável de ambiente para deploy, com fallback local em 5042
var port = Environment.GetEnvironmentVariable("PORT") ?? "5042";
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

builder.Services.AddControllers();

// Libera CORS para consumo pelo front-end (navegador e aplicativo móvel)
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
    });
});

// Documentação da API com Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Usa PostgreSQL quando houver connection string na nuvem e SQLite localmente
var rawConnection = Environment.GetEnvironmentVariable("DATABASE_URL")
    ?? builder.Configuration.GetConnectionString("DefaultConnection");

var usePostgres = !string.IsNullOrWhiteSpace(rawConnection) &&
    (rawConnection.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
     rawConnection.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase) ||
     rawConnection.Contains("Host=", StringComparison.OrdinalIgnoreCase));

builder.Services.AddDbContext<BudgetsDbContext>(options =>
{
    if (usePostgres)
    {
        options.UseNpgsql(NormalizePostgresConnectionString(rawConnection!));
    }
    else
    {
        options.UseSqlite(rawConnection ?? "Data Source=budget.db");
    }
});

// Injeção de dependências
builder.Services.AddScoped<IBudgetRepository, BudgetRepository>();
builder.Services.AddScoped<IBudgetService, BudgetService>();

// Validação automática com FluentValidation
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssemblyContaining<CreateBudgetRequestValidator>();

var app = builder.Build();

// Garante a criação e evolução segura das tabelas normalizadas (Budgets + BudgetItems)
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<BudgetsDbContext>();
    db.Database.EnsureCreated();

    if (usePostgres)
    {
        EnsureNormalizedPostgresSchema(db);
    }
    else
    {
        EnsureNormalizedSqliteSchema(db);
    }
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors("AllowAll");
app.UseAuthorization();
app.MapControllers();

app.Run();

static string NormalizePostgresConnectionString(string connectionString)
{
    if (!connectionString.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
        !connectionString.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
    {
        return connectionString;
    }

    var uri = new Uri(connectionString);
    var userInfo = uri.UserInfo.Split(':', 2);

    var npgsqlBuilder = new NpgsqlConnectionStringBuilder
    {
        Host = uri.Host,
        Port = uri.Port > 0 ? uri.Port : 5432,
        Database = uri.AbsolutePath.TrimStart('/'),
        Username = Uri.UnescapeDataString(userInfo[0]),
        Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : string.Empty,
        SslMode = uri.Query.Contains("sslmode=disable", StringComparison.OrdinalIgnoreCase)
            ? SslMode.Disable
            : SslMode.Require
    };

    return npgsqlBuilder.ConnectionString;
}

static void EnsureNormalizedPostgresSchema(BudgetsDbContext db)
{
    db.Database.ExecuteSqlRaw("""
        ALTER TABLE "Budgets" ADD COLUMN IF NOT EXISTS "Plate" text NOT NULL DEFAULT '';
        ALTER TABLE "Budgets" ADD COLUMN IF NOT EXISTS "CustomerName" text NOT NULL DEFAULT '';
        ALTER TABLE "Budgets" ADD COLUMN IF NOT EXISTS "CustomerPhone" text NOT NULL DEFAULT '';
        ALTER TABLE "Budgets" ADD COLUMN IF NOT EXISTS "Status" text NOT NULL DEFAULT 'Pendente';

        CREATE TABLE IF NOT EXISTS "BudgetItems" (
            "Id" uuid NOT NULL,
            "BudgetId" uuid NOT NULL,
            "Name" text NOT NULL,
            "Quantity" integer NOT NULL DEFAULT 1,
            "UnitPrice" numeric NOT NULL DEFAULT 0,
            "Type" text NOT NULL DEFAULT 'peca',
            CONSTRAINT "PK_BudgetItems" PRIMARY KEY ("Id"),
            CONSTRAINT "FK_BudgetItems_Budgets_BudgetId"
                FOREIGN KEY ("BudgetId") REFERENCES "Budgets" ("Id") ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS "IX_BudgetItems_BudgetId" ON "BudgetItems" ("BudgetId");
    """);
}

static void EnsureNormalizedSqliteSchema(BudgetsDbContext db)
{
    var conn = db.Database.GetDbConnection();
    if (conn.State != System.Data.ConnectionState.Open)
        conn.Open();

    var existingColumns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    using (var cmd = conn.CreateCommand())
    {
        cmd.CommandText = "PRAGMA table_info(\"Budgets\");";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            existingColumns.Add(reader.GetString(1));
        }
    }

    if (!existingColumns.Contains("Plate"))
        db.Database.ExecuteSqlRaw("ALTER TABLE \"Budgets\" ADD COLUMN \"Plate\" TEXT NOT NULL DEFAULT '';");
    if (!existingColumns.Contains("CustomerName"))
        db.Database.ExecuteSqlRaw("ALTER TABLE \"Budgets\" ADD COLUMN \"CustomerName\" TEXT NOT NULL DEFAULT '';");
    if (!existingColumns.Contains("CustomerPhone"))
        db.Database.ExecuteSqlRaw("ALTER TABLE \"Budgets\" ADD COLUMN \"CustomerPhone\" TEXT NOT NULL DEFAULT '';");
    if (!existingColumns.Contains("Status"))
        db.Database.ExecuteSqlRaw("ALTER TABLE \"Budgets\" ADD COLUMN \"Status\" TEXT NOT NULL DEFAULT 'Pendente';");

    db.Database.ExecuteSqlRaw("""
        CREATE TABLE IF NOT EXISTS "BudgetItems" (
            "Id" TEXT NOT NULL CONSTRAINT "PK_BudgetItems" PRIMARY KEY,
            "BudgetId" TEXT NOT NULL,
            "Name" TEXT NOT NULL,
            "Quantity" INTEGER NOT NULL DEFAULT 1,
            "UnitPrice" TEXT NOT NULL DEFAULT '0',
            "Type" TEXT NOT NULL DEFAULT 'peca',
            CONSTRAINT "FK_BudgetItems_Budgets_BudgetId"
                FOREIGN KEY ("BudgetId") REFERENCES "Budgets" ("Id") ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS "IX_BudgetItems_BudgetId" ON "BudgetItems" ("BudgetId");
    """);
}
