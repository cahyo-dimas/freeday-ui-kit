using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>Freeday.confirm's options, as the kit reads them. Tone is "primary" or "danger".</summary>
public sealed record ConfirmOptions(string Title, IReadOnlyList<string> Details, string AcceptText, string RejectText, string Tone);
/// <summary>A toast, as FreedayBlazor.toast passes it to Freeday.toast. CloseLabel names the × button.</summary>
public sealed record ToastOptions(string Variant, string Message, string CloseLabel);

/// <summary>The kit's confirmation and toast, and how the screen reports a data call that failed.</summary>
public static class LedgerFeedback
{
    /// <summary>The toast close button's name; the bridge would otherwise fill in English.</summary>
    private const string CloseLabel = "Tutup";

    /// <summary>A yes/no question in the kit's confirmation dialog: true on accept. The Blazor bridge has
    /// no confirm, so this calls the kit's global.</summary>
    public static async Task<bool> AskAsync(IJSRuntime js, ConfirmOptions options) =>
        await js.InvokeAsync<bool>("Freeday.confirm", options);

    /// <summary>A success toast naming what happened.</summary>
    public static async Task SucceedAsync(IJSRuntime js, string message) =>
        await js.InvokeVoidAsync("FreedayBlazor.toast", new ToastOptions("success", message, CloseLabel));

    /// <summary>A data call failed. The sample class throws only on a programming error, so this is a
    /// defect: the caller shows it here, in a danger toast, and throws it again, so it is never silent.</summary>
    public static async Task ShowFailureAsync(IJSRuntime js, Exception error) =>
        await js.InvokeVoidAsync("FreedayBlazor.toast", new ToastOptions("danger", error.Message, CloseLabel));

    /// <summary>The posting confirmation of spec §7.5, for a journal named <paramref name="name"/>.</summary>
    public static ConfirmOptions PostQuestion(string name, IReadOnlyList<Line> lines) =>
        new($"Posting {name}?", new[] { LedgerRules.PostSummary(lines), "Setelah diposting, jurnal tidak bisa diedit, hanya dibalik" },
            $"Posting {name}", "Batal", "primary");

    /// <summary>Asked before a changed journal form closes.</summary>
    public static readonly ConfirmOptions DiscardQuestion = new("Buang perubahan?", Array.Empty<string>(), "Buang", "Lanjut mengedit", "primary");
}
