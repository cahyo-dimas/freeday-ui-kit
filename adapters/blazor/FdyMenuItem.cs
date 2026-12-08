namespace Freeday.Blazor;

/// <summary>What an <see cref="FdyMenuItem"/> is: an action, a radio, a checkbox or a separator line.</summary>
public enum FdyMenuItemKind
{
    Action,
    Radio,
    Checkbox,
    Separator,
}

/// <summary>One row of an <see cref="FdyMenu"/> (#148). <see cref="Key"/> is what
/// <see cref="FdyMenu.OnSelect"/> reports; the app owns <see cref="Checked"/> and updates
/// <see cref="FdyMenu.Items"/> when it hears the key.</summary>
public sealed record FdyMenuItem(string Key, string Label)
{
    public FdyMenuItemKind Kind { get; init; } = FdyMenuItemKind.Action;
    /// <summary>Radios and checkboxes: whether it is checked.</summary>
    public bool Checked { get; init; }
    public bool Disabled { get; init; }
    public bool Danger { get; init; }

    /// <summary>A separator line between items.</summary>
    public static FdyMenuItem Separator() => new("", "") { Kind = FdyMenuItemKind.Separator };
}
