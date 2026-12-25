using Freeday.Blazor;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>The account choose-from-list (spec §9.2): its columns, field text and rows, for the account
/// filter and for every journal line. The sample has eight accounts, so one page holds them all.</summary>
public static class LedgerAccounts
{
    public static readonly IReadOnlyList<CflColumn<Account>> Columns = new[]
    {
        new CflColumn<Account>("Kode", a => a.Code), new CflColumn<Account>("Nama", a => a.Name),
    };

    /// <summary>"1-1100 Kas": what the field and the register heading show.</summary>
    public static string TextOf(Account a) => $"{a.Code} {a.Name}";
    public static string KeyOf(Account a) => a.Code;

    /// <summary>The accounts whose code or name holds <paramref name="query"/>. Page 0 is every match; there
    /// is never a page 1.</summary>
    public static Task<CflPage<Account>> LoadPageAsync(string query, int page)
    {
        if (page != 0) throw new ArgumentOutOfRangeException(nameof(page), page, $"LoadPageAsync(\"{query}\", {page}): every account is on page 0");
        string q = query.Trim();
        List<Account> rows = LedgerData.Accounts
            .Where(a => q == string.Empty || a.Code.Contains(q, StringComparison.OrdinalIgnoreCase) || a.Name.Contains(q, StringComparison.OrdinalIgnoreCase))
            .ToList();
        return Task.FromResult(new CflPage<Account>(rows, false));
    }
}
