using System.Globalization;
using System.Text.RegularExpressions;

namespace Freeday.Blazor;

/// <summary>
/// One event as the calendar layout reads it. All-day: <c>YYYY-MM-DD</c>, <see cref="End"/> inclusive. Timed:
/// <c>YYYY-MM-DDTHH:mm</c> with optional seconds and fraction, <see cref="End"/> exclusive. No zone: a Z or an
/// offset throws. A null End is one day, or a point in time.
/// </summary>
public sealed record FdyCalendarEntry(string Key, string Start, string? End, bool AllDay);

/// <summary>The first column of the month grid.</summary>
public enum FdyWeekStart { Monday, Sunday }

/// <summary>An event row starts a run here; a spacer keeps rows aligned under a run or an empty lane.</summary>
public enum FdyCalendarRowKind { Event, Spacer }

/// <summary>One visible row of a day. For an Event row, <see cref="Span"/> is the run's length in days.</summary>
public sealed record FdyCalendarRow(FdyCalendarRowKind Kind, string? Key, int Span, bool ContinuesBefore, bool ContinuesAfter);

/// <summary>One date of the grid: its visible rows, the keys behind "+N more", and the day panel's list.</summary>
public sealed record FdyCalendarDay(string Date, bool InMonth, bool Today, IReadOnlyList<FdyCalendarRow> Rows,
    IReadOnlyList<string> Hidden, IReadOnlyList<string> All);

public sealed record FdyCalendarWeek(IReadOnlyList<FdyCalendarDay> Days);

public sealed record FdyCalendarMonth(IReadOnlyList<FdyCalendarWeek> Weeks);

public sealed record FdyAgendaItem(string Key, int Part, int Parts);

public sealed record FdyAgendaDay(string Date, IReadOnlyList<FdyAgendaItem> Items);

/// <summary>An event's dates as the move layer reports them, in the input's own string forms: <c>YYYY-MM-DD</c>, or
/// <c>YYYY-MM-DDTHH:mm</c> with seconds and fraction kept as written. A null <see cref="End"/> is one day or a point in time.</summary>
public sealed record FdyCalendarDates(string Start, string? End);

/// <summary><c>fdy-calendar-move</c>: <see cref="To"/> is <see cref="From"/> moved by <see cref="Days"/> whole days.
/// Apply it with <see cref="FdyCalendarLayout.ApplyMove{T}"/>.</summary>
public sealed record FdyCalendarMove(string Key, int Days, FdyCalendarDates From, FdyCalendarDates To);

/// <summary>
/// The event calendar's layout, case for case with adapters/core/calendar-layout.js on test/fixtures/calendar.
/// Dates are day numbers (<see cref="DateOnly.DayNumber"/>), never a <see cref="DateTime"/> in some zone, so the
/// server's zone cannot move an event.
/// </summary>
public static class FdyCalendarLayout
{
    private const long DayMs = 86_400_000L;
    private static readonly Regex DateRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})\\z", RegexOptions.CultureInvariant);
    private static readonly Regex WallRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\\.([0-9]{1,9}))?)?\\z", RegexOptions.CultureInvariant);
    private static readonly Regex ZoneRe = new("T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})\\z", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);
    private static readonly Regex MonthRe = new("^([0-9]{4})-([0-9]{2})\\z", RegexOptions.CultureInvariant);
    private static readonly FdyCalendarRow Spacer = new(FdyCalendarRowKind.Spacer, null, 0, false, false);

    /// <summary>The first and last day a moved date may land on: the years <see cref="DayOf"/> reads.</summary>
    private static readonly long MinDay = new DateOnly(1000, 1, 1).DayNumber;
    private static readonly long MaxDay = new DateOnly(9999, 12, 31).DayNumber;

    private sealed record Item(string Key, bool AllDay, long StartDay, long LastDay, long At);

    private static int Num(Group g) => int.Parse(g.Value, NumberStyles.None, CultureInfo.InvariantCulture);

    private static long? DayOf(int y, int m, int d)
    {
        if (y < 1000 || m < 1 || m > 12 || d < 1 || d > DateTime.DaysInMonth(y, m)) return null;
        return new DateOnly(y, m, d).DayNumber;
    }

    private static string IsoOf(long day) => DateOnly.FromDayNumber((int)day).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static long? DayNumber(string? iso)
    {
        var m = iso is null ? null : DateRe.Match(iso);
        return m is { Success: true } ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), Num(m.Groups[3])) : null;
    }

    /// <summary>A refused value. <paramref name="who"/> opens the message: <c>calendar: event "key"</c> for an event,
    /// <c>shiftCalendarDates:</c> for a move, the same words as the JS core.</summary>
    private static ArgumentException Refuse(string who, string field, string value, string why)
        => new($"{who} {field} \"{value}\" {why}");

    private static long ReadDay(string who, string field, string value)
    {
        if (value.Contains('T')) throw Refuse(who, field, value, "is not a date: an all-day event takes YYYY-MM-DD, without a time.");
        return DayNumber(value) ?? throw Refuse(who, field, value, "is not a valid YYYY-MM-DD date.");
    }

    private static long ReadWall(string who, string field, string value)
    {
        if (ZoneRe.IsMatch(value)) throw Refuse(who, field, value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
        if (DateRe.IsMatch(value)) throw Refuse(who, field, value, "has no time: a timed event takes YYYY-MM-DDTHH:mm.");
        var m = WallRe.Match(value);
        var day = m.Success ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), Num(m.Groups[3])) : null;
        var h = m.Success ? Num(m.Groups[4]) : 0;
        var min = m.Success ? Num(m.Groups[5]) : 0;
        var s = m.Success && m.Groups[6].Success ? Num(m.Groups[6]) : 0;
        if (day is null || h > 23 || min > 59 || s > 59) throw Refuse(who, field, value, "is not a valid YYYY-MM-DDTHH:mm time.");
        var ms = m.Groups[7].Success ? int.Parse((m.Groups[7].Value + "00")[..3], NumberStyles.None, CultureInfo.InvariantCulture) : 0;
        return day.Value * DayMs + h * 3_600_000L + min * 60_000L + s * 1000L + ms;
    }

    private static Item ReadEntry(FdyCalendarEntry e)
    {
        if (e is null) throw new ArgumentException("calendar: every event must be an object.");
        if (string.IsNullOrEmpty(e.Key)) throw new ArgumentException("calendar: every event needs a non-empty string key.");
        string who = $"calendar: event \"{e.Key}\"";
        if (e.Start is null) throw Refuse(who, "start", "", "must be a string.");
        if (e.AllDay)
        {
            var startDay = ReadDay(who, "start", e.Start);
            var lastDay = e.End is null ? startDay : ReadDay(who, "end", e.End);
            if (lastDay < startDay) throw new ArgumentException($"calendar: event \"{e.Key}\" ends ({e.End}) before it starts ({e.Start}).");
            return new Item(e.Key, true, startDay, lastDay, startDay * DayMs);
        }
        var at = ReadWall(who, "start", e.Start);
        var endAt = e.End is null ? at : ReadWall(who, "end", e.End);
        if (endAt < at) throw new ArgumentException($"calendar: event \"{e.Key}\" ends ({e.End}) before it starts ({e.Start}).");
        var first = at / DayMs;
        return new Item(e.Key, false, first, endAt == at ? first : (endAt - 1) / DayMs, at);
    }

    private static List<Item> ReadAll(IReadOnlyList<FdyCalendarEntry> entries)
    {
        ArgumentNullException.ThrowIfNull(entries);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var items = new List<Item>(entries.Count);
        foreach (var e in entries)
        {
            var item = ReadEntry(e);
            if (!seen.Add(item.Key)) throw new ArgumentException($"calendar: two events share the key \"{item.Key}\".");
            items.Add(item);
        }
        return items;
    }

    private static int ByMulti(Item a, Item b)
    {
        if (a.StartDay != b.StartDay) return a.StartDay.CompareTo(b.StartDay);
        var spanA = a.LastDay - a.StartDay;
        var spanB = b.LastDay - b.StartDay;
        if (spanA != spanB) return spanB.CompareTo(spanA);
        if (a.AllDay != b.AllDay) return a.AllDay ? -1 : 1;
        if (a.At != b.At) return a.At.CompareTo(b.At);
        return string.CompareOrdinal(a.Key, b.Key);
    }

    private static int BySingle(Item a, Item b)
    {
        if (a.AllDay != b.AllDay) return a.AllDay ? -1 : 1;
        if (a.At != b.At) return a.At.CompareTo(b.At);
        return string.CompareOrdinal(a.Key, b.Key);
    }

    private static int ByAt(Item a, Item b) => a.At != b.At ? a.At.CompareTo(b.At) : string.CompareOrdinal(a.Key, b.Key);

    private static List<Item> DayOrder(IEnumerable<Item> items, long d)
    {
        var on = items.Where(x => x.StartDay <= d && x.LastDay >= d).ToList();
        var early = on.Where(x => x.AllDay || x.StartDay < d).ToList();
        early.Sort(ByAt);
        var timed = on.Where(x => !x.AllDay && x.StartDay == d).ToList();
        timed.Sort(ByAt);
        early.AddRange(timed);
        return early;
    }

    private static FdyCalendarWeek LayoutWeek(List<Item> items, long ws, long first, long last, long? today, int max)
    {
        var we = ws + 6;
        var covering = items.Where(x => x.StartDay <= we && x.LastDay >= ws).ToList();
        var multi = covering.Where(x => x.LastDay > x.StartDay).ToList();
        multi.Sort(ByMulti);
        var single = covering.Where(x => x.LastDay == x.StartDay).ToList();
        single.Sort(BySingle);
        var lanes = Enumerable.Range(0, 7).Select(_ => new List<Item?>()).ToArray();
        bool Taken(int c, int lane) => lane < lanes[c].Count && lanes[c][lane] is not null;
        void Put(int c, int lane, Item x)
        {
            while (lanes[c].Count <= lane) lanes[c].Add(null);
            lanes[c][lane] = x;
        }
        var placed = new List<(Item Item, int C0, int C1, int Lane)>();
        foreach (var x in multi)
        {
            var c0 = (int)(Math.Max(x.StartDay, ws) - ws);
            var c1 = (int)(Math.Min(x.LastDay, we) - ws);
            var lane = 0;
            while (Enumerable.Range(c0, c1 - c0 + 1).Any(c => Taken(c, lane))) lane++;
            for (var c = c0; c <= c1; c++) Put(c, lane, x);
            placed.Add((x, c0, c1, lane));
        }
        foreach (var x in single)
        {
            var c = (int)(x.StartDay - ws);
            var lane = 0;
            while (Taken(c, lane)) lane++;
            Put(c, lane, x);
            placed.Add((x, c, c, lane));
        }
        var visible = lanes.Select(col => col.Count <= max ? col.Count : max - 1).ToArray();
        var rows = visible.Select(n => Enumerable.Repeat(Spacer, n).ToList()).ToArray();
        foreach (var p in placed)
        {
            var c = p.C0;
            while (c <= p.C1)
            {
                if (p.Lane >= visible[c]) { c++; continue; }
                var end = c;
                while (end + 1 <= p.C1 && p.Lane < visible[end + 1]) end++;
                rows[c][p.Lane] = new FdyCalendarRow(FdyCalendarRowKind.Event, p.Item.Key, end - c + 1,
                    p.Item.StartDay < ws + c, p.Item.LastDay > ws + end);
                c = end + 1;
            }
        }
        var days = new List<FdyCalendarDay>(7);
        for (var c = 0; c < 7; c++)
        {
            var d = ws + c;
            var hidden = new List<string>();
            for (var lane = visible[c]; lane < lanes[c].Count; lane++) if (lanes[c][lane] is { } x) hidden.Add(x.Key);
            days.Add(new FdyCalendarDay(IsoOf(d), d >= first && d <= last, today == d, rows[c], hidden,
                DayOrder(covering, d).Select(x => x.Key).ToList()));
        }
        return new FdyCalendarWeek(days);
    }

    /// <summary>The weeks of one month, laid out.</summary>
    /// <exception cref="ArgumentException">An event does not parse; the message names its key.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A malformed month or today, or maxPerDay below 2. Month 9999-12 overflows <see cref="DateOnly"/> and throws too.</exception>
    public static FdyCalendarMonth LayoutMonth(IReadOnlyList<FdyCalendarEntry> entries, string month, FdyWeekStart weekStart, int maxPerDay, string? today)
    {
        if (!Enum.IsDefined(weekStart)) throw new ArgumentOutOfRangeException(nameof(weekStart), weekStart, "layoutMonth: weekStart must be monday or sunday.");
        var m = MonthRe.Match(month ?? "");
        var first = m.Success ? DayOf(Num(m.Groups[1]), Num(m.Groups[2]), 1) : null;
        if (first is null) throw new ArgumentOutOfRangeException(nameof(month), month, $"layoutMonth: month must be YYYY-MM, got \"{month}\".");
        if (maxPerDay < 2) throw new ArgumentOutOfRangeException(nameof(maxPerDay), maxPerDay, "layoutMonth: maxPerDay must be an integer of at least 2.");
        long? todayDay = null;
        if (today is not null)
        {
            todayDay = DayNumber(today) ?? throw new ArgumentOutOfRangeException(nameof(today), today, $"layoutMonth: today must be YYYY-MM-DD, got \"{today}\".");
        }
        var items = ReadAll(entries);
        var y = Num(m.Groups[1]);
        var mo = Num(m.Groups[2]);
        long last = DayOf(y, mo, DateTime.DaysInMonth(y, mo))!.Value;
        long Lead(long d)
        {
            var wd = (int)DateOnly.FromDayNumber((int)d).DayOfWeek;
            return weekStart == FdyWeekStart.Monday ? (wd + 6) % 7 : wd;
        }
        var weeks = new List<FdyCalendarWeek>();
        for (var ws = first.Value - Lead(first.Value); ws <= last + 6 - Lead(last); ws += 7)
        {
            weeks.Add(LayoutWeek(items, ws, first.Value, last, todayDay, maxPerDay));
        }
        return new FdyCalendarMonth(weeks);
    }

    /// <summary>Every date from <paramref name="from"/> to <paramref name="to"/> (inclusive) that has events.</summary>
    /// <exception cref="ArgumentException">An event does not parse.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A malformed bound, or to before from.</exception>
    public static IReadOnlyList<FdyAgendaDay> AgendaDays(IReadOnlyList<FdyCalendarEntry> entries, string from, string to)
    {
        var f = DayNumber(from);
        var t = DayNumber(to);
        if (f is null || t is null || t < f) throw new ArgumentOutOfRangeException(nameof(from), $"{from}..{to}", "agendaDays: from and to must be YYYY-MM-DD with from <= to.");
        var items = ReadAll(entries);
        var output = new List<FdyAgendaDay>();
        for (var d = f.Value; d <= t.Value; d++)
        {
            var list = DayOrder(items, d);
            if (list.Count == 0) continue;
            output.Add(new FdyAgendaDay(IsoOf(d), list.Select(x => new FdyAgendaItem(x.Key, (int)(d - x.StartDay + 1), (int)(x.LastDay - x.StartDay + 1))).ToList()));
        }
        return output;
    }

    /// <summary>The dates an event gets when it moves by <paramref name="days"/> whole days: start and end shift
    /// together, each keeps its own time as written, and a null End stays null. Mirrors <c>shiftCalendarDates</c>.</summary>
    /// <exception cref="ArgumentException">Dates that do not parse (the message names the value), mix the two forms, or end first.</exception>
    /// <exception cref="ArgumentOutOfRangeException">The result falls before year 1000 or after 9999.</exception>
    public static FdyCalendarDates ShiftDates(FdyCalendarDates dates, int days)
    {
        ArgumentNullException.ThrowIfNull(dates);
        const string who = "shiftCalendarDates:";
        if (dates.Start is null) throw Refuse(who, "start", "", "must be a string.");
        bool timed = dates.Start.Contains('T');
        long first = timed ? ReadWall(who, "start", dates.Start) : ReadDay(who, "start", dates.Start);
        long last = dates.End is null ? first : timed ? ReadWall(who, "end", dates.End) : ReadDay(who, "end", dates.End);
        if (last < first) throw new ArgumentException($"shiftCalendarDates: end \"{dates.End}\" is before start \"{dates.Start}\".", nameof(dates));
        return new FdyCalendarDates(MoveValue(dates.Start, days), dates.End is null ? null : MoveValue(dates.End, days));
    }

    /// <summary>A validated date or wall-clock value moved by whole days, its time kept as written.</summary>
    private static string MoveValue(string value, int days)
    {
        long day = DayNumber(value[..10])!.Value + days;
        if (day < MinDay || day > MaxDay)
        {
            throw new ArgumentOutOfRangeException(nameof(days), days, $"shiftCalendarDates: moving \"{value}\" by {days} days leaves the years 1000 to 9999.");
        }
        return IsoOf(day) + value[10..];
    }

    /// <summary>The events after <paramref name="move"/>: a new list in which the event whose key is
    /// <c>move.Key</c> is replaced, in place, by <paramref name="withDates"/>(event, To.Start, To.End). The input list
    /// and every other event are untouched. Mirrors <c>applyCalendarMove</c>.</summary>
    /// <exception cref="ArgumentNullException">An argument, or move.To, is null.</exception>
    /// <exception cref="ArgumentException">move.To is not move.From moved by move.Days, or no event has move.Key.</exception>
    public static IReadOnlyList<T> ApplyMove<T>(IReadOnlyList<T> events, FdyCalendarMove move,
        Func<T, string> eventKey, Func<T, string, string?, T> withDates)
    {
        ArgumentNullException.ThrowIfNull(events);
        ArgumentNullException.ThrowIfNull(move);
        ArgumentNullException.ThrowIfNull(move.To);
        ArgumentNullException.ThrowIfNull(eventKey);
        ArgumentNullException.ThrowIfNull(withDates);
        FdyCalendarDates want = ShiftDates(move.From, move.Days);
        if (want.Start != move.To.Start || want.End != move.To.End)
        {
            throw new ArgumentException($"FdyCalendarLayout.ApplyMove: move \"{move.Key}\" goes to {move.To}, but {move.From} moved by {move.Days} days is {want}.", nameof(move));
        }
        int at = -1;
        for (int i = 0; i < events.Count; i++)
        {
            if (eventKey(events[i]) == move.Key) { at = i; break; }
        }
        if (at == -1) throw new ArgumentException($"FdyCalendarLayout.ApplyMove: no event has the key \"{move.Key}\".", nameof(move));
        List<T> result = new(events);
        result[at] = withDates(events[at], want.Start, want.End);
        return result;
    }
}
