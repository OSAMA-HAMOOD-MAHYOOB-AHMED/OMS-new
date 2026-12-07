using Dapper;
using Oms.Api.Data;

namespace Oms.Api.Catalog;

/// <summary>
/// Arabic names for the store's products. Brands and model names stay as customers search for them
/// (in Arabic letters for the well-known brands, in Latin letters for model names).
/// Filled once, and only where the product still has the English name they were written for and no
/// Arabic name yet, so an admin's own names are never overwritten.
/// </summary>
public static class ArabicNames
{
    private static readonly (string Id, string En, string Ar)[] Names =
    [
        ("CAS-001", "Spigen Ultra Hybrid Case for iPhone 15", "كفر سبيجن Ultra Hybrid لآيفون 15"),
        ("CAS-002", "OtterBox Defender Series for Samsung Galaxy S24", "كفر أوتربوكس Defender لسامسونج جالكسي S24"),
        ("CAS-003", "ESR Air Armor Case for iPhone 15 Pro", "كفر ESR Air Armor لآيفون 15 برو"),
        ("CAS-004", "Ringke Fusion Case for Samsung Galaxy S24+", "كفر رينجكي Fusion لسامسونج جالكسي S24+"),
        ("CAS-005", "Caseology Vault Case for iPhone 15 Pro Max", "كفر كيسولوجي Vault لآيفون 15 برو ماكس"),
        ("CHR-001", "Anker Nano 65W USB-C GaN Charger", "شاحن أنكر نانو 65 واط USB-C بتقنية GaN"),
        ("CHR-002", "Samsung 45W Super Fast Charger Adapter", "شاحن سامسونج فائق السرعة 45 واط"),
        ("CHR-003", "Belkin 20W USB-C Power Delivery Charger", "شاحن بيلكن 20 واط USB-C بتقنية Power Delivery"),
        ("CHR-004", "Baseus 100W GaN Pro 4-Port Charger", "شاحن باسيوس GaN Pro بأربعة منافذ 100 واط"),
        ("CHR-005", "Apple 20W USB-C Power Adapter", "شاحن أبل 20 واط USB-C"),
        ("EAR-001", "Samsung Galaxy Buds2 Pro", "سماعات سامسونج جالكسي Buds2 Pro"),
        ("EAR-002", "Anker Soundcore Life P3 Active Noise Cancelling Earbuds", "سماعات أنكر ساوندكور Life P3 بعزل نشط للضوضاء"),
        ("EAR-003", "JBL Tune 230NC TWS Earbuds", "سماعات JBL Tune 230NC لاسلكية"),
        ("EAR-004", "Sony WF-C700N Wireless Noise Cancelling Earbuds", "سماعات سوني WF-C700N لاسلكية بعزل الضوضاء"),
        ("EAR-005", "Xiaomi Redmi Buds 4 Pro TWS Earphones", "سماعات شاومي ريدمي Buds 4 Pro لاسلكية"),
        ("PWR-001", "Anker 20000mAh PowerCore Slim Power Bank", "باور بانك أنكر PowerCore Slim بسعة 20000 مللي أمبير"),
        ("PWR-002", "Baseus 30000mAh Power Bank 65W", "باور بانك باسيوس 30000 مللي أمبير بقوة 65 واط"),
        ("PWR-003", "Xiaomi Mi 10000mAh Power Bank 3", "باور بانك شاومي Mi 3 بسعة 10000 مللي أمبير"),
        ("PWR-004", "Belkin 10000mAh Boost Charge Power Bank", "باور بانك بيلكن Boost Charge بسعة 10000 مللي أمبير"),
        ("PWR-005", "RAVPower 26800mAh 90W Power Bank", "باور بانك RAVPower بسعة 26800 مللي أمبير بقوة 90 واط"),
        ("P-CASE-01", "Phone Case (Clear)", "كفر جوال شفاف"),
        ("P-CHARGER-01", "Fast Charger 20W", "شاحن سريع 20 واط"),
        ("P-EARPH-01", "Wireless Earphones", "سماعات لاسلكية"),
        ("P-PBANK-01", "Power Bank 10000mAh", "باور بانك 10000 مللي أمبير"),
    ];

    public static async Task FillOnceAsync(WebApplication app)
    {
        var factory = app.Services.GetRequiredService<IDbConnectionFactory>();
        using var conn = factory.Create();
        conn.Open();
        using var tx = conn.BeginTransaction();
        await conn.ExecuteAsync("LOCK TABLE site_setting IN EXCLUSIVE MODE;", transaction: tx);
        var done = await conn.ExecuteScalarAsync<string?>(
            "SELECT value FROM site_setting WHERE key = 'arabicNames';", transaction: tx);
        if (done is not null)
        {
            tx.Rollback();
            return;
        }

        var updated = 0;
        foreach (var (id, en, ar) in Names)
        {
            updated += await conn.ExecuteAsync("""
                UPDATE product SET namear = @ar
                WHERE productid = @id AND namear IS NULL AND btrim(name) = @en;
                """, new { id, en, ar }, tx);
        }

        await conn.ExecuteAsync(
            "INSERT INTO site_setting (key, value) VALUES ('arabicNames', NOW()::text);", transaction: tx);
        tx.Commit();
        app.Logger.LogWarning("Added Arabic names to {Count} products", updated);
    }
}
