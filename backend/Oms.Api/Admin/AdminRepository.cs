using Dapper;
using Oms.Api.Data;
using Oms.Api.Models;
using System.Data.Common;

namespace Oms.Api.Admin;

public sealed class AdminRepository(IDbConnectionFactory db)
{
    private static async Task OpenAsync(System.Data.IDbConnection conn)
    {
        if (conn is DbConnection dbc)
            await dbc.OpenAsync();
        else
            conn.Open();
    }

    public async Task<IReadOnlyList<ProductRow>> ListProducts()
    {
        const string sql = """
            SELECT
              productID AS ProductID,
              name AS Name,
              namear AS NameAr,
              category AS Category,
              price AS Price,
              stockLevel AS StockLevel,
              description AS Description,
              imageUrl AS ImageUrl,
              compareatprice AS CompareAtPrice,
              specs AS Specs,
              descriptionar AS DescriptionAr,
              specsar AS SpecsAr,
              variantgroup AS VariantGroup,
              variantmodel AS VariantModel,
              variantcolor AS VariantColor,
              compatible AS Compatible,
              createdat AS CreatedAt,
              ARRAY(
                SELECT COALESCE(ph.externalurl, '/api/products/' || pr.productid || '/photos/' || ph.photoid)
                FROM product_photo ph WHERE ph.productid = pr.productid
                ORDER BY ph.sortorder, ph.photoid
              ) AS Gallery,
              ARRAY(
                SELECT ph.photoid FROM product_photo ph WHERE ph.productid = pr.productid
                ORDER BY ph.sortorder, ph.photoid
              ) AS GalleryIds
            FROM Product pr
            ORDER BY name ASC;
            """;
        using var conn = db.Create();
        await OpenAsync(conn);
        return (await conn.QueryAsync<ProductRow>(sql)).ToList();
    }

    // Saves the product and keeps its Inventory row in step with stockLevel, the
    // same way stock receipts and orders update both tables. A new product gets
    // an Inventory row so it can be ordered and appears in the warehouse screens.
    private static string? Short(string? s, int max)
    {
        var t = (s ?? "").Trim();
        return t.Length == 0 ? null : t.Length > max ? t[..max] : t;
    }

    /// <summary>"iPhone 15 ,iphone 15 pro" → "iPhone 15, iphone 15 pro"; "*" stays "*" (every phone).</summary>
    private static string? NormalizeCompatible(string? s)
    {
        var parts = (s ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(p => System.Text.RegularExpressions.Regex.Replace(p, @"\s+", " "))
            .Where(p => p.Length is > 0 and <= 60).Distinct(StringComparer.OrdinalIgnoreCase).Take(40).ToList();
        if (parts.Contains("*")) return "*";
        return parts.Count == 0 ? null : string.Join(", ", parts);
    }

    public async Task UpsertProduct(ProductUpsertRequest req)
    {
        const string upsertProduct = """
            INSERT INTO Product (productID, name, namear, category, price, stockLevel, description, imageUrl, compareatprice, specs, descriptionar, specsar,
                                 variantgroup, variantmodel, variantcolor, compatible)
            VALUES (@productID, @name, @nameAr, @category, @price, @stockLevel, @description, @imageUrl, @compareAtPrice, @specs, @descriptionAr, @specsAr,
                    @variantGroup, @variantModel, @variantColor, @compatible)
            ON CONFLICT (productID) DO UPDATE SET
              name = EXCLUDED.name,
              namear = CASE WHEN @keepNameAr THEN Product.namear ELSE EXCLUDED.namear END,
              category = EXCLUDED.category,
              price = EXCLUDED.price,
              stockLevel = EXCLUDED.stockLevel,
              description = EXCLUDED.description,
              imageUrl = EXCLUDED.imageUrl,
              -- Not sent (older app versions) keeps the current value; 0 / "" clears it.
              compareatprice = CASE WHEN @keepCompare THEN Product.compareatprice ELSE EXCLUDED.compareatprice END,
              specs = CASE WHEN @keepSpecs THEN Product.specs ELSE EXCLUDED.specs END,
              descriptionar = CASE WHEN @keepDescriptionAr THEN Product.descriptionar ELSE EXCLUDED.descriptionar END,
              specsar = CASE WHEN @keepSpecsAr THEN Product.specsar ELSE EXCLUDED.specsar END,
              variantgroup = CASE WHEN @keepVariant THEN Product.variantgroup ELSE EXCLUDED.variantgroup END,
              variantmodel = CASE WHEN @keepVariant THEN Product.variantmodel ELSE EXCLUDED.variantmodel END,
              variantcolor = CASE WHEN @keepVariant THEN Product.variantcolor ELSE EXCLUDED.variantcolor END,
              compatible = CASE WHEN @keepCompatible THEN Product.compatible ELSE EXCLUDED.compatible END;
            """;

        const string lockInventory = """
            SELECT inventoryID AS InventoryID, quantityAvailable AS QuantityAvailable
            FROM Inventory
            WHERE productID = @productID
            ORDER BY inventoryID
            LIMIT 1
            FOR UPDATE;
            """;

        const string insertInventory = """
            INSERT INTO Inventory (inventoryID, productID, location, quantityAvailable, quantityReserved, lastCheckupDate)
            VALUES (@inventoryID, @productID, 'Warehouse A', @qty, 0, NOW());
            """;

        const string updateInventory = """
            UPDATE Inventory SET quantityAvailable = @qty WHERE inventoryID = @inventoryID;
            """;

        const string audit = """
            INSERT INTO Inventory_Audit (inventoryID, action, deltaQuantity, note, createdAt)
            VALUES (@inventoryID, @action, @delta, @note, @createdAt);
            """;

        using var conn = db.Create();
        await OpenAsync(conn);
        using var tx = conn.BeginTransaction();

        // A product's category always appears in the category list.
        await Oms.Api.Catalog.CategoryRepository.EnsureExists(conn, req.Category, tx);

        await conn.ExecuteAsync(upsertProduct, new
        {
            productID = req.ProductID,
            name = req.Name,
            nameAr = Short(req.NameAr, 255),
            // Older app versions don't send the Arabic name: keep what is saved.
            keepNameAr = req.NameAr is null,
            category = req.Category,
            price = req.Price,
            stockLevel = req.StockLevel,
            description = req.Description,
            imageUrl = req.ImageUrl,
            // Only a price above the selling price makes the product "on sale".
            compareAtPrice = req.CompareAtPrice is { } c && c > req.Price ? c : (decimal?)null,
            specs = string.IsNullOrWhiteSpace(req.Specs) ? null : req.Specs.Trim(),
            keepCompare = req.CompareAtPrice is null,
            keepSpecs = req.Specs is null,
            descriptionAr = string.IsNullOrWhiteSpace(req.DescriptionAr) ? null : req.DescriptionAr.Trim(),
            specsAr = string.IsNullOrWhiteSpace(req.SpecsAr) ? null : req.SpecsAr.Trim(),
            // Older app versions don't send the Arabic fields: keep what is saved.
            keepDescriptionAr = req.DescriptionAr is null,
            keepSpecsAr = req.SpecsAr is null,
            variantGroup = Short(req.VariantGroup, 60),
            variantModel = Short(req.VariantModel, 60),
            variantColor = Short(req.VariantColor, 40),
            // Not sent (older app versions) keeps the options; "" clears them.
            keepVariant = req.VariantGroup is null && req.VariantModel is null && req.VariantColor is null,
            compatible = NormalizeCompatible(req.Compatible),
            keepCompatible = req.Compatible is null
        }, tx);

        var inv = await conn.QuerySingleOrDefaultAsync<(string InventoryID, int QuantityAvailable)>(
            lockInventory, new { productID = req.ProductID }, tx);

        if (inv.InventoryID is null)
        {
            var inventoryID = $"INV-{req.ProductID}";
            await conn.ExecuteAsync(insertInventory, new { inventoryID, productID = req.ProductID, qty = req.StockLevel }, tx);
            await conn.ExecuteAsync(audit, new
            {
                inventoryID,
                action = "CREATE",
                delta = req.StockLevel,
                note = "Product added by admin",
                createdAt = DateTime.UtcNow
            }, tx);
        }
        else if (inv.QuantityAvailable != req.StockLevel)
        {
            await conn.ExecuteAsync(updateInventory, new { inventoryID = inv.InventoryID, qty = req.StockLevel }, tx);
            await conn.ExecuteAsync(audit, new
            {
                inventoryID = inv.InventoryID,
                action = "ADJUST",
                delta = req.StockLevel - inv.QuantityAvailable,
                note = "Stock level set by admin",
                createdAt = DateTime.UtcNow
            }, tx);
        }

        tx.Commit();
    }

    public enum DeleteProductResult { Deleted, NotFound, HasOrders }

    // Removes a product together with its inventory rows and their history.
    // Products that appear in any order are kept, because invoices and order
    // history still reference them.
    public async Task<DeleteProductResult> DeleteProduct(string productID)
    {
        using var conn = db.Create();
        await OpenAsync(conn);
        using var tx = conn.BeginTransaction();

        var exists = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Product WHERE productID = @productID;", new { productID }, tx);
        if (exists == 0)
        {
            tx.Rollback();
            return DeleteProductResult.NotFound;
        }

        var orderLines = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(*) FROM Order_Item WHERE productID = @productID;", new { productID }, tx);
        if (orderLines > 0)
        {
            tx.Rollback();
            return DeleteProductResult.HasOrders;
        }

        await conn.ExecuteAsync("""
            DELETE FROM Inventory_Audit
            WHERE inventoryID IN (SELECT inventoryID FROM Inventory WHERE productID = @productID);
            """, new { productID }, tx);
        await conn.ExecuteAsync("DELETE FROM Inventory WHERE productID = @productID;", new { productID }, tx);
        await conn.ExecuteAsync("DELETE FROM Product WHERE productID = @productID;", new { productID }, tx);

        tx.Commit();
        return DeleteProductResult.Deleted;
    }

    public async Task<IReadOnlyList<AdminCustomerRow>> ListCustomers(string? q)
    {
        const string sql = """
            SELECT
              u.email AS Email,
              u.name AS Name,
              u.phoneNumber AS PhoneNumber,
              u.address AS Address,
              u.role AS Role,
              u.createdat AS CreatedAt,
              COALESCE(o.orders, 0)::int AS OrderCount,
              COALESCE(o.spent, 0) AS TotalSpent,
              o.lastorder AS LastOrderAt
            FROM "User" u
            LEFT JOIN (
              -- Cancelled orders don't count towards what a customer spent.
              SELECT email,
                     COUNT(*) AS orders,
                     SUM(CASE WHEN orderstatus = 'Cancelled' THEN 0 ELSE totalprice END) AS spent,
                     MAX(orderdate) AS lastorder
              FROM "Order" GROUP BY email
            ) o ON o.email = u.email
            WHERE u.role = 'Customer'
              AND (@q IS NULL OR u.email ILIKE CONCAT('%', @q, '%') OR u.name ILIKE CONCAT('%', @q, '%')
                   OR u.phonenumber LIKE CONCAT('%', @q, '%'))
            ORDER BY u.createdat DESC
            LIMIT 200;
            """;

        using var conn = db.Create();
        await OpenAsync(conn);
        return (await conn.QueryAsync<AdminCustomerRow>(sql, new { q = string.IsNullOrWhiteSpace(q) ? null : q })).ToList();
    }

    public async Task<bool> UpdateOrderStatus(string orderID, string status)
    {
        const string sql = """
            UPDATE "Order" SET orderStatus = @status WHERE orderID = @orderID;
            """;
        using var conn = db.Create();
        await OpenAsync(conn);
        var rows = await conn.ExecuteAsync(sql, new { orderID, status });
        return rows > 0;
    }

    public async Task<AdminSalesReportResponse> SalesReport(int dailyLimit = 60)
    {
        dailyLimit = Math.Clamp(dailyLimit, 7, 120);

        const string dailySql = """
            SELECT
              DATE(o.orderDate) AS Day,
              COUNT(*) AS Orders,
              SUM(o.totalPrice) AS Revenue,
              CASE
                WHEN COUNT(*) = 0 THEN 0
                ELSE SUM(o.totalPrice) / COUNT(*)
              END AS AvgValue
            FROM "Order" o
            GROUP BY DATE(o.orderDate)
            ORDER BY Day DESC
            LIMIT @dailyLimit;
            """;

        const string statusSql = """
            SELECT
              o.orderStatus AS OrderStatus,
              COUNT(*) AS Orders,
              SUM(o.totalPrice) AS Revenue
            FROM "Order" o
            GROUP BY o.orderStatus
            ORDER BY Orders DESC, o.orderStatus ASC;
            """;

        using var conn = db.Create();
        await OpenAsync(conn);

        var daily = (await conn.QueryAsync<AdminSalesDailyRow>(dailySql, new { dailyLimit })).ToList();
        var status = (await conn.QueryAsync<AdminOrderStatusBreakdownRow>(statusSql)).ToList();

        return new AdminSalesReportResponse(daily, status);
    }
}

