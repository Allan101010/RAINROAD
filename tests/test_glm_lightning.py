import io
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

try:
    import h5py
    import numpy as np
    import pyfive  # noqa: F401
    HAVE = True
except ImportError:
    HAVE = False

import glm_lightning


@unittest.skipUnless(HAVE, "necesita h5py y pyfive")
class PyfiveGlmTests(unittest.TestCase):
    def test_flashes_in_costa_rica_are_read_without_netcdf4(self):
        buf = io.BytesIO()
        with h5py.File(buf, "w") as f:
            def pack(name, values, scale, add, dtype, units=None, unsigned=False):
                raw = np.round((np.array(values) - add) / scale).astype(dtype)
                d = f.create_dataset(name, data=raw, chunks=True, compression="gzip")
                d.attrs["scale_factor"] = np.float32(scale)
                d.attrs["add_offset"] = np.float32(add)
                d.attrs["_FillValue"] = np.array(-1 if dtype == "i2" else 65535, dtype=dtype)
                if unsigned:
                    d.attrs["_Unsigned"] = "true"
                if units:
                    d.attrs["units"] = units
            pack("flash_lat", [9.9, 10.1, 3.0, 9.5, 10.2], 0.00203128, -5.0, "i2")
            pack("flash_lon", [-84.0, -84.2, -70.0, -83.9, -84.1], 0.00203128, -140.0, "i2")
            pack("flash_time_offset_of_first_event", [0.1, 5.2, 6.0, 7.0, 19.0], 0.0003814756, -5.0, "u2",
                 units="seconds since 2026-12-09 03:00:00", unsigned=True)
            f.create_dataset("flash_quality_flag", data=np.array([0, 0, 0, 1, 0], dtype="i2"))
        flashes = glm_lightning._parse_with_pyfive(buf.getvalue())
        # fuera de Costa Rica (3.0, -70) y de mala calidad (flag 1) no entran
        self.assertEqual(len(flashes), 3)
        self.assertEqual(flashes[0][0], 1796785200.1)
        self.assertEqual(flashes[2][0], 1796785219.0)
        self.assertAlmostEqual(flashes[0][1], 9.9, places=2)


if __name__ == "__main__":
    unittest.main()
