using System.Globalization;

namespace FreedayBlazorPresets.Pages.Ledger;

public sealed record RegisterRow(Journal Journal, long Debit, long Credit, long? Balance);
public sealed record Totals(long Opening, long Debit, long Credit, long Closing);
/// <summary>A journal line as typed in the form: amounts are text until checked.</summary>
public sealed record LineDraft(string Account, string Debit, string Credit, string Note);
public sealed record JournalCheck(
    IReadOnlyList<string?> LineErrors, string? CountError, long Debit, long Credit,
    string? DiffError, string? DateError, string? DescriptionError)
{
    public bool Ok => LineErrors.All(e => e is null) && CountError is null && DiffError is null && DateError is null && DescriptionError is null;
}

/// <summary>Ledger rules (spec §5), the same functions as the vanilla page's LedgerRules and ledger.ts. Pure.</summary>
public static class LedgerRules
{
    private static readonly NumberFormatInfo Groups = new() { NumberGroupSeparator = ".", NumberGroupSizes = new[] { 3 } };

    public static string StatusLabel(JournalStatus s) => s switch
    {
        JournalStatus.Draft => "Draf", JournalStatus.Posted => "Diposting", JournalStatus.Reversed => "Dibalik",
        _ => throw new ArgumentOutOfRangeException(nameof(s), s, "unknown journal status"),
    };
    public static string Badge(JournalStatus s) => s switch
    {
        JournalStatus.Draft => "fdy-badge", JournalStatus.Posted => "fdy-badge fdy-badge--success",
        JournalStatus.Reversed => "fdy-badge fdy-badge--warning",
        _ => throw new ArgumentOutOfRangeException(nameof(s), s, "unknown journal status"),
    };
    /// <summary>-1250000 → "(1.250.000)", 1250000 → "1.250.000", 0 → "0".</summary>
    public static string FormatAmount(long n)
    {
        string s = Math.Abs(n).ToString("#,0", Groups);
        return n < 0 ? $"({s})" : s;
    }
    public static string FormatSide(long n) => n == 0 ? string.Empty : FormatAmount(n);
    /// <summary>"2026-12-03" → "03/12/2026", cut from the ISO text so every stack prints the same thing.</summary>
    public static string FormatDate(string iso) => $"{iso[8..10]}/{iso[5..7]}/{iso[..4]}";
    public static string FormatDateTime(string iso) => $"{FormatDate(iso[..10])} {iso[11..16]}";
    public static bool Moves(Journal j) => j.Status != JournalStatus.Draft;
    private static long SideOn(Journal j, string code, bool debit) => j.Lines.Where(l => l.Account == code).Sum(l => debit ? l.Debit : l.Credit);

    public static IReadOnlyList<RegisterRow> RegisterRows(Register register, Account account)
    {
        long sign = account.DebitNormal ? 1 : -1;
        long balance = register.Opening;
        List<RegisterRow> rows = new();
        foreach (Journal j in register.Journals)
        {
            long d = SideOn(j, account.Code, true);
            long c = SideOn(j, account.Code, false);
            if (!Moves(j)) { rows.Add(new RegisterRow(j, d, c, null)); continue; }
            balance += sign * (d - c);
            rows.Add(new RegisterRow(j, d, c, balance));
        }
        return rows;
    }
    public static Totals TotalsOf(long opening, IReadOnlyList<RegisterRow> all, IReadOnlyList<RegisterRow> shown)
    {
        long? last = all.LastOrDefault(r => r.Balance is not null)?.Balance;
        List<RegisterRow> moving = shown.Where(r => r.Balance is not null).ToList();
        return new Totals(opening, moving.Sum(r => r.Debit), moving.Sum(r => r.Credit), last ?? opening);
    }
    public static bool Filtering(string query, IReadOnlyCollection<JournalStatus> statuses) => query.Trim() != string.Empty || statuses.Count > 0;
    public static bool Matches(RegisterRow row, string query, IReadOnlyCollection<JournalStatus> statuses)
    {
        string q = query.Trim();
        Journal j = row.Journal;
        bool text = q == string.Empty || j.Number.Contains(q, StringComparison.OrdinalIgnoreCase) || j.Description.Contains(q, StringComparison.OrdinalIgnoreCase);
        return text && (statuses.Count == 0 || statuses.Contains(j.Status));
    }
    /// <summary>"1.250.000" or "1250000" → 1250000; "" → 0; anything else → null.</summary>
    public static long? ParseAmount(string text)
    {
        string t = new(text.Where(ch => ch != '.' && !char.IsWhiteSpace(ch)).ToArray());
        if (t == string.Empty) return 0;
        return t.All(char.IsAsciiDigit) && long.TryParse(t, NumberStyles.None, CultureInfo.InvariantCulture, out long v) ? v : null;
    }
    public static JournalCheck CheckJournal(string date, string description, IReadOnlyList<LineDraft> lines, IReadOnlyList<Period> periods)
    {
        List<(long? D, long? C)> parsed = lines.Select(l => (ParseAmount(l.Debit), ParseAmount(l.Credit))).ToList();
        List<string?> lineErrors = lines.Select((l, i) =>
        {
            (long? d, long? c) = parsed[i];
            if (d is null || c is null) return "Nominal hanya angka";
            if ((d > 0) == (c > 0)) return "Isi debit atau kredit, salah satu saja";
            if (l.Account == string.Empty) return "Pilih akun";
            return (string?)null;
        }).ToList();
        long debit = parsed.Sum(p => p.D ?? 0);
        long credit = parsed.Sum(p => p.C ?? 0);
        Period? period = date.Length >= 7 ? periods.FirstOrDefault(x => x.Id == date[..7]) : null;
        return new JournalCheck(
            lineErrors,
            lines.Count < 2 ? "Jurnal butuh minimal dua baris" : null,
            debit, credit,
            debit != credit ? $"Selisih Rp {FormatAmount(Math.Abs(debit - credit))}, debit dan kredit harus sama" : null,
            period is null || !period.Open ? "Tanggal harus di periode yang masih terbuka" : null,
            description.Trim() == string.Empty ? "Keterangan wajib diisi" : null);
    }
    /// <summary>A checked form as the data class's JournalInput. Throws if the form did not pass CheckJournal.</summary>
    public static JournalInput ToInput(string? number, string date, string description, IReadOnlyList<LineDraft> lines) =>
        new(number, date, description.Trim(), lines.Select(l =>
        {
            long? d = ParseAmount(l.Debit);
            long? c = ParseAmount(l.Credit);
            if (d is null || c is null) throw new FormatException($"ToInput: unparsed amount on {l.Account} (\"{l.Debit}\", \"{l.Credit}\")");
            return new Line(l.Account, d.Value, c.Value, l.Note.Trim());
        }).ToList());
    public static IReadOnlyList<LineDraft> DraftsOf(Journal j) =>
        j.Lines.Select(l => new LineDraft(l.Account,
            l.Debit == 0 ? string.Empty : l.Debit.ToString(CultureInfo.InvariantCulture),
            l.Credit == 0 ? string.Empty : l.Credit.ToString(CultureInfo.InvariantCulture), l.Note)).ToList();
    /// <summary>The post confirmation's first detail: "Rp 1.800.000 di 2 akun".</summary>
    public static string PostSummary(IReadOnlyList<Line> lines) =>
        $"Rp {FormatAmount(lines.Sum(l => l.Debit))} di {lines.Select(l => l.Account).Distinct().Count()} akun";
}
