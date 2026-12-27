"""Download authenticated build resources or send the site's generated assets."""
from pathlib import Path
import os
import sys
import json
import subprocess as sp
import tarfile
import urllib.request as http
from urllib.parse import urlparse


def transfer(path, upload=None):
    url = os.environ["BUILD_STORE"].rstrip("/") + "/" + path
    req = http.Request(url, data=upload, method="PUT" if upload else "GET")
    req.add_header("User-Agent","StaticMediaBuilder/1.0")
    req.add_unredirected_header("Authorization", "Bearer "+os.environ["STORE_KEY"])
    with http.urlopen(req, timeout=120) as response:
        return response.read()


def prepare(n, total):
    manifest = json.loads(transfer("source"))
    rows = manifest["rows"][n::total]
    for key in sorted(set(row["pack"] for row in rows)):
        url = manifest["files"][key]
        if urlparse(url).scheme != "https":
            raise ValueError("Expected an HTTPS download")
        sp.run(["curl","-fLs","--proto","=https","--retry","3",url,"-o","source.bin"],check=True)
        sp.run(["openssl","enc","-d","-aes-256-cbc","-pbkdf2","-pass","env:ASSET_KEY",
                "-in","source.bin","-out","source.tar"],check=True)
        with tarfile.open("source.tar") as archive:
            archive.extractall("src", filter="data")
    Path("input.json").write_text(json.dumps(rows))


if __name__ == "__main__":
    try:
        index = int(sys.argv[2])
        if sys.argv[1] == "fetch":
            prepare(index, int(sys.argv[3]))
        else:
            with tarfile.open("result.tar","w") as archive:
                archive.add("out",arcname=".")
            transfer(f"pack{index}.tar", Path("result.tar").read_bytes())
    except Exception as error:
        sys.exit("Storage transfer failed: "+type(error).__name__+str(getattr(error,"code","")))
