using Bunit;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

/// <summary>
/// FdyAppShell is the first Blazor wrapper that reconciles a two-way binding against a JS enhancer
/// rather than driving a DOM element itself, and `dotnet build`, the stack's only gate until this
/// file existed, cannot see any of that. What is asserted here is the handshake: who wins on
/// hydrate, what the enhancer's event does to the binding, and that the two do not chase each other.
/// </summary>
public class FdyAppShellTests : BunitContext
{
    private const string IsVisible = "FreedayAppShell.isVisible";
    private const string SetVisible = "FreedayAppShell.setVisible";
    private const string Subscribe = "FreedayBlazor.on";

    public FdyAppShellTests()
    {
        // Loose mode covers the void calls (initAll, setVisible); the two that RETURN a value are
        // set up per-test, because their answers are what the component reasons about.
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>(Subscribe, _ => true).SetResult(1);
    }

    [Fact]
    public void Unbound_it_adopts_what_the_shell_decided_from_the_viewport()
    {
        // The reason NavOpen is nullable: a caller cannot express "a column on a wide screen, hidden
        // on a narrow one" as a single initial value, so the shell answers and the binding follows.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);
        bool? reported = null;

        Render<FdyAppShell>(p => p
            .Add(c => c.NavOpenChanged, EventCallback.Factory.Create<bool?>(this, v => reported = v)));

        Assert.True(reported);
        Assert.Empty(JSInterop.Invocations[SetVisible]);
    }

    [Fact]
    public void Unbound_and_hidden_reports_hidden_rather_than_assuming_visible()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(false);
        bool? reported = null;

        Render<FdyAppShell>(p => p
            .Add(c => c.NavOpenChanged, EventCallback.Factory.Create<bool?>(this, v => reported = v)));

        Assert.False(reported);
    }

    [Fact]
    public void Bound_the_caller_wins_and_is_pushed_down_on_hydrate()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        Render<FdyAppShell>(p => p.Add(c => c.NavOpen, false));

        var pushed = Assert.Single(JSInterop.Invocations[SetVisible]);
        Assert.Equal(false, pushed.Arguments[1]);
        // And the shell is never asked what it thinks; the caller already said.
        Assert.Empty(JSInterop.Invocations[IsVisible]);
    }

    [Fact]
    public async Task The_enhancers_event_reaches_the_binding()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(false);
        var reported = new List<bool?>();

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.NavOpenChanged, EventCallback.Factory.Create<bool?>(this, v => reported.Add(v))));
        reported.Clear();

        // What FreedayBlazor.on delivers when the toggle, Esc, the backdrop or a nav link fires.
        await cut.InvokeAsync(() => cut.Instance.OnNavChanged(new FdyAppShell.NavDetail(true)));

        Assert.Equal(new bool?[] { true }, reported);
    }

    [Fact]
    public async Task An_event_is_not_echoed_back_down_to_the_enhancer()
    {
        // The failure this guards: the enhancer announces a change, the binding updates, the new
        // parameter arrives, and the component pushes it straight back: two owners of one state
        // taking turns. `_lastNavOpen` is what stops it, and nothing else can see that it does.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(false);
        bool? bound = null;

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.NavOpen, bound)
            .Add(c => c.NavOpenChanged, EventCallback.Factory.Create<bool?>(this, v => bound = v)));

        await cut.InvokeAsync(() => cut.Instance.OnNavChanged(new FdyAppShell.NavDetail(true)));
        cut.Render(p => p.Add(c => c.NavOpen, bound));

        Assert.Empty(JSInterop.Invocations[SetVisible]);
    }

    [Fact]
    public void A_caller_changing_its_mind_still_reaches_the_enhancer()
    {
        // The other half of the same guard: suppressing the echo must not suppress a real command.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(false);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.NavOpen, false));
        var beforeSecondPush = JSInterop.Invocations[SetVisible].Count;

        cut.Render(p => p.Add(c => c.NavOpen, true));

        var pushes = JSInterop.Invocations[SetVisible];
        Assert.Equal(beforeSecondPush + 1, pushes.Count);
        Assert.Equal(true, pushes.Last().Arguments[1]);
    }

    [Fact]
    public void It_renders_the_shell_the_enhancer_expects_to_find()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.Title, "Invoices")
            .Add(c => c.NavContent, (RenderFragment)(b => b.AddMarkupContent(0, "<nav class=\"fdy-nav\"></nav>"))));

        // data-fdy-app is the opt-in the enhancer scans for; without it the wrapper renders a shell
        // that looks right and does nothing at all.
        var root = cut.Find(".fdy-app");
        Assert.True(root.HasAttribute("data-fdy-app"));
        cut.Find(".fdy-app__sidebar");
        cut.Find(".fdy-app__navtoggle");
        cut.Find(".fdy-app__backdrop");
        Assert.Contains("Invoices", cut.Find(".fdy-app__title").TextContent);
    }

    // The skip link is the one control whose failure is invisible: it renders, it takes focus, and
    // a missing target simply does nothing. COMPONENTS.md promises the raw markup IS what the
    // wrapper renders, and that markup carries id="main"; reference-screen.html adds tabindex="-1",
    // without which a fragment link scrolls without moving focus. Raised as #056.
    [Fact]
    public void Main_is_a_skip_link_target_as_the_raw_markup_promises()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Title, "Invoices"));

        var main = cut.Find(".fdy-app__main");
        Assert.Equal("main", main.GetAttribute("id"));
        Assert.Equal("-1", main.GetAttribute("tabindex"));
    }

    [Fact]
    public void Without_a_title_there_is_no_h1()
    {
        // #146: a topbar that carries a breadcrumb has no page title, and an empty <h1> is a heading
        // a screen reader announces as nothing.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>();

        Assert.Empty(cut.FindAll(".fdy-app__title"));
        cut.Find(".fdy-app__navtoggle");
    }

    [Fact]
    public void ShowTopbar_false_renders_no_header_and_marks_the_root()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.ShowTopbar, false));

        Assert.Empty(cut.FindAll(".fdy-app__topbar"));
        Assert.Contains("fdy-app--no-topbar", cut.Find(".fdy-app").ClassList);
        // The app's own [data-fdy-app-toggle] points its aria-controls here.
        Assert.StartsWith("fdy-app-sidebar-", cut.Find(".fdy-app__sidebar").Id);
    }

    [Fact]
    public void BannerContent_renders_between_the_topbar_and_main()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.Title, "Chat")
            .Add(c => c.BannerContent, (RenderFragment)(b => b.AddMarkupContent(0, "<div class=\"fdy-alert\" id=\"offline\">Offline</div>"))));

        var order = cut.Find(".fdy-app__content").Children.Select(c => c.ClassName).ToList();
        Assert.Equal(new[] { "fdy-app__topbar", "fdy-app__banner", "fdy-app__main" }, order);
        cut.Find(".fdy-app__banner > #offline");
    }

    [Fact]
    public void MainFlush_adds_the_flush_class_and_no_banner_renders_without_content()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.MainFlush, true));

        Assert.Contains("fdy-app__main--flush", cut.Find(".fdy-app__main").ClassList);
        Assert.Empty(cut.FindAll(".fdy-app__banner"));
    }

    private const string SetWidth = "FreedayAppShell.setWidth";

    [Fact]
    public void Resizable_renders_a_labelled_hidden_separator_after_the_sidebar()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true));

        var handle = cut.Find(".fdy-app > .fdy-app__resizer");
        Assert.Equal("separator", handle.GetAttribute("role"));
        Assert.Equal("vertical", handle.GetAttribute("aria-orientation"));
        Assert.Equal("0", handle.GetAttribute("tabindex"));
        Assert.Equal("Resize navigation", handle.GetAttribute("aria-label"));
        // Rendered hidden; the enhancer shows it once it knows the nav is a visible column.
        Assert.True(handle.HasAttribute("hidden"));
        Assert.Equal("ASIDE", handle.PreviousElementSibling!.TagName);
        var root = cut.Find(".fdy-app");
        Assert.Equal("192", root.GetAttribute("data-fdy-app-sidebar-min"));
        Assert.Equal("480", root.GetAttribute("data-fdy-app-sidebar-max"));
    }

    [Fact]
    public void Without_Resizable_there_is_no_handle_and_no_width_is_pushed()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.SidebarWidth, 300));

        Assert.Empty(cut.FindAll(".fdy-app__resizer"));
        Assert.Empty(JSInterop.Invocations[SetWidth]);
    }

    [Fact]
    public void A_stored_width_is_pushed_on_hydrate_and_turning_Resizable_off_drops_it()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 300));

        var pushed = Assert.Single(JSInterop.Invocations[SetWidth]);
        Assert.Equal(300, pushed.Arguments[1]);

        cut.Render(p => p.Add(c => c.Resizable, false).Add(c => c.SidebarWidth, 300));

        Assert.Equal(2, JSInterop.Invocations[SetWidth].Count);
        Assert.Null(JSInterop.Invocations[SetWidth].Last().Arguments[1]);
    }

    [Fact]
    public async Task A_reported_width_reaches_the_binding_and_is_not_echoed_back()
    {
        // The width twin of An_event_is_not_echoed_back_down_to_the_enhancer: the enhancer reports,
        // the binding updates, the new parameter arrives, and nothing goes back down.
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);
        int? bound = null;
        var reported = new List<int?>();

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.Resizable, true)
            .Add(c => c.SidebarWidth, bound)
            .Add(c => c.SidebarWidthChanged, EventCallback.Factory.Create<int?>(this, v => { reported.Add(v); bound = v; })));

        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyAppShell.ResizeDetail(348)));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, bound));

        Assert.Equal(new int?[] { 348 }, reported);
        Assert.Empty(JSInterop.Invocations[SetWidth]);
    }

    [Fact]
    public void A_caller_change_is_pushed_including_a_reset_to_null()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 300));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, 320));
        cut.Render(p => p.Add(c => c.Resizable, true).Add(c => c.SidebarWidth, (int?)null));

        var pushes = JSInterop.Invocations[SetWidth];
        Assert.Equal(3, pushes.Count);
        Assert.Equal(320, pushes[1].Arguments[1]);
        Assert.Null(pushes[2].Arguments[1]);
    }

    [Fact]
    public void The_lift_sentences_land_on_the_root_and_are_absent_when_unset()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var set = Render<FdyAppShell>(p => p
            .Add(c => c.Resizable, true)
            .Add(c => c.LiftedText, "Klik tempat tepinya, atau tekan Escape untuk batal.")
            .Add(c => c.PlacedText, "Ukuran {px} piksel.")
            .Add(c => c.CancelledText, "Ubah ukuran dibatalkan.")).Find(".fdy-app");
        Assert.Equal("Klik tempat tepinya, atau tekan Escape untuk batal.", set.GetAttribute("data-fdy-text-resize-lifted"));
        Assert.Equal("Ukuran {px} piksel.", set.GetAttribute("data-fdy-text-resize-placed"));
        Assert.Equal("Ubah ukuran dibatalkan.", set.GetAttribute("data-fdy-text-resize-cancelled"));

        var unset = Render<FdyAppShell>(p => p.Add(c => c.Resizable, true)).Find(".fdy-app");
        Assert.False(unset.HasAttribute("data-fdy-text-resize-lifted"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-placed"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-cancelled"));
    }

    [Fact]
    public void BottomNavContent_renders_last_and_marks_the_root()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>(p => p
            .Add(c => c.BottomNavContent, (RenderFragment)(b => b.AddMarkupContent(0, "<nav class=\"fdy-bottomnav\" id=\"bottom-nav\"></nav>"))));

        var root = cut.Find(".fdy-app");
        Assert.Contains("fdy-app--has-bottomnav", root.ClassList);
        Assert.Equal("bottom-nav", root.LastElementChild!.Id);
    }

    [Fact]
    public void Without_BottomNavContent_the_root_is_unchanged()
    {
        JSInterop.Setup<bool>(IsVisible, _ => true).SetResult(true);

        var cut = Render<FdyAppShell>();

        var root = cut.Find(".fdy-app");
        Assert.DoesNotContain("fdy-app--has-bottomnav", root.ClassList);
        Assert.Contains("fdy-app__backdrop", root.LastElementChild!.ClassList);
        Assert.Empty(cut.FindAll(".fdy-bottomnav"));
    }
}
