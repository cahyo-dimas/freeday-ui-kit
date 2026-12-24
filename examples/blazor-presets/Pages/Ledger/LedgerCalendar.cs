namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>
/// The ledger's calendar copy: the Indonesian names of the period picker's and the date pickers' arrows, title
/// buttons and empty field (the wrappers default to English; month and weekday names already follow lang="id").
/// The same text as the Vue and React apps' calendar.ts. The title strings are the enhancer's templates:
/// <c>{label}</c> is the period shown, <c>{start}</c> and <c>{end}</c> the page of years.
/// </summary>
public static class LedgerCalendar
{
    public const string MonthPlaceholder = "Pilih bulan";
    public const string DatePlaceholder = "Pilih tanggal";
    public const string PrevMonth = "Bulan sebelumnya";
    public const string NextMonth = "Bulan berikutnya";
    public const string PrevYear = "Tahun sebelumnya";
    public const string NextYear = "Tahun berikutnya";
    public const string PrevYears = "Rentang tahun sebelumnya";
    public const string NextYears = "Rentang tahun berikutnya";
    public const string ChooseMonth = "{label}, pilih bulan";
    public const string ChooseYear = "{label}, pilih tahun";
    public const string BackToMonths = "{start} sampai {end}, kembali ke bulan";
}
