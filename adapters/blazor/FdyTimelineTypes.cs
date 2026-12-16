namespace Freeday.Blazor;

/// <summary>An event's status: the item modifier (<c>fdy-timeline__item--success</c> and the rest). Null is neutral.</summary>
public enum FdyTimelineLevel { Success, Warning, Danger, Muted }

/// <summary>Where a type filter runs: in the browser (<c>Local</c>), or in the app through <c>Filter</c> (<c>Remote</c>).</summary>
public enum FdyTimelineFilterMode { Local, Remote }

/// <summary>One event of an <see cref="FdyTimeline{TEvent}"/>. <see cref="At"/> is wall-clock
/// <c>YYYY-MM-DDTHH:mm</c>, optional seconds and fraction, with no zone: a Z or an offset throws. <see cref="Type"/> is
/// the event type a filter chip shows. Title and text are written as text, never as markup. Not sealed: an app's
/// record can inherit it and add its own fields, which the templates then see.</summary>
public record FdyTimelineEvent(string Key, string At, string Type, string Title)
{
    /// <summary>The line under the title; null or empty draws none.</summary>
    public string? Text { get; init; }

    /// <summary>The status modifier; null is neutral.</summary>
    public FdyTimelineLevel? Level { get; init; }
}

/// <summary>One chip of the filter row: the event type it shows, and its label.</summary>
public sealed record FdyTimelineType(string Value, string Label);

/// <summary>One day of the feed, <c>YYYY-MM-DD</c>, with its events newest first.</summary>
public sealed record FdyTimelineDay<TEvent>(string Date, IReadOnlyList<TEvent> Events) where TEvent : FdyTimelineEvent;

/// <summary><c>fdy-timeline-filter</c> as it crosses from JS: the selection the kit applied.</summary>
public sealed record FdyTimelineFilterApplied(IReadOnlyList<string> Types);

/// <summary>A remote filter call handed to <c>Filter</c>: the types to show, and a token the component cancels when the
/// kit aborts the call (a later change overtook it, or the component went away).</summary>
public sealed record FdyTimelineFilterRequest(IReadOnlyList<string> Types, CancellationToken Cancellation);
