using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyMenuTests : BunitContext
{
    public FdyMenuTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("FreedayMenu.init", _ => true).SetResult(true);
        JSInterop.Setup<int>("FreedayBlazor.menuOn", _ => true).SetResult(7);
    }

    private static readonly IReadOnlyList<FdyMenuItem> SortItems = new[]
    {
        new FdyMenuItem("new", "Newest") { Kind = FdyMenuItemKind.Radio, Checked = true },
        new FdyMenuItem("old", "Oldest") { Kind = FdyMenuItemKind.Radio },
        FdyMenuItem.Separator(),
        new FdyMenuItem("wh", "Show warehouse") { Kind = FdyMenuItemKind.Checkbox },
        new FdyMenuItem("export", "Export"),
        new FdyMenuItem("purge", "Purge") { Danger = true, Disabled = true },
    };

    private IRenderedComponent<FdyMenu> RenderMenu(bool open, string align, Action<bool> onOpen, Action<string> onSelect) => Render<FdyMenu>(p => p
        .Add(x => x.Items, SortItems)
        .Add(x => x.Open, open)
        .Add(x => x.Align, align)
        .Add(x => x.TriggerContent, (RenderFragment)(b => b.AddContent(0, "Sort")))
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen))
        .Add(x => x.OnSelect, EventCallback.Factory.Create<string>(this, onSelect)));

    [Fact]
    public void TriggerLabel_is_the_triggers_accessible_name()
    {
        var cut = Render<FdyMenu>(ps => ps
            .Add(x => x.Items, new[] { new FdyMenuItem("a", "Alpha") })
            .Add(x => x.TriggerLabel, "Sort order"));
        Assert.Equal("Sort order", cut.Find("[data-fdy-menu] > button").GetAttribute("aria-label"));
    }

    [Fact]
    public void Renders_the_menu_button_contract()
    {
        var cut = RenderMenu(false, "end", _ => { }, _ => { });
        var trigger = cut.Find("[data-fdy-menu] > button");
        var menu = cut.Find("ul.fdy-menu");
        Assert.Equal("menu", trigger.GetAttribute("aria-haspopup"));
        Assert.Equal("false", trigger.GetAttribute("aria-expanded"));
        Assert.Equal(menu.Id, trigger.GetAttribute("aria-controls"));
        Assert.Equal(trigger.Id, menu.GetAttribute("aria-labelledby"));
        Assert.Equal("menu", menu.GetAttribute("role"));
        Assert.Contains("fdy-menu--end", menu.ClassList);
        Assert.Equal("fdy-btn fdy-btn--ghost", trigger.GetAttribute("class"));
        Assert.Equal("Sort", trigger.TextContent);
    }

    [Fact]
    public void Items_carry_their_role_checked_state_and_key()
    {
        var cut = RenderMenu(false, "start", _ => { }, _ => { });
        var items = cut.FindAll("ul.fdy-menu button");
        Assert.Equal(new[] { "menuitemradio", "menuitemradio", "menuitemcheckbox", "menuitem", "menuitem" }, items.Select(i => i.GetAttribute("role")));
        Assert.Equal(new string?[] { "true", "false", "false", null, null }, items.Select(i => i.GetAttribute("aria-checked")));
        Assert.Equal(new[] { "new", "old", "wh", "export", "purge" }, items.Select(i => i.GetAttribute("data-key")));
        Assert.All(items, i => Assert.Equal("-1", i.GetAttribute("tabindex")));
        Assert.Single(cut.FindAll("hr.fdy-menu__sep"));
        var purge = cut.Find("[data-key=\"purge\"]");
        Assert.True(purge.HasAttribute("disabled"));
        Assert.Contains("fdy-menu__item--danger", purge.ClassList);
    }

    [Fact]
    public void ItemTemplate_replaces_only_what_sits_inside_the_item()
    {
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, SortItems)
            .Add(x => x.ItemTemplate, (RenderFragment<FdyMenuItem>)(item => b => b.AddMarkupContent(0, $"<span class=\"custom\">{item.Label}!</span>"))));
        var first = cut.Find("[data-key=\"new\"]");
        Assert.Equal("menuitemradio", first.GetAttribute("role"));
        Assert.Equal("true", first.GetAttribute("aria-checked"));
        Assert.Equal("Newest!", first.QuerySelector(".custom")!.TextContent);
    }

    [Fact]
    public void Hidden_stays_static_when_Open_is_true_and_JS_is_asked_to_open()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        Assert.True(cut.Find("ul.fdy-menu").HasAttribute("hidden"), "visibility belongs to the enhancer");
        Assert.Contains(JSInterop.Invocations, i => i.Identifier == "FreedayMenu.open");
    }

    [Fact]
    public void Binds_the_markup_explicitly_before_subscribing_both_handlers()
    {
        RenderMenu(false, "start", _ => { }, _ => { });
        var ids = JSInterop.Invocations.Select(i => i.Identifier).ToList();
        Assert.True(ids.IndexOf("FreedayMenu.init") < ids.IndexOf("FreedayBlazor.menuOn"));
        var on = Assert.Single(JSInterop.Invocations["FreedayBlazor.menuOn"]);
        Assert.Equal("HandleRequest", on.Arguments[2]);
        Assert.Equal("HandleSelect", on.Arguments[3]);
    }

    [Fact]
    public void Throws_when_the_enhancer_did_not_bind_the_markup()
    {
        JSInterop.Setup<bool>("FreedayMenu.init", _ => true).SetResult(false);
        var ex = Record.Exception(() => RenderMenu(false, "start", _ => { }, _ => { }));
        Assert.NotNull(ex);
        Assert.Contains("has no trigger or list", ex!.ToString());
    }

    [Fact]
    public void Rejects_an_invalid_Align()
    {
        var ex = Record.Exception(() => RenderMenu(false, "middle", _ => { }, _ => { }));
        Assert.NotNull(ex);
        Assert.Contains("Align must be", ex!.ToString());
    }

    [Fact]
    public async Task A_radio_reports_its_key_then_asks_to_close()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = RenderMenu(true, "start", opened.Add, chosen.Add);
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("old"));
        Assert.Equal(new[] { "old" }, chosen);
        Assert.Equal(new[] { false }, opened);
    }

    [Fact]
    public async Task A_checkbox_reports_its_key_and_keeps_the_menu_open()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = RenderMenu(true, "start", opened.Add, chosen.Add);
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("wh"));
        Assert.Equal(new[] { "wh" }, chosen);
        Assert.Empty(opened);
    }

    [Fact]
    public async Task An_unknown_key_throws()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        var ex = await Record.ExceptionAsync(() => cut.InvokeAsync(() => cut.Instance.HandleSelect("nope")));
        Assert.IsType<InvalidOperationException>(ex);
        Assert.Contains("\"nope\"", ex!.Message);
    }

    [Fact]
    public async Task Dispose_closes_through_menuOff_and_never_by_the_removed_Root()
    {
        var cut = RenderMenu(true, "start", _ => { }, _ => { });
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.menuOff"], i => Equals(i.Arguments[0], 7));
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayMenu.close");
    }

    private static readonly IReadOnlyList<FdyMenuItem> ScopeItems = new[]
    {
        FdyMenuItem.Separator(),
        FdyMenuItem.Group("Customer scope",
            new FdyMenuItem("all", "All customers") { Kind = FdyMenuItemKind.Radio, Checked = true },
            new FdyMenuItem("mine", "My customers") { Kind = FdyMenuItemKind.Radio }),
        new FdyMenuItem("out", "Sign out"),
    };

    private IRenderedComponent<FdyMenu> RenderItems(IReadOnlyList<FdyMenuItem> items) => Render<FdyMenu>(p => p.Add(x => x.Items, items));

    [Fact]
    public void HeaderContent_renders_first_and_describes_the_menu()
    {
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, ScopeItems)
            .Add(x => x.HeaderContent, (RenderFragment)(b => b.AddMarkupContent(0, "<strong>Ani Wijaya</strong>"))));
        var menu = cut.Find("ul.fdy-menu");
        var header = menu.Children[0];
        Assert.Equal("li", header.LocalName);
        Assert.Contains("fdy-menu__header", header.ClassList);
        Assert.Equal("none", header.GetAttribute("role"));
        Assert.False(string.IsNullOrEmpty(header.Id));
        Assert.Equal(header.Id, menu.GetAttribute("aria-describedby"));
        Assert.Equal("Ani Wijaya", header.TextContent);
    }

    [Fact]
    public void No_HeaderContent_renders_no_header_and_no_description()
    {
        var cut = RenderItems(ScopeItems);
        Assert.Empty(cut.FindAll(".fdy-menu__header"));
        Assert.False(cut.Find("ul.fdy-menu").HasAttribute("aria-describedby"));
    }

    [Fact]
    public void A_group_renders_its_label_and_a_group_named_by_it()
    {
        var cut = RenderItems(ScopeItems);
        var label = cut.Find(".fdy-menu__label");
        var group = cut.Find("ul[role=\"group\"]");
        Assert.Equal("Customer scope", label.TextContent);
        Assert.Equal(label.Id, group.GetAttribute("aria-labelledby"));
        Assert.Equal(new[] { "span", "ul" }, group.ParentElement!.Children.Select(c => c.LocalName));
        Assert.Equal("none", group.ParentElement!.GetAttribute("role"));
        var items = group.QuerySelectorAll("button");
        Assert.Equal(new[] { "all", "mine" }, items.Select(i => i.GetAttribute("data-key")));
        Assert.All(items, i => Assert.Equal("menuitemradio", i.GetAttribute("role")));
        Assert.Equal(new string?[] { "true", "false" }, items.Select(i => i.GetAttribute("aria-checked")));
        Assert.Equal("out", Assert.Single(cut.FindAll("ul.fdy-menu > li > button")).GetAttribute("data-key"));
    }

    [Fact]
    public void A_separator_or_a_nested_group_inside_a_group_throws_naming_it()
    {
        var withSeparator = new[] { FdyMenuItem.Group("Scope", new FdyMenuItem("a", "A"), FdyMenuItem.Separator()) };
        var nested = new[] { FdyMenuItem.Group("Scope", FdyMenuItem.Group("Inner", new FdyMenuItem("a", "A"))) };
        foreach (var items in new[] { withSeparator, nested })
        {
            var ex = Record.Exception(() => RenderItems(items));
            Assert.NotNull(ex);
            Assert.Contains("System.ArgumentException", ex!.ToString());
            Assert.Contains("group \"Scope\" may hold only items", ex.ToString());
        }
    }

    [Fact]
    public void A_group_without_a_label_throws()
    {
        var ex = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("x", "One"), FdyMenuItem.Group("  ", new FdyMenuItem("a", "A")) }));
        Assert.NotNull(ex);
        Assert.Contains("System.ArgumentException", ex!.ToString());
        Assert.Contains("the group at row 1 has an empty label", ex.ToString());
    }

    [Fact]
    public void A_key_repeated_anywhere_in_the_menu_throws_naming_it()
    {
        var inGroup = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("a", "Top"), FdyMenuItem.Group("Scope", new FdyMenuItem("a", "Inner")) }));
        Assert.NotNull(inGroup);
        Assert.Contains("System.ArgumentException", inGroup!.ToString());
        Assert.Contains("duplicate item key \"a\" in group \"Scope\"", inGroup.ToString());
        var topLevel = Record.Exception(() => RenderItems(new[] { new FdyMenuItem("x", "One"), new FdyMenuItem("x", "Two") }));
        Assert.NotNull(topLevel);
        Assert.Contains("System.ArgumentException", topLevel!.ToString());
        Assert.Contains("duplicate item key \"x\"", topLevel.ToString());
    }

    [Fact]
    public async Task A_radio_inside_a_group_reports_its_key_then_asks_to_close()
    {
        var opened = new List<bool>();
        var chosen = new List<string>();
        var cut = Render<FdyMenu>(p => p
            .Add(x => x.Items, ScopeItems)
            .Add(x => x.Open, true)
            .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, opened.Add))
            .Add(x => x.OnSelect, EventCallback.Factory.Create<string>(this, chosen.Add)));
        await cut.InvokeAsync(() => cut.Instance.HandleSelect("mine"));
        Assert.Equal(new[] { "mine" }, chosen);
        Assert.Equal(new[] { false }, opened);
    }

    private IRenderedComponent<FdyMenu> RenderLockable(bool open, bool disabled, Action<bool> onOpen) => Render<FdyMenu>(p => p
        .Add(x => x.Items, SortItems)
        .Add(x => x.Open, open)
        .Add(x => x.TriggerDisabled, disabled)
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen)));

    [Fact]
    public void TriggerDisabled_renders_a_natively_disabled_trigger()
    {
        var cut = RenderLockable(false, false, _ => { });
        Assert.False(cut.Find("[data-fdy-menu] > button").HasAttribute("disabled"));
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.True(cut.Find("[data-fdy-menu] > button").HasAttribute("disabled"));
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_open_closes_and_reports_false()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(true, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Single(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Equal(new[] { false }, opened);
        cut.Render(p => p.Add(x => x.TriggerLabel, "Sort order"));
        Assert.Single(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Single(JSInterop.Invocations["FreedayMenu.open"]);
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_closed_reports_nothing()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Empty(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Empty(opened);
    }

    [Fact]
    public void TriggerDisabled_already_true_leaves_opening_to_the_app()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, true, opened.Add);
        cut.Render(p => p.Add(x => x.Open, true));
        Assert.Single(JSInterop.Invocations["FreedayMenu.open"]);
        cut.Render(p => p.Add(x => x.TriggerLabel, "Sort order"));
        Assert.Empty(JSInterop.Invocations["FreedayMenu.close"]);
        Assert.Empty(opened);
    }
}
