// OpenLumens for Windows: one small file that carries the web app inside it.
// It serves the app to this computer only (http://localhost:47811) and shows it in an Edge or Chrome app window.
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Net; using System.Reflection; using System.Threading; using System.Windows.Forms;
[assembly: AssemblyTitle("OpenLumens")] [assembly: AssemblyProduct("OpenLumens")] [assembly: AssemblyDescription("OpenLumens: free projection mapping")] [assembly: AssemblyCopyright("MIT licence, OpenLumens contributors")] [assembly: AssemblyVersion("1.0.0.0")] [assembly: AssemblyFileVersion("1.0.0.0")]
static class Program {
  const string Home = "http://localhost:47811/";
  static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OpenLumens");
  static readonly Dictionary<string, string> Types = new Dictionary<string, string> { { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".svg", "image/svg+xml" }, { ".png", "image/png" }, { ".woff2", "font/woff2" }, { ".webmanifest", "application/manifest+json" }, { ".txt", "text/plain; charset=utf-8" }, { ".xml", "application/xml" } };

  [STAThread] static void Main(string[] args) {
    bool serveOnly = Array.IndexOf(args, "--serve") >= 0; string browser = FindBrowser();
    if (!serveOnly && browser == null) { Say("OpenLumens needs Microsoft Edge or Google Chrome. Install one of them, then open OpenLumens again."); return; }
    HttpListener web = new HttpListener(); web.Prefixes.Add(Home);
    try { web.Start(); }
    catch (HttpListenerException) { // already open, or another program uses the same address
      if (serveOnly) return;
      if (IsOurs()) Open(browser); else Say("Another program is using the address that OpenLumens needs (port 47811). Close it, then try again.");
      return;
    }
    Thread t = new Thread(delegate() { while (web.IsListening) { HttpListenerContext c; try { c = web.GetContext(); } catch { return; } ThreadPool.QueueUserWorkItem(delegate { Answer(c); }); } }); t.IsBackground = true; t.Start();
    if (serveOnly) { Thread.Sleep(Timeout.Infinite); return; }
    try { using (Process p = Open(browser)) p.WaitForExit(); Thread.Sleep(1500); while (WindowOpen()) Thread.Sleep(1000); }
    catch (Exception e) { Say("OpenLumens could not open its window.\n\n" + e.Message); }
    web.Close();
  }
  static void Answer(HttpListenerContext c) {
    try {
      string name = c.Request.Url.AbsolutePath.TrimStart('/'); if (name == "") name = "index.html"; string type;
      using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("app/" + name)) {
        if (s == null || !Types.TryGetValue(Path.GetExtension(name), out type)) c.Response.StatusCode = 404;
        else { c.Response.ContentType = type; c.Response.Headers["Cache-Control"] = "no-cache"; c.Response.ContentLength64 = s.Length; if (c.Request.HttpMethod != "HEAD") s.CopyTo(c.Response.OutputStream); }
      }
    } catch { } finally { try { c.Response.Close(); } catch { } }
  }
  static Process Open(string browser) {
    return Process.Start(new ProcessStartInfo(browser, "--app=" + Home + " --user-data-dir=\"" + Data + "\" --no-first-run --no-default-browser-check --disable-background-mode --disable-sync --start-maximized --autoplay-policy=no-user-gesture-required --disable-popup-blocking --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding") { UseShellExecute = false });
  }
  // Edge and Chrome keep this file open for as long as a window of this profile is open.
  static bool WindowOpen() {
    string f = Path.Combine(Data, "lockfile"); if (!File.Exists(f)) return false;
    try { using (new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.None)) return false; } catch (IOException) { return true; } catch { return false; }
  }
  static bool IsOurs() { try { using (WebClient w = new WebClient()) return w.DownloadString(Home).Contains("<title>OpenLumens"); } catch { return false; } }
  static string FindBrowser() {
    string a = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? "", b = Environment.GetEnvironmentVariable("ProgramW6432") ?? Environment.GetEnvironmentVariable("ProgramFiles") ?? "", u = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    string edge = @"\Microsoft\Edge\Application\msedge.exe", chrome = @"\Google\Chrome\Application\chrome.exe";
    foreach (string f in new[] { a + edge, b + edge, b + chrome, a + chrome, u + chrome }) if (File.Exists(f)) return f;
    return null;
  }
  static void Say(string text) { MessageBox.Show(text, "OpenLumens", MessageBoxButtons.OK, MessageBoxIcon.Information); }
}
