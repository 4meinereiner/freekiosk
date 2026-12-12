"""Regression tests for the unsigned APK check; uses synthetic ZIPs only."""

import runpy
import struct
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

verify_unsigned = runpy.run_path(str(Path(__file__).with_name("verify-unsigned-apk.py")))["verify_unsigned"]


class UnsignedApkTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.apk = Path(temp.name) / "fixture.apk"
        with ZipFile(self.apk, "w") as archive:
            archive.writestr("AndroidManifest.xml", b"fixture")
            archive.writestr("lib/arm64-v8a/libfixture.so", b"fixture")

    def test_unsigned(self):
        verify_unsigned(self.apk)

    def test_jar_signature(self):
        with ZipFile(self.apk, "a") as archive:
            archive.writestr("META-INF/FIXTURE.SF", b"fixture")
        with self.assertRaisesRegex(ValueError, "JAR signature"):
            verify_unsigned(self.apk)

    def test_apk_signing_block_footer(self):
        with ZipFile(self.apk) as archive:
            central = archive.start_dir
        contents = self.apk.read_bytes()
        offset_field = contents.rindex(b"PK\x05\x06") + 16
        footer = b"APK Sig Block 42"
        contents = (contents[:central] + footer + contents[central:offset_field]
                    + struct.pack("<I", central + len(footer)) + contents[offset_field + 4:])
        self.apk.write_bytes(contents)
        with self.assertRaisesRegex(ValueError, "APK signing block"):
            verify_unsigned(self.apk)

    def test_extra_abi(self):
        with ZipFile(self.apk, "a") as archive:
            archive.writestr("lib/x86/libfixture.so", b"fixture")
        with self.assertRaisesRegex(ValueError, "Unexpected native ABIs"):
            verify_unsigned(self.apk)


if __name__ == "__main__":
    unittest.main()
