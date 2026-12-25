using Microsoft.AspNetCore.Components.WebAssembly.Hosting;
using FreedayBlazorPresets;

// One app, one host page per preset (wwwroot/<name>.html), each routed to its own root page by App.razor.
var builder = WebAssemblyHostBuilder.CreateDefault(args);
builder.RootComponents.Add<App>("#app");

await builder.Build().RunAsync();
