using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyPopoverTests : BunitContext
{
    public FdyPopoverTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<bool>("FreedayPopover.init", _ => true).SetResult(true);
        JSInterop.Setup<int>("FreedayBlazor.popoverOn", _ => true).SetResult(5);
    }

    private IRenderedComponent<FdyPopover> RenderPopover(bool open, string align = "end") => Render<FdyPopover>(p => p
        .Add(x => x.Title, "Preferences")
        .Add(x => x.TriggerLabel, "Preferences")
        .Add(x => x.Align, align)
        .Add(x => x.Open, open)
        .Add(x => x.TriggerContent, (RenderFragment)(b => b.AddMarkupContent(0, "<span class=\"fdy-avatar\">CD</span>")))
        .Add(x => x.ChildContent, (RenderFragment)(b => b.AddMarkupContent(0, "<div class=\"fdy-popover__section\"><button id=\"en\">English</button></div>"))));

    [Fact]
    public void Renders_the_dialog_contract_with_a_static_hidden()
    {
        var cut = RenderPopover(false);
        var trigger = cut.Find("[data-fdy-popover] > button");
        var panel = cut.Find(".fdy-popover");
        Assert.Equal("dialog", trigger.GetAttribute("aria-haspopup"));
        Assert.Equal("false", trigger.GetAttribute("aria-expanded"));
        Assert.Equal("Preferences", trigger.GetAttribute("aria-label"));
        Assert.Equal(panel.Id, trigger.GetAttribute("aria-controls"));
        Assert.Equal("dialog", panel.GetAttribute("role"));
        Assert.True(panel.HasAttribute("hidden"));
        Assert.Contains("fdy-popover--end", panel.ClassList);
        Assert.Equal("Preferences", cut.Find("#" + panel.GetAttribute("aria-labelledby")).TextContent);
        Assert.Equal("fdy-btn fdy-btn--ghost", trigger.GetAttribute("class"));
    }

    [Fact]
    public void Hidden_stays_static_when_Open_is_true_and_JS_is_asked_to_open()
    {
        var cut = RenderPopover(true);
        Assert.True(cut.Find(".fdy-popover").HasAttribute("hidden"), "visibility belongs to the enhancer");
        Assert.Contains(JSInterop.Invocations, i => i.Identifier == "FreedayPopover.open");
    }

    [Fact]
    public void Binds_the_markup_explicitly_before_subscribing()
    {
        RenderPopover(false);
        var ids = JSInterop.Invocations.Select(i => i.Identifier).ToList();
        Assert.Contains("FreedayPopover.init", ids);
        Assert.True(ids.IndexOf("FreedayPopover.init") < ids.IndexOf("FreedayBlazor.popoverOn"));
    }

    [Fact]
    public void Throws_when_the_enhancer_did_not_bind_the_markup()
    {
        JSInterop.Setup<bool>("FreedayPopover.init", _ => true).SetResult(false);
        var ex = Record.Exception(() => RenderPopover(false));
        Assert.NotNull(ex);
        Assert.Contains("has no trigger or panel", ex!.ToString());
    }

    [Fact]
    public void Rejects_an_invalid_Align()
    {
        var ex = Record.Exception(() => RenderPopover(false, "middle"));
        Assert.NotNull(ex);
        Assert.Contains("Align must be", ex!.ToString());
    }

    [Fact]
    public void Two_instances_get_distinct_ids()
    {
        var a = RenderPopover(false).Find(".fdy-popover").Id;
        var b = RenderPopover(false).Find(".fdy-popover").Id;
        Assert.NotEqual(a, b);
    }

    private IRenderedComponent<FdyPopover> RenderWith(bool open, Action<bool> record, string title)
        => Render<FdyPopover>(p => p
            .Add(x => x.Title, title).Add(x => x.Open, open)
            .Add(x => x.OpenChanged, Microsoft.AspNetCore.Components.EventCallback.Factory.Create<bool>(this, record)));

    [Fact]
    public async Task Dispose_closes_through_popoverOff_and_never_by_the_removed_Root()
    {
        var cut = RenderPopover(true);
        await cut.Instance.DisposeAsync();
        Assert.Contains(JSInterop.Invocations["FreedayBlazor.popoverOff"], i => Equals(i.Arguments[0], 5));
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayPopover.close");
    }

    [Fact]
    public async Task HandleRequest_raises_OpenChanged()
    {
        var got = new List<bool>();
        var cut = RenderWith(false, got.Add, "T");
        await cut.InvokeAsync(() => cut.Instance.HandleRequest(true));
        Assert.Equal(new[] { true }, got);
    }

    [Fact]
    public async Task A_refused_request_issues_no_open()
    {
        var cut = RenderWith(false, _ => { }, "T");
        await cut.InvokeAsync(() => cut.Instance.HandleRequest(true));
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayPopover.open");
    }

    [Fact]
    public void Open_true_to_false_closes_once_and_an_unrelated_render_does_nothing()
    {
        var cut = RenderWith(true, _ => { }, "T");
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
        cut.Render(p => p.Add(x => x.Title, "Other").Add(x => x.Open, true));
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
        Assert.DoesNotContain(JSInterop.Invocations, i => i.Identifier == "FreedayPopover.close");
        cut.Render(p => p.Add(x => x.Title, "Other").Add(x => x.Open, false));
        Assert.Single(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
    }

    private IRenderedComponent<FdyPopover> RenderLockable(bool open, bool disabled, Action<bool> onOpen) => Render<FdyPopover>(p => p
        .Add(x => x.Title, "Filters")
        .Add(x => x.Open, open)
        .Add(x => x.TriggerDisabled, disabled)
        .Add(x => x.OpenChanged, EventCallback.Factory.Create<bool>(this, onOpen)));

    [Fact]
    public void TriggerDisabled_renders_a_natively_disabled_trigger()
    {
        var cut = RenderLockable(false, false, _ => { });
        Assert.False(cut.Find("[data-fdy-popover] > button").HasAttribute("disabled"));
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.True(cut.Find("[data-fdy-popover] > button").HasAttribute("disabled"));
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_open_closes_and_reports_false()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(true, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Single(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Equal(new[] { false }, opened);
        cut.Render(p => p.Add(x => x.Title, "Other"));
        Assert.Single(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
    }

    [Fact]
    public void TriggerDisabled_turning_true_while_closed_reports_nothing()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, false, opened.Add);
        cut.Render(p => p.Add(x => x.TriggerDisabled, true));
        Assert.Empty(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Empty(opened);
    }

    [Fact]
    public void TriggerDisabled_already_true_leaves_opening_to_the_app()
    {
        var opened = new List<bool>();
        var cut = RenderLockable(false, true, opened.Add);
        cut.Render(p => p.Add(x => x.Open, true));
        Assert.Single(JSInterop.Invocations["FreedayPopover.open"]);
        cut.Render(p => p.Add(x => x.Title, "Other"));
        Assert.Empty(JSInterop.Invocations["FreedayPopover.close"]);
        Assert.Empty(opened);
    }
}
