using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A small non-modal dialog opened from a button that stays open while the user changes
/// choices (#129). Bind <see cref="Open"/>; the kit asks through <see cref="OpenChanged"/> and the
/// panel follows your answer.</summary>
public partial class FdyPopover
{
    /// <summary>Whether the panel is open. Bind it with <c>@bind-Open</c>.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>The kit asks to open (<c>true</c>) or close (<c>false</c>). Leave <see cref="Open"/> as it is to refuse.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>The panel's title; it names the dialog.</summary>
    [Parameter, EditorRequired] public string Title { get; set; } = "";
    /// <summary>The trigger's content (an avatar, an icon, text).</summary>
    [Parameter] public RenderFragment? TriggerContent { get; set; }
    /// <summary>The trigger's accessible name; needed when <see cref="TriggerContent"/> is not text.</summary>
    [Parameter] public string? TriggerLabel { get; set; }
    /// <summary>The trigger's class. Default <c>fdy-btn fdy-btn--ghost</c>.</summary>
    [Parameter] public string TriggerClass { get; set; } = "fdy-btn fdy-btn--ghost";
    /// <summary><c>"start"</c> (default) or <c>"end"</c>: which trigger edge the panel lines up with.</summary>
    [Parameter] public string Align { get; set; } = "start";
    /// <summary>The panel's body, usually one or more <c>.fdy-popover__section</c>.</summary>
    [Parameter] public RenderFragment? ChildContent { get; set; }
    /// <summary>The trigger's native <c>disabled</c> (#149). Turning it on while the panel is open closes
    /// the panel and reports <c>false</c> through <see cref="OpenChanged"/>.</summary>
    [Parameter] public bool TriggerDisabled { get; set; }

    private readonly string _panelId = "fdy-popover-" + Guid.NewGuid().ToString("N");
    private string _titleId => _panelId + "-title";
    private string PanelClass => Align == "end" ? "fdy-popover fdy-popover--end" : "fdy-popover";
    private int _token;
    private bool _applied;
    private bool _disposed;
    private bool _triggerWasDisabled;

    protected override void OnParametersSet()
    {
        if (Align != "start" && Align != "end")
            throw new ArgumentException($"FdyPopover: Align must be \"start\" or \"end\", got \"{Align}\".", nameof(Align));
    }

    protected override async ValueTask OnHydratedAsync()
    {
        // Bind explicitly: FreedayBlazor.initAll skips a root inside a [data-fdy-ignore] subtree.
        bool bound = await JS.InvokeAsync<bool>("FreedayPopover.init", Root);
        if (!bound)
            throw new InvalidOperationException("FdyPopover: the popover root has no trigger or panel, so FreedayPopover.init could not bind it.");
        if (_disposed) return;
        int token = await JS.InvokeAsync<int>("FreedayBlazor.popoverOn", Root, Self, nameof(HandleRequest));
        if (!_disposed) { _token = token; return; }
        try { await JS.InvokeVoidAsync("FreedayBlazor.popoverOff", token); }
        catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        bool turnedDisabled = TriggerDisabled && !_triggerWasDisabled;
        _triggerWasDisabled = TriggerDisabled;
        if (!Hydrated) return;
        // A disabled trigger cannot take focus back, so an open panel would be stranded behind it: close
        // it and report false. Only the turn counts. _applied stays as it was, so an unrelated render
        // does not reopen the panel while the app decides.
        if (turnedDisabled && _applied && Open)
        {
            await JS.InvokeVoidAsync("FreedayPopover.close", Root);
            await OpenChanged.InvokeAsync(false);
            return;
        }
        if (Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayPopover.open" : "FreedayPopover.close", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.popoverOff", _token);
    }

    /// <summary>Called from JS with the requested state; raises <see cref="OpenChanged"/>.</summary>
    [JSInvokable] public Task HandleRequest(bool open) => OpenChanged.InvokeAsync(open);
}
