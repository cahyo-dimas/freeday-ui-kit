namespace Freeday.Blazor;

/// <summary>The view an <see cref="FdyCalendar{TEvent}"/> draws.</summary>
public enum FdyCalendarView { Month, Agenda }

/// <summary>An event's level: the badge vocabulary (<c>fdy-calendar__event--success</c> and the rest). Null is neutral.</summary>
public enum FdyCalendarLevel { Success, Warning, Danger, Info }

/// <summary><c>fdy-calendar-navigate</c> as it crosses from JS, already cancelled by <c>FreedayBlazor.calendarOn</c>.
/// <see cref="View"/> is <c>month</c> or <c>agenda</c>; <see cref="Reason"/> is <c>prev</c>, <c>next</c>, <c>today</c>,
/// <c>view</c>, <c>keyboard</c> or <c>drag</c> (a drag resting on Previous or Next).</summary>
public sealed record FdyCalendarNavigate(string Month, string View, string Reason);

/// <summary><c>fdy-calendar-open</c> as it crosses from JS: an event was activated.</summary>
public sealed record FdyCalendarOpen(string Key);

/// <summary><c>fdy-calendar-day</c> as it crosses from JS, already cancelled by <c>calendarOn</c> because <c>OnDay</c> is bound.</summary>
public sealed record FdyCalendarDayClick(string Date);

/// <summary>A day click handed to <c>OnDay</c>. Call <see cref="PreventDefault"/> to keep the kit's day panel shut;
/// otherwise the component opens it once the handler returns.</summary>
public sealed class FdyCalendarDayRequest
{
    public FdyCalendarDayRequest(string date)
    {
        Date = date;
    }

    /// <summary>The day clicked, <c>YYYY-MM-DD</c>.</summary>
    public string Date { get; }

    /// <summary>True once <see cref="PreventDefault"/> was called.</summary>
    public bool DefaultPrevented { get; private set; }

    /// <summary>Keep the day panel shut (open your own form instead).</summary>
    public void PreventDefault() => DefaultPrevented = true;
}

/// <summary>One date a lifted event could be dropped on, with the dates it would get there.</summary>
public sealed record FdyCalendarTarget(string Date, FdyCalendarDates To);

/// <summary><c>fdy-calendar-lift</c> as it crosses from JS: the lifted event's key and dates, and every date the grid
/// shows. The component runs <c>CanMove</c> once for each target and answers with the refused ones.</summary>
public sealed record FdyCalendarLift(string Key, FdyCalendarDates From, IReadOnlyList<FdyCalendarTarget> Targets);
