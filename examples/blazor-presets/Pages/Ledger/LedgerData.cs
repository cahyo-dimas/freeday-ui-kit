namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>Whether a journal is a draft, posted, or posted and then reversed.</summary>
public enum JournalStatus { Draft, Posted, Reversed }

public sealed record Account(string Code, string Name, bool DebitNormal);
public sealed record Period(string Id, string Label, bool Open);
public sealed record Line(string Account, long Debit, long Credit, string Note);
public sealed record Journal(
    string Number, string Date, string Description, JournalStatus Status, IReadOnlyList<Line> Lines,
    string CreatedBy, string CreatedAt, string? PostedAt, string? ReversalOf, string? ReversedBy, string? Reason);
public sealed record Register(string Period, string Account, long Opening, IReadOnlyList<Journal> Journals);
public sealed record JournalInput(string? Number, string Date, string Description, IReadOnlyList<Line> Lines);
public sealed record ReversalResult(Journal Original, Journal Reversal);

/// <summary>
/// The ledger sample data and its loader (spec §4): the one file an app replaces with its API. Same data as
/// presets/ledger/data.js. In memory and deterministic; "today" is a constant. The query parameter
/// demo=error|slow|empty reaches the load states on purpose; delete it together with the sample data.
/// </summary>
public sealed class LedgerData
{
    public const string Today = "2026-12-23";
    public const string Company = "PT Contoh Sejahtera";
    public const string DefaultPeriod = "2026-12";
    public const string DefaultAccount = "1-1100";
    private const string User = "Rina";
    private const int LatencyMs = 400;
    private const int SlowMs = 3000;

    public static readonly IReadOnlyList<Account> Accounts = new Account[]
    {
        new("1-1100", "Kas", true), new("1-1200", "Bank", true), new("1-1300", "Piutang usaha", true),
        new("2-1100", "Utang usaha", false), new("4-1000", "Pendapatan", false), new("6-1000", "Beban gaji", true),
        new("6-2000", "Beban sewa", true), new("6-3000", "Beban listrik dan air", true),
    };
    public static readonly IReadOnlyList<Period> Periods = new Period[]
    {
        new("2026-11", "November 2026", false), new("2026-12", "Desember 2026", true), new("2027-01", "Januari 2027", true),
    };
    /// <summary>Balances on 1 November 2026, the first day the sample covers, in each account's normal sign.</summary>
    private static readonly IReadOnlyDictionary<string, long> Opening = new Dictionary<string, long>
    {
        ["1-1100"] = 20000000, ["1-1200"] = 2000000, ["1-1300"] = 35000000, ["2-1100"] = 18000000,
        ["4-1000"] = 0, ["6-1000"] = 0, ["6-2000"] = 0, ["6-3000"] = 0,
    };

    private readonly string? _demo;
    private bool _failedOnce;
    // ponytail: instance state stands in for the server; every change replaces the list, never edits a journal.
    private IReadOnlyList<Journal> _journals = Seed();

    /// <summary>Reads the demo parameter from the page address once.</summary>
    public LedgerData(Uri page)
    {
        _demo = DemoOf(page.Query);
    }

    private static string? DemoOf(string query)
    {
        foreach (string pair in query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            string[] kv = pair.Split('=', 2);
            if (kv[0] == "demo") return kv.Length == 2 ? Uri.UnescapeDataString(kv[1]) : string.Empty;
        }
        return null;
    }

    private static Line L(string account, long debit, long credit) => new(account, debit, credit, string.Empty);
    private static Journal J(string number, string date, string description, JournalStatus status, params Line[] lines) =>
        new(number, date, description, status, lines, User, date + "T09:00",
            status == JournalStatus.Draft ? null : date + "T16:00", null, null, null);

    private static IReadOnlyList<Journal> Seed() => new[]
    {
        J("JV-2026-0001", "2026-11-05", "Penjualan tunai November", JournalStatus.Posted, L("1-1100", 4500000, 0), L("4-1000", 0, 4500000)),
        J("JV-2026-0002", "2026-11-15", "Sewa kantor November", JournalStatus.Posted, L("6-2000", 6000000, 0), L("1-1100", 0, 6000000)),
        J("JV-2026-0003", "2026-11-28", "Setor kas ke bank", JournalStatus.Posted, L("1-1200", 10000000, 0), L("1-1100", 0, 10000000)),
        J("JV-2026-0004", "2026-12-01", "Penjualan tunai minggu pertama", JournalStatus.Posted, L("1-1100", 7250000, 0), L("4-1000", 0, 7250000)),
        J("JV-2026-0005", "2026-12-02", "Tarik tunai untuk kas kecil", JournalStatus.Posted, L("1-1100", 5000000, 0), L("1-1200", 0, 5000000)),
        J("JV-2026-0006", "2026-12-03", "Sewa kantor Desember", JournalStatus.Posted, L("6-2000", 6000000, 0), L("1-1100", 0, 6000000)),
        J("JV-2026-0007", "2026-12-05", "Pelunasan piutang Toko Maju", JournalStatus.Posted, L("1-1100", 3200000, 0), L("1-1300", 0, 3200000)),
        J("JV-2026-0008", "2026-12-08", "Pembayaran utang pemasok", JournalStatus.Posted, L("2-1100", 4750000, 0), L("1-1100", 0, 4750000)),
        J("JV-2026-0009", "2026-12-10", "Penjualan tunai minggu kedua", JournalStatus.Reversed, L("1-1100", 2900000, 0), L("4-1000", 0, 2900000))
            with { ReversedBy = "JV-2026-0009-R" },
        J("JV-2026-0009-R", "2026-12-11", "Pembalikan JV-2026-0009", JournalStatus.Posted, L("4-1000", 2900000, 0), L("1-1100", 0, 2900000))
            with { ReversalOf = "JV-2026-0009", Reason = "Nominal salah, diganti JV-2026-0010" },
        J("JV-2026-0010", "2026-12-11", "Penjualan tunai minggu kedua, koreksi", JournalStatus.Posted, L("1-1100", 2950000, 0), L("4-1000", 0, 2950000)),
        J("JV-2026-0011", "2026-12-15", "Gaji karyawan Desember", JournalStatus.Posted, L("6-1000", 12500000, 0), L("1-1200", 0, 12500000)),
        J("JV-2026-0012", "2026-12-18", "Setor kas ke bank", JournalStatus.Posted, L("1-1200", 5000000, 0), L("1-1100", 0, 5000000)),
        J("JV-2026-0013", "2026-12-20", "Penjualan tunai minggu ketiga", JournalStatus.Draft, L("1-1100", 1800000, 0), L("4-1000", 0, 1800000)),
        J("JV-2026-0014", "2026-12-22", "Tagihan listrik dan air", JournalStatus.Draft, L("6-3000", 850000, 0), L("1-1100", 0, 850000)),
        J("JV-2026-0015", "2026-12-23", "Air minum kantor", JournalStatus.Posted, L("6-3000", 300000, 0), L("1-1100", 0, 300000)),
    };

    public static Account AccountOf(string code) =>
        Accounts.FirstOrDefault(a => a.Code == code) ?? throw new ArgumentException($"LedgerData: unknown account \"{code}\"", nameof(code));
    public static Period PeriodOf(string id) =>
        Periods.FirstOrDefault(p => p.Id == id) ?? throw new ArgumentException($"LedgerData: unknown period \"{id}\"", nameof(id));
    private Journal JournalOf(string number) =>
        _journals.FirstOrDefault(j => j.Number == number) ?? throw new InvalidOperationException($"LedgerData: no journal \"{number}\"");

    private static bool Moves(Journal j) => j.Status != JournalStatus.Draft;
    private static long Net(Journal j, string code) => j.Lines.Where(l => l.Account == code).Sum(l => l.Debit - l.Credit);
    private long OpeningOf(string period, string code)
    {
        long sign = AccountOf(code).DebitNormal ? 1 : -1;
        string start = period + "-01";
        return _journals.Where(j => Moves(j) && string.CompareOrdinal(j.Date, start) < 0).Aggregate(Opening[code], (s, j) => s + sign * Net(j, code));
    }
    private static void CheckOpen(string date, string what)
    {
        Period? p = Periods.FirstOrDefault(x => x.Id == date[..7]);
        if (p is null || !p.Open) throw new InvalidOperationException($"{what}: {date} is not in an open period");
    }
    private string NextNumber()
    {
        int top = _journals
            .Select(j => System.Text.RegularExpressions.Regex.Match(j.Number, @"^JV-2026-(\d{4})$"))
            .Where(m => m.Success).Select(m => int.Parse(m.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture))
            .DefaultIfEmpty(0).Max();
        return $"JV-2026-{top + 1:D4}";
    }
    private void Replace(Journal updated) => _journals = _journals.Select(j => j.Number == updated.Number ? updated : j).ToList();

    public async Task<Register> LoadRegisterAsync(string period, string account, CancellationToken token)
    {
        PeriodOf(period);
        AccountOf(account);
        await Task.Delay(_demo == "slow" ? SlowMs : LatencyMs, token);
        if (_demo == "error" && !_failedOnce)
        {
            _failedOnce = true;
            throw new HttpRequestException($"LoadRegisterAsync({period}, {account}): the server did not answer (demo=error fails the first load)");
        }
        IReadOnlyList<Journal> rows = _demo == "empty" ? Array.Empty<Journal>() : _journals
            .Where(j => j.Date[..7] == period && j.Lines.Any(l => l.Account == account))
            .OrderBy(j => j.Date, StringComparer.Ordinal).ThenBy(j => j.Number, StringComparer.Ordinal).ToList();
        return new Register(period, account, OpeningOf(period, account), rows);
    }

    /// <summary>One journal by its number, wherever it is dated: what a reversal link opens. Same latency as a
    /// register load.</summary>
    public async Task<Journal> FindJournalAsync(string number, CancellationToken token)
    {
        await Task.Delay(_demo == "slow" ? SlowMs : LatencyMs, token);
        return JournalOf(number);
    }

    public async Task<Journal> SaveJournalAsync(JournalInput input)
    {
        await Task.Delay(LatencyMs);
        CheckOpen(input.Date, "SaveJournalAsync");
        if (input.Number is null)
        {
            Journal created = J(NextNumber(), input.Date, input.Description, JournalStatus.Draft, input.Lines.ToArray()) with { CreatedAt = Today + "T09:00" };
            _journals = _journals.Append(created).ToList();
            return created;
        }
        Journal current = JournalOf(input.Number);
        if (current.Status != JournalStatus.Draft) throw new InvalidOperationException($"SaveJournalAsync: {input.Number} is {current.Status}, only a draft can be edited");
        Journal updated = current with { Date = input.Date, Description = input.Description, Lines = input.Lines };
        Replace(updated);
        return updated;
    }

    public async Task<Journal> PostJournalAsync(string number)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Draft) throw new InvalidOperationException($"PostJournalAsync: {number} is {j.Status}, only a draft can be posted");
        long d = j.Lines.Sum(l => l.Debit);
        long c = j.Lines.Sum(l => l.Credit);
        if (d != c || d == 0) throw new InvalidOperationException($"PostJournalAsync: {number} is not balanced (debit {d}, credit {c})");
        Journal posted = j with { Status = JournalStatus.Posted, PostedAt = Today + "T16:00" };
        Replace(posted);
        return posted;
    }

    public async Task DeleteJournalAsync(string number)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Draft) throw new InvalidOperationException($"DeleteJournalAsync: {number} is {j.Status}, only a draft can be deleted");
        _journals = _journals.Where(x => x.Number != number).ToList();
    }

    public async Task<ReversalResult> ReverseJournalAsync(string number, string date, string reason)
    {
        await Task.Delay(LatencyMs);
        Journal j = JournalOf(number);
        if (j.Status != JournalStatus.Posted || j.ReversalOf is not null)
            throw new InvalidOperationException($"ReverseJournalAsync: {number} is {j.Status}{(j.ReversalOf is not null ? " and is itself a reversal" : "")}, only a posted journal can be reversed");
        if (string.IsNullOrWhiteSpace(reason)) throw new ArgumentException($"ReverseJournalAsync: {number} needs a reason", nameof(reason));
        CheckOpen(date, "ReverseJournalAsync");
        Journal reversal = J(number + "-R", date, "Pembalikan " + number, JournalStatus.Posted,
                j.Lines.Select(l => L(l.Account, l.Credit, l.Debit)).ToArray())
            with { CreatedAt = Today + "T09:00", PostedAt = Today + "T16:00", ReversalOf = number, Reason = reason.Trim() };
        Journal original = j with { Status = JournalStatus.Reversed, ReversedBy = reversal.Number };
        Replace(original);
        _journals = _journals.Append(reversal).ToList();
        return new ReversalResult(original, reversal);
    }
}
