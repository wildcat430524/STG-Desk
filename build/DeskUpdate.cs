using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Threading;

// Built as a windowless .NET Framework executable. It has no network access
// to perform: the running app has already selected and downloaded the release.
static class DeskUpdate
{
    static void Verify(string file, string digest)
    {
        using (var input = File.OpenRead(file))
        using (var sha = SHA256.Create())
        {
            var actual = BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "");
            if (!String.Equals(actual, digest, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Checksum mismatch");
        }
    }

    static void Launch(string target)
    {
        var start = new ProcessStartInfo(target) {
            UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(target)
        };
        using (var app = Process.Start(start))
        {
            if (app == null || (app.WaitForExit(3000) && app.ExitCode != 0))
                throw new IOException("Launch failed");
        }
    }

    static int Main(string[] args)
    {
        if (args.Length != 6) return 1;
        string target = args[0], stage = args[1], digest = args[2], marker = args[3];
        string backup = target + ".stg-previous", ready = stage + ".ready", commit = stage + ".install";
        bool swapped = false, restarting = false;
        try
        {
            using (var owner = Process.GetProcessById(Int32.Parse(args[4])))
            using (var launcher = args[5] == "0" ? null : Process.GetProcessById(Int32.Parse(args[5])))
            {
                if (launcher != null && !String.Equals(launcher.MainModule.FileName, target, StringComparison.OrdinalIgnoreCase)) return 2;
                Verify(stage, digest);
                File.WriteAllText(ready, "ready");
                // A crash or a cancelled close must not install the staged file.
                for (int i = 0; !owner.WaitForExit(200); i++)
                    if ((!File.Exists(ready) && !File.Exists(commit)) || i >= 449) return 3;
                if (!File.Exists(commit) || (launcher != null && !launcher.WaitForExit(90000))) return 4;
            }
            restarting = true;
            Verify(stage, digest);
            File.Replace(stage, target, backup);
            swapped = true;
            Verify(target, digest);
            File.Delete(marker);
            Launch(target);
            return 0;
        }
        catch (Exception)
        {
            if (restarting)
            {
                try {
                    if (swapped) File.Replace(backup, target, null);
                    File.WriteAllText(marker, "failed");
                    Launch(target);
                } catch (Exception) { return 6; }
            }
            return 5;
        }
        finally
        {
            foreach (string file in new[] {ready, commit, stage})
                try { File.Delete(file); } catch (IOException) {} catch (UnauthorizedAccessException) {}
        }
    }
}
