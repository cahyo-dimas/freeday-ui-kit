namespace Freeday.Blazor;

/// <summary>What an <see cref="FdyMenuItem"/> is: an action, a radio, a checkbox, a separator line, or a
/// labelled group of items (#149).</summary>
public enum FdyMenuItemKind
{
    Action,
    Radio,
    Checkbox,
    Separator,
    Group,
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
    /// <summary>A group's items, in order (#149). Empty on every other kind.</summary>
    public IReadOnlyList<FdyMenuItem> Items { get; init; } = Array.Empty<FdyMenuItem>();

    /// <summary>A separator line between items.</summary>
    public static FdyMenuItem Separator() => new("", "") { Kind = FdyMenuItemKind.Separator };

    /// <summary>Items under a label (#149). The label names the group, and the group's radios form one
    /// set. A group holds items only: no separator, no nested group.</summary>
    public static FdyMenuItem Group(string label, params FdyMenuItem[] items) =>
        new("", label) { Kind = FdyMenuItemKind.Group, Items = items };
}
