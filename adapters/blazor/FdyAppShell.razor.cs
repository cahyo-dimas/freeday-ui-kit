using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace Freeday.Blazor;

public partial class FdyAppShell
{
    /// <summary>
    /// Whether the nav is visible to the reader, one idea, in both modes: above the nav breakpoint
    /// a hidden nav is a collapsed column, below it a visible nav is an overlay. The kit owns that
    /// mapping so an app never reasons about the viewport to answer a question about its own UI.
    /// <para>
    /// Leave it <c>null</c> (the default) and the shell keeps its own, starting from the viewport:
    /// a column on a wide screen, hidden on a narrow one. That default is why this is nullable,
    /// a caller cannot express it as a single initial value before it knows the viewport. Bind it
    /// (<c>@bind-NavOpen</c>) when the app wants to drive it from a menu or a saved preference.
    /// </para>
    /// </summary>
    [Parameter] public bool? NavOpen { get; set; }
    [Parameter] public EventCallback<bool?> NavOpenChanged { get; set; }

    /// <summary>Plain-text page title; ignored when <see cref="TitleContent"/> is supplied. Empty
    /// (the default) with no <see cref="TitleContent"/> renders no <c>&lt;h1&gt;</c>, for a topbar
    /// that carries a breadcrumb (#146).</summary>
    [Parameter] public string Title { get; set; } = string.Empty;
    [Parameter] public RenderFragment? TitleContent { get; set; }

    /// <summary>Render the topbar (the default). <c>false</c> drops it and marks the root
    /// <c>fdy-app--no-topbar</c>; put a button with <c>data-fdy-app-toggle</c> in the page
    /// instead, which the enhancer handles like the built-in toggle (#146).</summary>
    [Parameter] public bool ShowTopbar { get; set; } = true;

    /// <summary>A notice between the topbar and <c>&lt;main&gt;</c>, sticky under the topbar (#146).</summary>
    [Parameter] public RenderFragment? BannerContent { get; set; }

    /// <summary>An optional phone navigation (<c>&lt;nav class="fdy-bottomnav"&gt;</c>), rendered as the
    /// root's last child; the root then gains <c>fdy-app--has-bottomnav</c>, which reserves room under the
    /// content. Leave it null for another phone navigation.</summary>
    [Parameter] public RenderFragment? BottomNavContent { get; set; }

    /// <summary><c>&lt;main&gt;</c> without padding and without a share of the page scroll, for a
    /// screen that scrolls inside itself (#146).</summary>
    [Parameter] public bool MainFlush { get; set; }

    /// <summary>A drag handle on the sidebar's edge (#146): pointer, arrow keys (16px), Home and End
    /// (the bounds) and a double-click (the stylesheet's default) resize the sidebar.</summary>
    [Parameter] public bool Resizable { get; set; }

    /// <summary>The narrowest the handle makes the sidebar, in px. The default matches
    /// freeday-app-shell.js.</summary>
    [Parameter] public int SidebarMin { get; set; } = 192;

    /// <summary>The widest the handle makes the sidebar, in px.</summary>
    [Parameter] public int SidebarMax { get; set; } = 480;

    /// <summary>The sidebar width in px; <c>null</c> is the stylesheet's default. Bind it with
    /// <c>@bind-SidebarWidth</c> to store it: the kit reports a width when it settles (a key, the
    /// end of a drag, <c>null</c> after a double-click) and stores none itself.</summary>
    [Parameter] public int? SidebarWidth { get; set; }
    [Parameter] public EventCallback<int?> SidebarWidthChanged { get; set; }

    /// <summary>The handle's accessible name.</summary>
    [Parameter] public string ResizeLabel { get; set; } = "Resize navigation";

    /// <summary>The sentence a lift of the sidebar handle says, for <c>data-fdy-text-resize-lifted</c> on the
    /// root. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? LiftedText { get; set; }
    /// <summary>The sentence a placed edge says, for <c>data-fdy-text-resize-placed</c> on the root; <c>{px}</c>
    /// is the new width. <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? PlacedText { get; set; }
    /// <summary>The sentence a cancelled lift says, for <c>data-fdy-text-resize-cancelled</c> on the root.
    /// <c>null</c> keeps the kit's English default.</summary>
    [Parameter] public string? CancelledText { get; set; }

    /// <summary>The brand block at the top of the sidebar.</summary>
    [Parameter] public RenderFragment? BrandContent { get; set; }

    /// <summary>The navigation itself, normally a <c>.fdy-nav</c> list.</summary>
    [Parameter] public RenderFragment? NavContent { get; set; }

    /// <summary>Topbar actions, rendered after the title.</summary>
    [Parameter] public RenderFragment? TopbarContent { get; set; }

    /// <summary>The skip link, if the app ships one. Rendered as the shell's first child.</summary>
    [Parameter] public RenderFragment? SkipContent { get; set; }

    /// <summary>The page itself.</summary>
    [Parameter] public RenderFragment? ChildContent { get; set; }

    /// <summary>Custom glyph for the nav toggle; a hamburger is used when null.</summary>
    [Parameter] public RenderFragment? ToggleIcon { get; set; }

    [Parameter] public string ToggleLabel { get; set; } = "Toggle navigation";

    /// <summary>
    /// How a VISIBLE nav sits on a wide viewport: <see cref="FdyNavMode.Push"/> (default) makes it
    /// a column that displaces the content, <see cref="FdyNavMode.Overlay"/> floats it over the page
    /// with a backdrop. Below the nav breakpoint it is ignored — the nav is off-canvas there by
    /// definition, so there is nothing to choose.
    /// </summary>
    [Parameter] public FdyNavMode NavMode { get; set; } = FdyNavMode.Push;

    private string ShellClass =>
        "fdy-app"
        + (NavMode == FdyNavMode.Overlay ? " fdy-app--nav-overlay" : "")
        + (ShowTopbar ? "" : " fdy-app--no-topbar")
        + (BottomNavContent is null ? "" : " fdy-app--has-bottomnav");

    private string MainClass => MainFlush ? "fdy-app__main fdy-app__main--flush" : "fdy-app__main";

    /// <summary>The target of every toggle's <c>aria-controls</c>.</summary>
    private readonly string _sidebarId = "fdy-app-sidebar-" + Guid.NewGuid().ToString("N");

    private int _navToken;
    private bool? _lastNavOpen;
    private FdyNavMode _lastNavMode = FdyNavMode.Push;
    private string _lastShellClass = string.Empty;
    private bool _classRewritePending;
    private int _lastSidebarMin = 192;
    private int _lastSidebarMax = 480;

    private int _resizeToken;
    private bool _lastResizable;
    /// <summary>The width the enhancer holds: the last one pushed down or reported up.</summary>
    private int? _lastWidth;
    /// <summary>The SidebarWidth parameter as it last arrived, to tell a caller's change from a re-render.</summary>
    private int? _paramWidth;

    protected override async ValueTask HydrateAsync()
    {
        await JS.InvokeVoidAsync("FreedayBlazor.initAll", Root);
        _lastShellClass = ShellClass;
        _lastNavMode = NavMode;
        _lastSidebarMin = SidebarMin;
        _lastSidebarMax = SidebarMax;
        _navToken = await JS.InvokeAsync<int>(
            "FreedayBlazor.on", Root, "fdy-app-nav", Self, nameof(OnNavChanged));

        if (NavOpen is bool wanted)
        {
            // A caller that bound a value is authoritative, push it down.
            await JS.InvokeVoidAsync("FreedayAppShell.setVisible", Root, wanted);
            _lastNavOpen = wanted;
        }
        else
        {
            // Nobody bound one, so adopt what the shell decided from the viewport. Without this the
            // bound value would claim `false` next to a nav that is plainly a visible column.
            bool visible = await JS.InvokeAsync<bool>("FreedayAppShell.isVisible", Root);
            _lastNavOpen = visible;
            await SetNavOpenAsync(visible);
        }

        _resizeToken = await JS.InvokeAsync<int>(
            "FreedayBlazor.on", Root, "fdy-app-resize", Self, nameof(OnResized));
        _lastResizable = Resizable;
        if (Resizable && SidebarWidth is int width)
        {
            // A stored width is the caller's: push it down, as a bound NavOpen is.
            _lastWidth = width;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, width);
        }
    }

    protected override async Task OnParametersSetAsync()
    {
        bool widthChanged = SidebarWidth != _paramWidth;
        _paramWidth = SidebarWidth;

        // The handle switched on or off: on applies the stored width, off drops the kit's.
        if (_resizeToken != 0 && Resizable != _lastResizable)
        {
            _lastResizable = Resizable;
            _lastWidth = Resizable ? SidebarWidth : null;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, _lastWidth);
        }
        // The caller changed the width. A value the enhancer just reported is already on screen,
        // and pushing it back would make two owners take turns, so only a different one goes down.
        else if (_resizeToken != 0 && Resizable && widthChanged && SidebarWidth != _lastWidth)
        {
            _lastWidth = SidebarWidth;
            await JS.InvokeVoidAsync("FreedayAppShell.setWidth", Root, SidebarWidth);
        }

        // Only reconcile once the shell is wired, and only when the caller actually changed it,
        // echoing our own event back down would fight the enhancer for the same state.
        if (_navToken != 0 && NavOpen is bool wanted && wanted != _lastNavOpen)
        {
            _lastNavOpen = wanted;
            await JS.InvokeVoidAsync("FreedayAppShell.setVisible", Root, wanted);
        }

        // Blazor rewrites the whole `class` attribute when ShellClass changes (NavMode, ShowTopbar),
        // which drops the state classes the enhancer added (`--nav-collapsed`, `--nav-open`). Note
        // the change here, before the render, and put the state back in OnAfterRenderAsync.
        if (_navToken != 0 && ShellClass != _lastShellClass)
        {
            _classRewritePending = true;
        }
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        await base.OnAfterRenderAsync(firstRender);
        if (_navToken == 0)
        {
            return;
        }

        bool classRewritten = _classRewritePending;
        bool modeChanged = NavMode != _lastNavMode;
        bool boundsChanged = SidebarMin != _lastSidebarMin || SidebarMax != _lastSidebarMax;
        if (modeChanged)
        {
            // A new arrangement: what the shell announces after the refresh below is its answer.
            _classRewritePending = false;
        }
        _lastShellClass = ShellClass;
        _lastNavMode = NavMode;
        _lastSidebarMin = SidebarMin;
        _lastSidebarMax = SidebarMax;

        try
        {
            await RestoreShellStateAsync(classRewritten, modeChanged, boundsChanged);
        }
        finally
        {
            // Cleared only now: the enhancer's announcements of the wipe and of the restore both
            // reach OnNavChanged before these calls return, and neither is the reader's doing.
            _classRewritePending = false;
        }
    }

    private async Task RestoreShellStateAsync(bool classRewritten, bool modeChanged, bool boundsChanged)
    {
        if (classRewritten && !modeChanged && _lastNavOpen is bool known)
        {
            // Same arrangement, wiped classes: setVisible rebuilds the class that encodes `known`
            // for the current mode (collapsed in a push shell, open in an overlay one) and syncs.
            // The enhancer re-synced once already against the wiped class and may have announced a
            // transient value; OnNavChanged drops that, and this call puts `known` back.
            await JS.InvokeVoidAsync("FreedayAppShell.setVisible", Root, known);
        }

        // Switching the mode moves the answer to "is the nav visible?" from one state class to the
        // other, and new bounds change the handle's aria range; either leaves `inert`,
        // `aria-expanded` and `aria-valuemin/max` describing the old arrangement until the shell
        // re-reads the DOM. A mode switch is a new arrangement, so its state is not restored.
        if (classRewritten || modeChanged || boundsChanged)
        {
            await JS.InvokeVoidAsync("FreedayAppShell.refresh", Root);
        }
    }

    /// <summary>Invoked by the bridge when the shell's nav visibility changes for any reason,
    /// the toggle, Esc, the backdrop, following a nav link, or the viewport crossing the
    /// breakpoint.</summary>
    [JSInvokable]
    public async Task OnNavChanged(NavDetail detail)
    {
        if (_classRewritePending)
        {
            // The enhancer re-synced against a class attribute Blazor just rewrote, so this is the
            // wipe talking, not the reader. OnAfterRenderAsync restores the real state.
            return;
        }

        _lastNavOpen = detail.Visible;
        await SetNavOpenAsync(detail.Visible);
    }

    /// <summary>Invoked by the bridge when the width settles: a key, the end of a drag, a reset
    /// (<c>null</c>), or a stored width the enhancer clamped.</summary>
    [JSInvokable]
    public async Task OnResized(ResizeDetail detail)
    {
        _lastWidth = detail.Width;
        await SidebarWidthChanged.InvokeAsync(detail.Width);
    }

    private async Task SetNavOpenAsync(bool visible)
    {
        if (NavOpenChanged.HasDelegate)
        {
            await NavOpenChanged.InvokeAsync(visible);
        }
        else
        {
            NavOpen = visible;
            StateHasChanged();
        }
    }

    protected override async ValueTask CleanupAsync()
    {
        if (_navToken != 0)
        {
            await JS.InvokeVoidAsync("FreedayBlazor.off", _navToken);
        }
        if (_resizeToken != 0)
        {
            await JS.InvokeVoidAsync("FreedayBlazor.off", _resizeToken);
        }
    }

    public sealed record NavDetail(bool Visible);

    public sealed record ResizeDetail(int? Width);
}

/// <summary>
/// How a visible nav sits on a wide viewport. The JS adapters take the same idea as the string
/// union <c>'push' | 'overlay'</c>; C# gets an enum, for the same reason the column filter type is
/// one — a typo in a string reaches the renderer, a typo in an enum member does not compile.
/// </summary>
public enum FdyNavMode
{
    /// <summary>A column that displaces the content (the default, and what every 2.x shell did).</summary>
    Push,

    /// <summary>Floats over the page with a backdrop, the way it already behaves on a narrow one.</summary>
    Overlay,
}
