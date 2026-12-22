"""Offline release checks. Use Android SDK Build Tools on PATH after cap sync."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile


def check(ok, message):
    if not ok:
        raise SystemExit(message)


def output(*cmd):
    return subprocess.check_output(cmd, text=True)


def verify(apk):
    subprocess.run(["zipalign", "-c", "-P", "16", "4", apk], check=True)
    cert = output("apksigner", "verify", "--verbose", "--print-certs", apk)
    check("CN=Android Debug" not in cert, "Debug certificate")
    print(next(line for line in cert.splitlines() if "certificate SHA-256 digest" in line))
    info = output("aapt2", "dump", "badging", apk)
    app_id = "local.opengym.wellness"
    for value in (f"package: name='{app_id}'", "versionCode='20072'", "openGym+",
                  "minSdkVersion:'24'", "targetSdkVersion:'36'", "arm64-v8a", "armeabi-v7a"):
        check(value in info, f"Missing APK metadata: {value}")
    for value in ("android.permission.REQUEST_INSTALL_PACKAGES", "application-debuggable"):
        check(value not in info, f"Unexpected APK metadata: {value}")
    manifest = output("aapt2", "dump", "xmltree", apk, "--file", "AndroidManifest.xml")
    for value in ("android.intent.category.LAUNCHER", "ch.duartesantos.opengym.MainActivity",
                  "ch.duartesantos.opengym.IconDefault", app_id + ".fileprovider"):
        check(value in manifest, f"Missing manifest entry: {value}")

    public = Path(__file__).resolve().parents[1] / "android/app/src/main/assets/public"
    check((public / "index.html").is_file(), "Run cap sync android first")
    with ZipFile(apk) as archive:
        names = set(archive.namelist())
        check(len(names) == len(archive.infolist()), "Duplicate APK entries")
        check(archive.testzip() is None, "APK CRC check failed")
        config = json.loads(archive.read("assets/capacitor.config.json"))
        check(config["appId"] == app_id and config["appName"] == "openGym+", "Wrong shell")
        check("classes.dex" in names, "Missing app code")
        files = 0
        for path in public.rglob("*"):
            if path.is_file():
                key = "assets/public/" + path.relative_to(public).as_posix()
                check(key in names and archive.read(key) == path.read_bytes(), f"Mismatch: {key}")
                files += 1
        for folder, suffix in (("clip", ".mp4"), ("still", ".webp")):
            prefix = f"assets/public/exercise-media/{folder}/"
            count = sum(n.startswith(prefix) and n.endswith(suffix) for n in names)
            check(count == 6554, f"Incorrect {folder} count: {count}")
        print(f"Verified {files} bundled files and 6554 exercise media pairs")
    digest = hashlib.sha256()
    with apk.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    print(f"{digest.hexdigest()}  {apk.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    verify(parser.parse_args().apk)
