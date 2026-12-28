// 그려 줘 컴퓨터 앱. 엣지에 든 웹뷰로 사이트를 열고, 구글에서 누른 그림을 사이트에 넘긴다.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("그려 줘")]
[assembly: AssemblyProduct("그려 줘")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    public static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GeuryeoApp");
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    static byte[] Res(string name)
    {
        using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        {
            if (s == null) return null;
            var m = new MemoryStream(); s.CopyTo(m); return m.ToArray();
        }
    }
    public static string Text(string name) { return new System.Text.UTF8Encoding(false).GetString(Res(name)).TrimStart('\uFEFF'); }

    [STAThread]
    static void Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (o, e) => { var b = Res(new AssemblyName(e.Name).Name + ".dll"); return b == null ? null : Assembly.Load(b); };
        SetProcessDPIAware(); Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        // 웹뷰를 여는 작은 파일만 폴더에 풀어 둔다
        var dir = Path.Combine(Home, "loader"); Directory.CreateDirectory(dir); var dll = Path.Combine(dir, "WebView2Loader.dll"); var raw = Res("WebView2Loader.dll");
        try { if (!File.Exists(dll) || new FileInfo(dll).Length != raw.Length) File.WriteAllBytes(dll, raw); } catch (IOException) { }
        Run(dir);
    }
    static void Run(string dir) { CoreWebView2Environment.SetLoaderDllFolderPath(dir); Application.Run(new Window()); }
}

class Window : Form
{
    const string Url = "https://9w3am.github.io/draw/";
    readonly WebView2 web = new WebView2();
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);

    public Window()
    {
        Text = "그려 줘"; BackColor = Color.White; Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        var a = Screen.PrimaryScreen.WorkingArea; StartPosition = FormStartPosition.CenterScreen; Size = new Size(Math.Min(1400, a.Width), Math.Min(900, a.Height)); MinimumSize = new Size(420, 560);
        web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = Color.White; Controls.Add(web); Load += async (o, e) => await Start();
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); int white = 0xFFFFFF, black = 0x1A1A1A; DwmSetWindowAttribute(Handle, 35, ref white, 4); DwmSetWindowAttribute(Handle, 36, ref black, 4); }

    static bool Ours(string u) { return u.StartsWith(Url, StringComparison.OrdinalIgnoreCase) || u == "about:blank"; }
    static void Outside(string u) { Uri x; if (Uri.TryCreate(u, UriKind.Absolute, out x) && (x.Scheme == "https" || x.Scheme == "http")) Process.Start(new ProcessStartInfo(x.AbsoluteUri) { UseShellExecute = true }); }

    async Task Start()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Home, "data"), new CoreWebView2EnvironmentOptions(null, "ko"));
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show(this, "이 앱을 열려면 마이크로소프트 웹뷰가 필요해요.\n받는 곳을 열까요?", "그려 줘", MessageBoxButtons.YesNo) == DialogResult.Yes) Outside("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close(); return;
        }
        catch (Exception x) { MessageBox.Show(this, "앱을 열지 못했어요.\n" + x.Message, "그려 줘"); Close(); return; }
        var c = web.CoreWebView2; c.Settings.AreDevToolsEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.IsGeneralAutofillEnabled = false;
        c.NewWindowRequested += (o, e) => { e.Handled = true; Outside(e.Uri); };
        c.NavigationStarting += (o, e) => { if (!Ours(e.Uri)) { e.Cancel = true; Outside(e.Uri); } };
        c.PermissionRequested += (o, e) => { if (e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead && Ours(e.Uri)) e.State = CoreWebView2PermissionState.Allow; };
        await c.AddScriptToExecuteOnDocumentCreatedAsync(Program.Text("google.js"));
        c.Navigate(Url);
    }
}
