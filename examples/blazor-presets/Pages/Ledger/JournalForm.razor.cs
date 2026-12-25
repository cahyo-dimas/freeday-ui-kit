using System.Text.Json;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace FreedayBlazorPresets.Pages.Ledger;

/// <summary>How the journal form opens: a blank journal, a draft to edit, or a posted one copied as new.</summary>
public enum JournalFormMode { New, Edit, Copy }

/// <summary>
/// The journal form. Messages show once a save was tried and then follow every change; the totals always do.
/// Batal, × and Escape (FdyModal's OnClose) all go through CloseFormAsync, which asks before it drops a change
/// and does nothing while a save runs. One instance per opening, so it starts from its mode once.
/// </summary>
public partial class JournalForm : ComponentBase
{
    [Inject] private IJSRuntime JS { get; set; } = default!;

    [Parameter, EditorRequired] public LedgerData Data { get; set; } = default!;
    [Parameter, EditorRequired] public bool Open { get; set; }
    [Parameter, EditorRequired] public JournalFormMode Mode { get; set; }
    /// <summary>The journal Edit loads or Salin sebagai baru copies; null for a new journal.</summary>
    [Parameter, EditorRequired] public Journal? Source { get; set; }
    /// <summary>Saved (and posted, for Simpan &amp; posting); the toast is shown.</summary>
    [Parameter, EditorRequired] public EventCallback<Journal> OnSaved { get; set; }
    /// <summary>Saved as a draft, but posting it failed: the register should show the draft; the form stays open.</summary>
    [Parameter, EditorRequired] public EventCallback<Journal> OnKept { get; set; }
    [Parameter, EditorRequired] public EventCallback OnClose { get; set; }

    private enum AmountField { Debit, Credit }
    private enum SaveKind { Draft, Post }
    /// <summary>One line as the form holds it: its draft, and a number that keys it and its element ids.</summary>
    private sealed record FormLine(int Id, LineDraft Draft);
    /// <summary>What the reader can change.</summary>
    private sealed record FormState(string? Number, string Date, string Description, IReadOnlyList<FormLine> Lines);

    private FormState _form = default!;
    /// <summary>A save was tried: the messages show from then on.</summary>
    private bool _attempted;
    /// <summary>The save button whose call is running, or null.</summary>
    private SaveKind? _saving;
    /// <summary>The form's text when it opened (or was last saved), to tell whether it changed.</summary>
    private string _snapshot = string.Empty;
    /// <summary>The highest line id given out.</summary>
    private int _lastId;
    /// <summary>The "Buang perubahan?" answer while the form still waits for it, or null.</summary>
    private Task<bool>? _discard;
    private ElementReference _addLine;
    private readonly AfterRender _after = new();

    private string FormTitle => _form.Number is null ? "Jurnal baru" : $"Edit {_form.Number}";
    private IReadOnlyList<LineDraft> Drafts => _form.Lines.Select(l => l.Draft).ToList();
    private JournalCheck Check => LedgerRules.CheckJournal(_form.Date, _form.Description, Drafts, LedgerData.Periods);

    /* Each opening starts from its mode: new is dated today with two empty lines, edit loads the draft as
       saved, copy takes its description and lines as a new draft dated today. */
    protected override void OnInitialized()
    {
        if (Mode == JournalFormMode.New)
        {
            _form = new FormState(null, LedgerData.Today, string.Empty, Numbered(new[] { BlankLine(), BlankLine() }));
        }
        else
        {
            Journal source = Source ?? throw new InvalidOperationException($"JournalForm: mode {Mode} needs a source journal");
            bool edit = Mode == JournalFormMode.Edit;
            _form = new FormState(edit ? source.Number : null, edit ? source.Date : LedgerData.Today, source.Description, Numbered(LedgerRules.DraftsOf(source)));
        }
        _lastId = _form.Lines.Count;
        _snapshot = TextOf(_form);
    }

    protected override Task OnAfterRenderAsync(bool firstRender) => _after.RunAsync();

    private static LineDraft BlankLine() => new(string.Empty, string.Empty, string.Empty, string.Empty);
    private static IReadOnlyList<FormLine> Numbered(IReadOnlyList<LineDraft> drafts) => drafts.Select((d, i) => new FormLine(i + 1, d)).ToList();
    private static string TextOf(FormState f) =>
        JsonSerializer.Serialize(new { f.Number, f.Date, f.Description, Lines = f.Lines.Select(l => l.Draft).ToList() });

    private void SetLine(int id, Func<LineDraft, LineDraft> change) =>
        _form = _form with { Lines = _form.Lines.Select(l => l.Id == id ? l with { Draft = change(l.Draft) } : l).ToList() };

    private static string TextIn(ChangeEventArgs e) => e.Value as string ?? throw new InvalidOperationException("JournalForm: an input event carried no text");

    private void OnDate(string? value) => _form = _form with { Date = value ?? string.Empty };
    private void OnDescription(ChangeEventArgs e) => _form = _form with { Description = TextIn(e) };
    private void OnDebit(int id, ChangeEventArgs e) { string v = TextIn(e); SetLine(id, d => d with { Debit = v }); }
    private void OnCredit(int id, ChangeEventArgs e) { string v = TextIn(e); SetLine(id, d => d with { Credit = v }); }
    private void OnNote(int id, ChangeEventArgs e) { string v = TextIn(e); SetLine(id, d => d with { Note = v }); }
    private void OnAccount(int id, Account? account)
    {
        if (account is null) throw new InvalidOperationException($"JournalForm: line {id} got no account from a picker that cannot be cleared");
        SetLine(id, d => d with { Account = account.Code });
    }
    private static Account? AccountOf(FormLine l) => l.Draft.Account == string.Empty ? null : LedgerData.AccountOf(l.Draft.Account);

    private void AddLine()
    {
        int id = _lastId + 1;
        _lastId = id;
        _form = _form with { Lines = _form.Lines.Append(new FormLine(id, BlankLine())).ToList() };
        /* The new line's account trigger is rendered with the line, so a miss is a bug. */
        string trigger = $"#journal-form [data-line=\"{id}\"] .fdy-input-group__btn";
        _after.Add(async () =>
        {
            if (!await JS.InvokeAsync<bool>("ledgerFocus.first", trigger)) throw new InvalidOperationException($"JournalForm: no element {trigger} to focus");
        });
    }
    private async Task RemoveLineAsync(int id)
    {
        _form = _form with { Lines = _form.Lines.Where(l => l.Id != id).ToList() };
        await _addLine.FocusAsync();
    }

    /* What a line's message is about: the account for "Pilih akun", the amount that is not a number for
       "Nominal hanya angka", both amounts otherwise. */
    private string? LineError(int index) => _attempted ? Check.LineErrors[index] : null;
    private bool AccountInvalid(int index) => LineError(index) == "Pilih akun";
    private bool AmountInvalid(int index, FormLine l, AmountField field)
    {
        string? message = LineError(index);
        if (message is null || message == "Pilih akun") return false;
        if (message == "Nominal hanya angka") return LedgerRules.ParseAmount(field == AmountField.Debit ? l.Draft.Debit : l.Draft.Credit) is null;
        return true;
    }
    private string? Shown(string? message) => _attempted ? message : null;

    /// <summary>The form as the data class's input when every check passes. Otherwise null, with the messages
    /// shown and focus on the first field at fault once they render.</summary>
    private JournalInput? CheckedInput()
    {
        _attempted = true;
        JournalCheck check = Check;
        if (check.Ok) return LedgerRules.ToInput(_form.Number, _form.Date, _form.Description, Drafts);
        _after.Add(async () =>
        {
            bool focused = await JS.InvokeAsync<bool>("ledgerFocus.first", "#journal-form [aria-invalid=\"true\"]");
            if (!focused && check.CountError is not null) await _addLine.FocusAsync();
        });
        return null;
    }

    private async Task SaveDraftAsync()
    {
        JournalInput? input = CheckedInput();
        if (input is null) return;
        _saving = SaveKind.Draft;
        StateHasChanged();
        try
        {
            Journal saved = await Data.SaveJournalAsync(input);
            await LedgerFeedback.SucceedAsync(JS, $"{saved.Number} disimpan sebagai draft");
            await OnSaved.InvokeAsync(saved);
        }
        catch (Exception err)
        {
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        finally
        {
            _saving = null;
            /* An event handler that throws is not rendered again, so the reset renders here. */
            StateHasChanged();
        }
    }

    private async Task SaveAndPostAsync()
    {
        JournalInput? input = CheckedInput();
        if (input is null) return;
        if (!await LedgerFeedback.AskAsync(JS, LedgerFeedback.PostQuestion(input.Number ?? "jurnal baru", input.Lines))) return;
        _saving = SaveKind.Post;
        StateHasChanged();
        try
        {
            Journal saved = await Data.SaveJournalAsync(input);
            Journal posted;
            try
            {
                posted = await Data.PostJournalAsync(saved.Number);
            }
            catch (Exception)
            {
                await KeepSavedDraftAsync(saved);
                throw;
            }
            await LedgerFeedback.SucceedAsync(JS, $"{posted.Number} diposting");
            await OnSaved.InvokeAsync(posted);
        }
        catch (Exception err)
        {
            await LedgerFeedback.ShowFailureAsync(JS, err);
            throw;
        }
        finally
        {
            _saving = null;
            /* An event handler that throws is not rendered again, so the reset renders here. */
            StateHasChanged();
        }
    }

    /// <summary>The post failed after the save worked: the form becomes the saved draft's Edit, with that as its
    /// baseline, so closing does not ask about a journal that is already stored; the register shows it. The
    /// saved number goes into the form here, so a retry updates that draft and never saves a second copy, and
    /// the title reads Edit {no} only after such a failure.</summary>
    private async Task KeepSavedDraftAsync(Journal saved)
    {
        _form = _form with { Number = saved.Number };
        _snapshot = TextOf(_form);
        await OnKept.InvokeAsync(saved);
    }

    /// <summary>The modal asks to close (×, Escape, backdrop). It stays open: OnClose decides, through
    /// CloseFormAsync, whether the form closes.</summary>
    private static void HoldOpen(bool open)
    {
    }

    /// <summary>The confirmation leaves the page, and focus is back in the form, before its answer reaches .NET:
    /// the kit settles an Escape on the dialog's close event, a task later, and the answer then crosses to .NET.
    /// A close request in that gap waits for the answer instead of being dropped: a discard has closed the form,
    /// keep editing lets the request ask again. Every request in one gap is one intention (a held Escape repeats):
    /// the first to see the answer asks once more, and the rest wait for that question's answer and stop, so
    /// keeping the edit on it ends them all. While the confirmation is open no request gets here, because it is
    /// modal and the bridge takes an Escape as the form's only when it comes from inside the form's dialog.</summary>
    private async Task CloseFormAsync()
    {
        if (_saving is not null) return;
        if (_discard is Task<bool> pending)
        {
            if (await pending) return;
            /* Compared with the answer awaited, not with null: the asking call may not have cleared it yet. */
            if (_discard is Task<bool> merged && merged != pending)
            {
                await merged;
                return;
            }
        }
        if (TextOf(_form) == _snapshot)
        {
            await OnClose.InvokeAsync();
            return;
        }
        Task<bool> ask = LedgerFeedback.AskAsync(JS, LedgerFeedback.DiscardQuestion);
        _discard = ask;
        try
        {
            if (await ask) await OnClose.InvokeAsync();
        }
        finally
        {
            if (_discard == ask) _discard = null;
        }
    }
}
