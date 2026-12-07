using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Oms.Api.Auth;
using Oms.Api.Data;
using Oms.Api.Invoicing;
using Oms.Api.Payments;
using Oms.Api.Security;
using QuestPDF.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

QuestPDF.Settings.License = LicenseType.Community;

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddOpenApi();

builder.Services.Configure<Oms.Api.Auth.JwtOptions>(builder.Configuration.GetSection("Jwt"));

// Only the store's own website may call the API from a browser. The list is in Cors:Origins
// (add more with Cors__Origins__0, __1 ... on the server); App:FrontendUrl is always included.
// The phone app doesn't send an Origin, so it isn't affected.
var corsOrigins = (builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .Append(builder.Configuration["App:FrontendUrl"] ?? "")
    .Select(o => o.Trim().TrimEnd('/'))
    .Where(o => o.StartsWith("https://") || o.StartsWith("http://localhost") || o.StartsWith("http://127.0.0.1"))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();
builder.Services.AddCors(options =>
{
    options.AddPolicy("frontend", policy =>
    {
        policy
            .WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddSingleton<IDbConnectionFactory, DbConnectionFactory>();
builder.Services.AddSingleton<Oms.Api.Auth.UserRepository>();
builder.Services.AddSingleton<Oms.Api.Auth.TokenService>();
builder.Services.AddSingleton<Oms.Api.Catalog.ProductRepository>();
builder.Services.AddSingleton<Oms.Api.Catalog.ProductImageRepository>();
builder.Services.AddSingleton<Oms.Api.Catalog.CategoryRepository>();
builder.Services.AddSingleton<Oms.Api.Catalog.ReviewRepository>();
builder.Services.AddSingleton<Oms.Api.Catalog.ProductPhotoRepository>();
builder.Services.AddSingleton<Oms.Api.Auth.PasswordResetService>();
builder.Services.AddSingleton<Oms.Api.Catalog.SiteSettingsRepository>();
builder.Services.AddSingleton<Oms.Api.Orders.CouponRepository>();
builder.Services.AddSingleton<Oms.Api.Orders.CouponGuessThrottle>();
builder.Services.AddSingleton<Oms.Api.Orders.ShopperRepository>();
builder.Services.AddSingleton<Oms.Api.Orders.DeliveryService>();
// SMS / WhatsApp: no provider yet, so customer messages go by email (see CustomerMessenger.cs).
builder.Services.AddSingleton<ITextMessageSender, NoTextMessageSender>();
builder.Services.AddSingleton<CustomerMessenger>();
builder.Services.AddSingleton<Oms.Api.Auth.PhoneCodeService>();
builder.Services.AddHostedService<Oms.Api.Catalog.StockAlertWorker>();
builder.Services.AddSingleton<Oms.Api.Chat.GroqModelPicker>();
builder.Services.AddSingleton<Oms.Api.Orders.OrderRepository>();
builder.Services.AddSingleton<Oms.Api.Inventory.InventoryRepository>();
builder.Services.AddSingleton<Oms.Api.Dashboards.DashboardRepository>();
builder.Services.AddSingleton<Oms.Api.Users.UserProfileRepository>();
builder.Services.AddSingleton<Oms.Api.Admin.AdminRepository>();
builder.Services.AddSingleton<InvoiceRepository>();
builder.Services.AddSingleton<InvoicePdfGenerator>();
builder.Services.AddSingleton<InvoiceService>();
builder.Services.AddSingleton<NotificationService>();
builder.Services.AddSingleton<InvoiceIssuer>();
builder.Services.AddSingleton<PaymentService>();
builder.Services.AddSingleton<EmailVerificationService>();
builder.Services.AddHttpClient();
builder.Services.AddSingleton<BrevoEmailSender>();
builder.Services.AddSingleton<ConsoleEmailSender>();
builder.Services.AddSingleton<SmtpEmailSender>();
builder.Services.AddSingleton<IEmailSender>(sp =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    if (!string.IsNullOrWhiteSpace(cfg["Brevo:ApiKey"]))
        return sp.GetRequiredService<BrevoEmailSender>();
    return string.Equals(cfg["Smtp:Enabled"], "true", StringComparison.OrdinalIgnoreCase)
        ? sp.GetRequiredService<SmtpEmailSender>()
        : sp.GetRequiredService<ConsoleEmailSender>();
});

var jwtOptions = builder.Configuration.GetSection("Jwt").Get<JwtOptions>()
                 ?? throw new InvalidOperationException("Missing Jwt configuration.");
// Refuse to start with a missing, weak or publicly known signing key: anyone holding it could mint Admin tokens.
JwtOptions.EnsureSafeSigningKey(jwtOptions.SigningKey, builder.Environment.IsDevelopment());

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
            ClockSkew = TimeSpan.FromMinutes(2)
        };
        // A token stops working once its account is deleted or its password is changed or reset.
        options.Events = new JwtBearerEvents { OnTokenValidated = SessionStamp.ValidateAsync };
    });
builder.Services.AddAuthorization();
builder.Services.AddOmsRateLimits(builder.Configuration);

// Don't announce the server software in every answer.
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false);

var app = builder.Build();

var demoSeedEnabled = builder.Configuration.GetValue("DemoSeed:Enabled", true);
await SessionStamp.EnsureSchemaAsync(app);
await DemoUserSeeder.SeedAsync(app, demoSeedEnabled);
await Oms.Api.Catalog.ProductSeeder.SeedAsync(app);
await Oms.Api.Catalog.ProductImageRepository.EnsureSchemaAsync(app);
await Oms.Api.Catalog.CategoryRepository.EnsureSchemaAsync(app);
await Oms.Api.Catalog.StoreFeaturesSchema.EnsureAsync(app);
await Oms.Api.Orders.ShopperFeaturesSchema.EnsureAsync(app);
await Oms.Api.Orders.DeliverySchema.EnsureAsync(app);
await Oms.Api.Catalog.StockAlertSchema.EnsureAsync(app);
await Oms.Api.Auth.PhoneCodeService.EnsureSchema(app);
await Oms.Api.Catalog.ProductPhotoRepository.EnsureSchemaAsync(app);
await Oms.Api.Catalog.StarterGallery.AddOnceAsync(app);
await Oms.Api.Catalog.ArabicDescriptions.FillOnceAsync(app);
await Oms.Api.Catalog.ArabicNames.FillOnceAsync(app);
await Oms.Api.Auth.PasswordResetService.EnsureSchemaAsync(app);
await EmailVerificationService.EnsureSchemaAsync(app);
await Oms.Api.Users.UserProfileRepository.RemoveLeftoversAsync(app);
// Last: lock every table to this API (row-level security, no Supabase anon/authenticated access).
await Oms.Api.Data.DatabaseLockdown.EnsureAsync(app);

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseHttpsRedirection();
}

app.UseOmsSecurityHeaders(app.Environment.IsProduction());
app.UseCors("frontend");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();

