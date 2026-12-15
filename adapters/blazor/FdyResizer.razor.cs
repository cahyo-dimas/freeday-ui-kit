using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A drag handle on one edge of a pane (#150), over freeday-resizer.js. Place it beside the pane
/// whose id is <see cref="Controls"/>; the size is written as <see cref="Property"/> on the handle's
/// parent. Bind <see cref="Size"/> with <c>@bind-Size</c> to keep it.</summary>
public partial class FdyResizer
{
    /// <summary>The id of the pane the handle resizes.</summary>
    [Parameter, EditorRequired] public string Controls { get; set; } = "";
    /// <summary>The pane edge the handle sits on.</summary>
    [Parameter, EditorRequired] public FdyResizerEdge Edge { get; set; }
    /// <summary>The custom property the size is written to, starting with <c>--</c>. The pane's CSS
    /// reads it, with its default size as the fallback.</summary>
    [Parameter, EditorRequired] public string Property { get; set; } = "";
    /// <summary>The smallest size in px. Default 192.</summary>
    [Parameter] public int Min { get; set; } = 192;
    /// <summary>The largest size in px. Default 480.</summary>
    [Parameter] public int Max { get; set; } = 480;
    /// <summary>The size in px, or <c>null</c> for the stylesheet's default. Bind it with
    /// <c>@bind-Size</c>. A value outside the bounds is clamped, and the clamped value is reported.</summary>
    [Parameter] public int? Size { get; set; }
    /// <summary>The size settled: a key, the end of a drag, or <c>null</c> after a double-click reset.</summary>
    [Parameter] public EventCallback<int?> SizeChanged { get; set; }
    /// <summary>The handle's accessible name. Default <c>Resize panel</c>.</summary>
    [Parameter] public string Label { get; set; } = "Resize panel";
    /// <summary>Adds <c>fdy-resizer--accent</c>: a primary-strong line and focus ring over a primary-soft band.</summary>
    [Parameter] public bool Accent { get; set; }
    /// <summary>The sentence a lift says, for <c>data-fdy-text-resize-lifted</c>. <c>null</c> keeps the kit's
    /// English default.</summary>
    [Parameter] public string? LiftedText { get; set; }
    /// <summary>The sentence a placed edge says, for <c>data-fdy-text-resize-placed</c>; <c>{px}</c> is the new
    /// size. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? PlacedText { get; set; }
    /// <summary>The sentence a cancelled lift says, for <c>data-fdy-text-resize-cancelled</c>. <c>null</c> keeps
    /// the kit's English default.</summary>
    [Parameter] public string? CancelledText { get; set; }

    /* The Size value this component last pushed down or heard back, so an echo is not pushed again. */
    private int? _seen;
    /* The Size parameter as it last arrived, to tell the app's change from a re-render. */
    private int? _paramSize;
    /* Size changed in the last parameter set and has not been looked at by a render yet. */
    private bool _sizeChanged;
    private string HandleClass => Accent ? "fdy-resizer fdy-resizer--accent" : "fdy-resizer";
    /* OnParametersSet has refused an undefined Edge before any render reads this. */
    private string EdgeName => Edge.ToString().ToLowerInvariant();

    protected override void OnParametersSet()
    {
        if (string.IsNullOrWhiteSpace(Controls))
            throw new ArgumentException("FdyResizer: Controls must be the id of the pane the handle resizes.", nameof(Controls));
        if (!Enum.IsDefined(Edge))
            throw new ArgumentException($"FdyResizer: Edge must be Left, Right, Top or Bottom, got {(int)Edge}.", nameof(Edge));
        if (string.IsNullOrEmpty(Property) || !Property.StartsWith("--", StringComparison.Ordinal))
            throw new ArgumentException($"FdyResizer: Property must name a custom property starting with --, got \"{Property}\".", nameof(Property));
        _sizeChanged = Size != _paramSize;
        _paramSize = Size;
    }

    /// <summary>Binds this handle only, not every enhancer under it.</summary>
    protected override ValueTask HydrateAsync() => JS.InvokeVoidAsync("FreedayResizer.init", Root);

    protected override async ValueTask OnHydratedAsync()
    {
        await SubscribeAsync("fdy-resize", nameof(OnResized));
        if (Size is not null) await ApplySizeAsync();
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        bool sizeChanged = _sizeChanged;
        _sizeChanged = false;
        // Only the app's change goes down. A render for another parameter leaves an unbound or one-way
        // Size as it was, and pushing it would snap the pane back from where the user dragged it.
        if (!firstRender && Hydrated && sizeChanged && Size != _seen) await ApplySizeAsync();
    }

    /// <summary>Push the app's size down: <c>null</c> removes the property, a number is clamped, and the
    /// clamped value is reported when it differs, so the bound copy follows. The clamp is the enhancer's
    /// (Max wins when Min is above it), and the bound copy of the clamped value is not pushed again.</summary>
    private async Task ApplySizeAsync()
    {
        int? clamped = Size is int px ? Math.Min(Max, Math.Max(Min, px)) : null;
        _seen = clamped;
        await JS.InvokeVoidAsync("FreedayResizer.setSize", Root, clamped);
        if (clamped != Size) await SizeChanged.InvokeAsync(clamped);
    }

    /// <summary>Invoked by the bridge when the size settles: a key, the end of a drag, or a reset
    /// (<c>null</c>).</summary>
    [JSInvokable]
    public async Task OnResized(ResizeDetail detail)
    {
        _seen = detail.Size;
        await SizeChanged.InvokeAsync(detail.Size);
    }

    public sealed record ResizeDetail(int? Size);
}
