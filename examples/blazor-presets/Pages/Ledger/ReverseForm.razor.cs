using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>The reversal form: a date and a required reason, then ReverseJournalAsync.</summary>
public partial class ReverseForm : ComponentBase
{
    [Inject] private IJSRuntime JS { get; set; } = default!;

    [Parameter, EditorRequired] public LedgerData Data { get; set; } = default!;
    [Parameter, EditorRequired] public bool Open { get; set; }
    /// <summary>The posted journal to reverse; null while the form is closed.</summary>
    [Parameter, EditorRequired] public Journal? Source { get; set; }
    [Parameter, EditorRequired] public EventCallback<ReversalResult> OnReversed { get; set; }
    [Parameter, EditorRequired] public EventCallback OnClose { get; set; }

    private string _date = LedgerData.Today;
    private string _reason = string.Empty;
    private bool _attempted;
    private bool _saving;
    private ElementReference _reasonRef;

    private string FormTitle => Source is null ? "Balik jurnal" : $"Balik {Source.Number}";
    private bool Missing => _attempted && _reason.Trim() == string.Empty;

    private void OnDate(string? value) => _date = value ?? string.Empty;
    private void OnReason(ChangeEventArgs e) =>
        _reason = e.Value as string ?? throw new InvalidOperationException("ReverseForm: an input event carried no text");

    /// <summary>The modal asks to close (×, Escape, backdrop). It stays open: OnClose decides, through CloseAsync.</summary>
    private static void HoldOpen(bool open)
    {
    }

    private async Task CloseAsync()
    {
        if (!_saving) await OnClose.InvokeAsync();
    }

    /// <summary>An empty reason is refused (aria-invalid and its message, focus on the field); otherwise reverse.</summary>
    private async Task SaveAsync()
    {
        Journal j = Source ?? throw new InvalidOperationException("ReverseForm: save with no journal to reverse");
        _attempted = true;
        if (_reason.Trim() == string.Empty)
        {
            await _reasonRef.FocusAsync();
            return;
        }
        _saving = true;
        StateHasChanged();
        try
        {
            ReversalResult result = await Data.ReverseJournalAsync(j.Number, _date, _reason);
            await LedgerFeedback.SucceedAsync(JS, $"{j.Number} dibalik dengan {result.Reversal.Number}");
            await OnReversed.InvokeAsync(result);
        }
        catch (Exception err)
        {
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        finally
        {
            _saving = false;
            /* An event handler that throws is not rendered again, so the reset renders here. */
            StateHasChanged();
        }
    }
}
