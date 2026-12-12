"""Reject Android signing blocks, JAR signature files and unexpected APK ABIs."""

import argparse
from pathlib import Path
from zipfile import ZipFile


def verify_unsigned(apk: Path) -> None:
    with apk.open("rb") as stream, ZipFile(stream) as archive:
        names = archive.namelist()
        if archive.testzip() is not None or "AndroidManifest.xml" not in names:
            raise ValueError("APK ZIP integrity or manifest check failed")
        if len(names) != len(set(names)):
            raise ValueError("Duplicate APK entries")

        for name in names:
            upper = name.upper()
            if upper.startswith("META-INF/"):
                entry = upper.removeprefix("META-INF/")
                if entry.startswith("SIG-") or entry.endswith((".SF", ".RSA", ".DSA", ".EC")):
                    raise ValueError("JAR signature entry found")

        # APK signing schemes v2/v3 place their block immediately before the
        # central directory. ZipFile resolves the central directory's offset.
        stream.seek(max(archive.start_dir - 16, 0))
        if stream.read(16) == b"APK Sig Block 42":
            raise ValueError("APK signing block found")

        abis = {name.split("/")[1] for name in names if name.startswith("lib/") and name.endswith(".so")}
        if abis != {"arm64-v8a"}:
            raise ValueError(f"Unexpected native ABIs: {sorted(abis)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    verify_unsigned(parser.parse_args().apk)
    print("Unsigned ARM64 APK: ZIP integrity verified; no JAR signature entries or APK signing block.")
