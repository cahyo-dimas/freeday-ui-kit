using System.Globalization;
using System.Text.RegularExpressions;

namespace Freeday.Blazor;

/// <summary>
/// The activity timeline's layout core, a mirror of <c>adapters/core/timeline-layout.js</c> held to the same fixtures
/// (test/fixtures/timeline): days newest first, events newest first inside a day, equal times in input order. Times are
/// read as wall-clock values, so no zone moves an event. Where the JS core throws <c>TypeError</c> this throws
/// <see cref="ArgumentException"/>, and <see cref="ArgumentOutOfRangeException"/> where it throws <c>RangeError</c>.
/// </summary>
public static class FdyTimelineLayout
{
    private static readonly Regex WallRe = new("^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2})(?::([0-9]{2})(?:\\.([0-9]{1,9}))?)?\\z", RegexOptions.CultureInvariant);
    private static readonly Regex ZoneRe = new("T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\\.[0-9]+)?)?(?:Z|[+-][0-9]{2}:?[0-9]{2})\\z", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase);

    /// <summary>One checked event with its wall-clock time in milliseconds and its input index for the stable sort.</summary>
    private sealed record Row<TEvent>(TEvent Event, long At, string Day, int Index);

    /// <summary>The events grouped by day. Returns the caller's own objects.</summary>
    /// <exception cref="ArgumentException">A null list or event, an empty or repeated key, an <c>At</c> that is not
    /// wall-clock time, an empty type or a null title.</exception>
    /// <exception cref="ArgumentOutOfRangeException">A <c>Level</c> outside the enum.</exception>
    public static IReadOnlyList<FdyTimelineDay<TEvent>> GroupByDay<TEvent>(IReadOnlyList<TEvent> events) where TEvent : FdyTimelineEvent
    {
        if (events is null) throw new ArgumentException("timeline: events must be a list, got null.", nameof(events));
        HashSet<string> seen = new(StringComparer.Ordinal);
        List<Row<TEvent>> rows = new(events.Count);
        for (int i = 0; i < events.Count; i++)
        {
            TEvent ev = events[i] ?? throw new ArgumentException($"timeline: event {i} must be an object.", nameof(events));
            if (string.IsNullOrEmpty(ev.Key)) throw new ArgumentException($"timeline: event {i} needs a non-empty string key.", nameof(events));
            if (!seen.Add(ev.Key)) throw new ArgumentException($"timeline: event \"{ev.Key}\" appears twice; every key must be unique.", nameof(events));
            long at = ReadAt(ev.Key, ev.At);
            if (string.IsNullOrEmpty(ev.Type)) throw Refuse(ev.Key, "type", ev.Type, "must be a non-empty string.");
            if (ev.Title is null) throw Refuse(ev.Key, "title", null, "must be a string.");
            if (ev.Level is { } level && !Enum.IsDefined(level))
            {
                throw new ArgumentOutOfRangeException(nameof(events), level,
                    $"timeline: event \"{ev.Key}\" level {(int)level} is not Success, Warning, Danger, Muted or null.");
            }
            rows.Add(new Row<TEvent>(ev, at, ev.At[..10], i));
        }
        rows.Sort((a, b) => b.At != a.At ? b.At.CompareTo(a.At) : a.Index.CompareTo(b.Index));
        List<FdyTimelineDay<TEvent>> days = new();
        List<TEvent>? open = null;
        string? openDate = null;
        foreach (Row<TEvent> row in rows)
        {
            if (open is not null && openDate == row.Day)
            {
                open.Add(row.Event);
                continue;
            }
            open = new List<TEvent> { row.Event };
            openDate = row.Day;
            days.Add(new FdyTimelineDay<TEvent>(row.Day, open));
        }
        return days;
    }

    /// <summary>An event's <c>At</c> as milliseconds on the wall clock.</summary>
    private static long ReadAt(string key, string? value)
    {
        if (value is null) throw Refuse(key, "at", null, "must be a string.");
        if (ZoneRe.IsMatch(value)) throw Refuse(key, "at", value, "carries a time zone; convert it to wall-clock time first (USAGE.md, Dates and time).");
        Match m = WallRe.Match(value);
        if (!m.Success) throw Refuse(key, "at", value, "is not YYYY-MM-DDTHH:mm (seconds and a fraction are allowed).");
        int y = Num(m.Groups[1].Value);
        int mo = Num(m.Groups[2].Value);
        int d = Num(m.Groups[3].Value);
        int h = Num(m.Groups[4].Value);
        int min = Num(m.Groups[5].Value);
        int s = m.Groups[6].Success ? Num(m.Groups[6].Value) : 0;
        int ms = m.Groups[7].Success ? Num((m.Groups[7].Value + "00")[..3]) : 0;
        if (y < 1000 || mo < 1 || mo > 12 || d < 1 || d > DateTime.DaysInMonth(y, mo) || h > 23 || min > 59 || s > 59)
        {
            throw Refuse(key, "at", value, "is not a real date and time.");
        }
        return new DateTime(y, mo, d, h, min, s, ms, DateTimeKind.Utc).Ticks / TimeSpan.TicksPerMillisecond;
    }

    private static int Num(string digits) => int.Parse(digits, NumberStyles.None, CultureInfo.InvariantCulture);

    private static ArgumentException Refuse(string key, string field, string? value, string why) =>
        new($"timeline: event \"{key}\" {field} {(value is null ? "null" : "\"" + value + "\"")} {why}");
}
