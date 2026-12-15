using Bunit;
using Bunit.JSInterop;
using Microsoft.AspNetCore.Components;
using Xunit;

namespace Freeday.Blazor.Tests;

public class FdyResizerTests : BunitContext
{
    public FdyResizerTests()
    {
        JSInterop.Mode = JSRuntimeMode.Loose;
        JSInterop.Setup<int>("FreedayBlazor.on", _ => true).SetResult(3);
    }

    private IRenderedComponent<FdyResizer> RenderHandle(int? size, Action<int?> onSize) => Render<FdyResizer>(p => p
        .Add(x => x.Controls, "art")
        .Add(x => x.Edge, FdyResizerEdge.Left)
        .Add(x => x.Property, "--art-w")
        .Add(x => x.Min, 320)
        .Add(x => x.Max, 720)
        .Add(x => x.Size, size)
        .Add(x => x.SizeChanged, EventCallback.Factory.Create<int?>(this, onSize)));

    [Fact]
    public void Renders_the_raw_hook_with_its_attributes()
    {
        var handle = RenderHandle(null, _ => { }).Find("div");
        Assert.True(handle.HasAttribute("data-fdy-resizer"));
        Assert.Equal("fdy-resizer", handle.GetAttribute("class"));
        Assert.Equal("art", handle.GetAttribute("aria-controls"));
        Assert.Equal("left", handle.GetAttribute("data-fdy-resizer-edge"));
        Assert.Equal("--art-w", handle.GetAttribute("data-fdy-resizer-var"));
        Assert.Equal("320", handle.GetAttribute("data-fdy-resizer-min"));
        Assert.Equal("720", handle.GetAttribute("data-fdy-resizer-max"));
        Assert.Equal("Resize panel", handle.GetAttribute("aria-label"));
    }

    [Fact]
    public void Accent_Label_and_Edge_reach_the_markup()
    {
        var handle = Render<FdyResizer>(p => p
            .Add(x => x.Controls, "console")
            .Add(x => x.Edge, FdyResizerEdge.Bottom)
            .Add(x => x.Property, "--console-h")
            .Add(x => x.Label, "Resize the console")
            .Add(x => x.Accent, true)).Find("div");
        Assert.Equal("fdy-resizer fdy-resizer--accent", handle.GetAttribute("class"));
        Assert.Equal("bottom", handle.GetAttribute("data-fdy-resizer-edge"));
        Assert.Equal("Resize the console", handle.GetAttribute("aria-label"));
        Assert.Equal("192", handle.GetAttribute("data-fdy-resizer-min"));
        Assert.Equal("480", handle.GetAttribute("data-fdy-resizer-max"));
    }

    [Fact]
    public void Binds_the_enhancer_then_subscribes_to_fdy_resize_and_pushes_no_size_when_none_is_set()
    {
        RenderHandle(null, _ => { });
        var ids = JSInterop.Invocations.Select(i => i.Identifier).ToList();
        Assert.True(ids.IndexOf("FreedayResizer.init") < ids.IndexOf("FreedayBlazor.on"));
        var on = Assert.Single(JSInterop.Invocations["FreedayBlazor.on"]);
        Assert.Equal("fdy-resize", on.Arguments[1]);
        Assert.Equal("OnResized", on.Arguments[3]);
        Assert.Empty(JSInterop.Invocations["FreedayResizer.setSize"]);
    }

    [Fact]
    public void A_stored_Size_is_clamped_pushed_down_and_the_clamped_value_reported()
    {
        var reported = new List<int?>();
        RenderHandle(900, reported.Add);
        Assert.Equal(720, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
        Assert.Equal(new int?[] { 720 }, reported);

        var inBounds = new List<int?>();
        RenderHandle(400, inBounds.Add);
        Assert.Contains(JSInterop.Invocations["FreedayResizer.setSize"], i => Equals(i.Arguments[1], 400));
        Assert.Empty(inBounds);
    }

    [Fact]
    public async Task OnResized_raises_SizeChanged_and_the_echoed_Size_is_not_pushed_back()
    {
        var reported = new List<int?>();
        var cut = RenderHandle(null, reported.Add);
        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyResizer.ResizeDetail(500)));
        cut.Render(p => p.Add(x => x.Size, 500));
        Assert.Empty(JSInterop.Invocations["FreedayResizer.setSize"]);
        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyResizer.ResizeDetail(null)));
        Assert.Equal(new int?[] { 500, null }, reported);
        cut.Render(p => p.Add(x => x.Size, 600));
        Assert.Equal(600, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
    }

    [Fact]
    public async Task A_render_that_leaves_Size_as_it_was_pushes_nothing()
    {
        // Unbound: the drag settles at 350 while Size stays null, and an unrelated parameter re-renders.
        var cut = RenderHandle(null, _ => { });
        await cut.InvokeAsync(() => cut.Instance.OnResized(new FdyResizer.ResizeDetail(350)));
        cut.Render(p => p.Add(x => x.Accent, true));
        cut.Render(p => p.Add(x => x.Label, "Resize the list"));
        Assert.Empty(JSInterop.Invocations["FreedayResizer.setSize"]);
    }

    [Fact]
    public void The_bound_copy_of_a_clamped_Size_is_not_pushed_again()
    {
        var cut = RenderHandle(900, _ => { });
        cut.Render(p => p.Add(x => x.Size, 720));
        Assert.Equal(720, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
    }

    [Fact]
    public void Min_above_Max_clamps_to_Max_without_throwing()
    {
        var reported = new List<int?>();
        Render<FdyResizer>(p => p
            .Add(x => x.Controls, "art")
            .Add(x => x.Edge, FdyResizerEdge.Left)
            .Add(x => x.Property, "--art-w")
            .Add(x => x.Min, 500)
            .Add(x => x.Max, 300)
            .Add(x => x.Size, 400)
            .Add(x => x.SizeChanged, EventCallback.Factory.Create<int?>(this, reported.Add)));
        Assert.Equal(300, Assert.Single(JSInterop.Invocations["FreedayResizer.setSize"]).Arguments[1]);
        Assert.Equal(new int?[] { 300 }, reported);
    }

    [Fact]
    public void A_missing_or_invalid_parameter_throws_naming_it()
    {
        var noControls = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Edge, FdyResizerEdge.Left).Add(x => x.Property, "--w")));
        var noEdge = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Controls, "art").Add(x => x.Property, "--w")));
        var badProperty = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Controls, "art").Add(x => x.Edge, FdyResizerEdge.Top).Add(x => x.Property, "art-w")));
        var nullProperty = Record.Exception(() => Render<FdyResizer>(p => p.Add(x => x.Controls, "art").Add(x => x.Edge, FdyResizerEdge.Top).Add(x => x.Property, (string)null!)));
        foreach (var (ex, name) in new[] { (noControls, "Controls"), (noEdge, "Edge"), (badProperty, "Property"), (nullProperty, "Property") })
        {
            Assert.NotNull(ex);
            Assert.Contains("System.ArgumentException", ex!.ToString());
            Assert.Contains($"FdyResizer: {name} ", ex.ToString());
        }
    }

    [Fact]
    public void The_lift_sentences_land_on_the_handle_and_are_absent_when_unset()
    {
        var set = Render<FdyResizer>(p => p
            .Add(x => x.Controls, "art")
            .Add(x => x.Edge, FdyResizerEdge.Left)
            .Add(x => x.Property, "--art-w")
            .Add(x => x.LiftedText, "Klik tempat tepinya, atau tekan Escape untuk batal.")
            .Add(x => x.PlacedText, "Ukuran {px} piksel.")
            .Add(x => x.CancelledText, "Ubah ukuran dibatalkan.")).Find("div");
        Assert.Equal("Klik tempat tepinya, atau tekan Escape untuk batal.", set.GetAttribute("data-fdy-text-resize-lifted"));
        Assert.Equal("Ukuran {px} piksel.", set.GetAttribute("data-fdy-text-resize-placed"));
        Assert.Equal("Ubah ukuran dibatalkan.", set.GetAttribute("data-fdy-text-resize-cancelled"));

        var unset = RenderHandle(null, _ => { }).Find("div");
        Assert.False(unset.HasAttribute("data-fdy-text-resize-lifted"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-placed"));
        Assert.False(unset.HasAttribute("data-fdy-text-resize-cancelled"));
    }
}
