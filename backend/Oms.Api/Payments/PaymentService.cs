using System.Text.RegularExpressions;

namespace Oms.Api.Payments;

public sealed class PaymentService
{
    private static readonly Regex CardDigits = new(@"^\d{13,19}$", RegexOptions.Compiled);
    private static readonly Regex Expiry = new(@"^(0[1-9]|1[0-2])\/\d{2}$", RegexOptions.Compiled);
    private static readonly Regex Cvv = new(@"^\d{3,4}$", RegexOptions.Compiled);
    private static readonly Regex AccountNumber = new(@"^\d{8,20}$", RegexOptions.Compiled);

    // TEST MODE: no payment gateway is connected yet, so no money is ever taken. Only the
    // published test card numbers are accepted, so a customer who types a real card is refused
    // instead of getting an order marked paid. Replace this with a real gateway before taking card payments.
    public const string TestModeMessage =
        "Card payment is in test mode and no money is charged. Use a test card such as 4242 4242 4242 4242, or choose cash.";

    /// <summary>Payment status stored for a test-card order: no money was received, so it must not ship as paid.</summary>
    public const string TestStatus = "Test";

    /// <summary>The payment status to store for a successful card payment with this transaction id.</summary>
    public static string StatusFor(string? transactionId) =>
        transactionId is not null && transactionId.StartsWith("TEST-", StringComparison.OrdinalIgnoreCase)
            ? TestStatus
            : "Completed";

    private static readonly HashSet<string> TestCards =
    [
        "4242424242424242", "4111111111111111", "5555555555554444", "5105105105105100", "4000000000000002",
    ];

    public async Task<PaymentResult> ProcessAsync(string paymentMethod, PaymentDetails details, decimal amount)
    {
        await Task.Delay(300);

        if (amount <= 0)
            return new PaymentResult(false, null, "Invalid payment amount.");

        if (string.Equals(paymentMethod, "CreditCard", StringComparison.OrdinalIgnoreCase))
            return ProcessCreditCard(details.CreditCard);

        if (string.Equals(paymentMethod, "OnlineBanking", StringComparison.OrdinalIgnoreCase))
            return ProcessOnlineBanking(details.OnlineBanking);

        return new PaymentResult(false, null, "Unsupported payment method.");
    }

    private static PaymentResult ProcessCreditCard(CreditCardPaymentDetails? card)
    {
        if (card is null)
            return new PaymentResult(false, null, "Credit card details are required.");

        var number = card.CardNumber.Replace(" ", "").Replace("-", "");
        if (!CardDigits.IsMatch(number))
            return new PaymentResult(false, null, "Invalid card number.");

        if (!Expiry.IsMatch(card.Expiry.Trim()))
            return new PaymentResult(false, null, "Expiry must be MM/YY.");

        if (!Cvv.IsMatch(card.Cvv.Trim()))
            return new PaymentResult(false, null, "Invalid CVV.");

        if (string.IsNullOrWhiteSpace(card.CardholderName))
            return new PaymentResult(false, null, "Cardholder name is required.");

        if (!TestCards.Contains(number))
            return new PaymentResult(false, null, TestModeMessage);
        if (number == "4000000000000002")
            return new PaymentResult(false, null, "Payment declined by the card issuer.");

        // TEST- in the reference tells staff no money was actually received.
        var txn = $"TEST-CC-{Guid.NewGuid():N}"[..22].ToUpperInvariant();
        return new PaymentResult(true, txn, null);
    }

    private static PaymentResult ProcessOnlineBanking(OnlineBankingPaymentDetails? banking)
    {
        if (banking is null)
            return new PaymentResult(false, null, "Online banking details are required.");

        if (string.IsNullOrWhiteSpace(banking.BankName))
            return new PaymentResult(false, null, "Bank name is required.");

        var account = banking.AccountNumber.Replace(" ", "").Replace("-", "");
        if (!AccountNumber.IsMatch(account))
            return new PaymentResult(false, null, "Account number must be 8–20 digits.");

        if (account == "00000000000000")
            return new PaymentResult(false, null, "Payment declined by the bank.");

        var txn = $"OB-{Guid.NewGuid():N}"[..20].ToUpperInvariant();
        return new PaymentResult(true, txn, null);
    }
}
