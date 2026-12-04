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
        Assert.Contains("was not bound", ex!.ToString());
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
}
