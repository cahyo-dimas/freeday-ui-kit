using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

/// <summary>A menu button whose items are actions, radios or checkboxes (#148). Bind
/// <see cref="Open"/>; the kit asks through <see cref="OpenChanged"/>, reports a chosen item's key
/// through <see cref="OnSelect"/>, and the menu follows your answer.</summary>
public partial class FdyMenu
{
    /// <summary>Whether the menu is open. Bind it with <c>@bind-Open</c>.</summary>
    [Parameter] public bool Open { get; set; }
    /// <summary>The kit asks to open (<c>true</c>) or close (<c>false</c>). Leave <see cref="Open"/> as it is to refuse.</summary>
    [Parameter] public EventCallback<bool> OpenChanged { get; set; }
    /// <summary>The rows, in order. A radio's or checkbox's <c>Checked</c> is the app's.</summary>
    [Parameter, EditorRequired] public IReadOnlyList<FdyMenuItem> Items { get; set; } = Array.Empty<FdyMenuItem>();
    /// <summary>An item was chosen, by its key. A radio or an action then asks to close through
    /// <see cref="OpenChanged"/>; a checkbox keeps the menu open.</summary>
    [Parameter] public EventCallback<string> OnSelect { get; set; }
    /// <summary>The trigger's content (text, an icon).</summary>
    [Parameter] public RenderFragment? TriggerContent { get; set; }
    /// <summary>The trigger's accessible name; needed when <see cref="TriggerContent"/> is only an icon.</summary>
    [Parameter] public string? TriggerLabel { get; set; }
    /// <summary>The trigger's class. Default <c>fdy-btn fdy-btn--ghost</c>.</summary>
    [Parameter] public string TriggerClass { get; set; } = "fdy-btn fdy-btn--ghost";
    /// <summary><c>"start"</c> (default) or <c>"end"</c>: which trigger edge the menu lines up with.</summary>
    [Parameter] public string Align { get; set; } = "start";
    /// <summary>What sits inside an item button. Role, <c>aria-checked</c>, <c>tabindex</c> and the
    /// check column stay the component's.</summary>
    [Parameter] public RenderFragment<FdyMenuItem>? ItemTemplate { get; set; }

    private readonly string _menuId = "fdy-menu-" + Guid.NewGuid().ToString("N");
    private string _triggerId => _menuId + "-trigger";
    private string MenuClass => Align == "end" ? "fdy-menu fdy-menu--end" : "fdy-menu";
    private int _token;
    private bool _applied;
    private bool _disposed;

    private static string ItemClass(FdyMenuItem item) => item.Danger ? "fdy-menu__item fdy-menu__item--danger" : "fdy-menu__item";

    private static string RoleOf(FdyMenuItem item) => item.Kind switch
    {
        FdyMenuItemKind.Radio => "menuitemradio",
        FdyMenuItemKind.Checkbox => "menuitemcheckbox",
        _ => "menuitem",
    };

    private static string? CheckedOf(FdyMenuItem item) =>
        item.Kind is FdyMenuItemKind.Radio or FdyMenuItemKind.Checkbox ? (item.Checked ? "true" : "false") : null;

    protected override void OnParametersSet()
    {
        if (Align != "start" && Align != "end")
            throw new ArgumentException($"FdyMenu: Align must be \"start\" or \"end\", got \"{Align}\".", nameof(Align));
    }

    protected override async ValueTask OnHydratedAsync()
    {
        // Bind explicitly: FreedayBlazor.initAll skips a root inside a [data-fdy-ignore] subtree.
        bool bound = await JS.InvokeAsync<bool>("FreedayMenu.init", Root);
        if (!bound)
            throw new InvalidOperationException("FdyMenu: the menu root has no trigger or list, so FreedayMenu.init could not bind it.");
        if (_disposed) return;
        int token = await JS.InvokeAsync<int>("FreedayBlazor.menuOn", Root, Self, nameof(HandleRequest), nameof(HandleSelect));
        if (!_disposed) { _token = token; return; }
        try { await JS.InvokeVoidAsync("FreedayBlazor.menuOff", token); }
        catch (JSDisconnectedException) { /* circuit/runtime already gone */ }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (!Hydrated || Open == _applied) return;
        _applied = Open;
        await JS.InvokeVoidAsync(Open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
    }

    protected override async ValueTask CleanupAsync()
    {
        _disposed = true;
        if (_token != 0) await JS.InvokeVoidAsync("FreedayBlazor.menuOff", _token);
    }

    /// <summary>Called from JS with the requested state; raises <see cref="OpenChanged"/>, and applies
    /// the request itself when the app already holds that value.</summary>
    [JSInvokable]
    public async Task HandleRequest(bool open)
    {
        bool held = open == Open;
        await OpenChanged.InvokeAsync(open);
        // A request for the value the app already holds changes no parameter, so nothing would
        // re-apply it (a menu hidden behind the app's back): apply it directly.
        if (held) await JS.InvokeVoidAsync(open ? "FreedayMenu.open" : "FreedayMenu.close", Root);
    }

    /// <summary>Called from JS with the chosen item's key; raises <see cref="OnSelect"/>, then asks to
    /// close unless the item is a checkbox (the bridge has already given it focus).</summary>
    [JSInvokable]
    public async Task HandleSelect(string key)
    {
        FdyMenuItem? item = Items.FirstOrDefault(i => i.Kind != FdyMenuItemKind.Separator && i.Key == key);
        if (item is null)
            throw new InvalidOperationException($"FdyMenu: no item has the key \"{key}\".");
        await OnSelect.InvokeAsync(key);
        if (item.Kind != FdyMenuItemKind.Checkbox) await OpenChanged.InvokeAsync(false);
    }
}
