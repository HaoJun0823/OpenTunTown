"""Compare the actual 253/274 browser captures with the headless replay."""
import hashlib,json,sys
from pathlib import Path
headless,old,new,out=map(Path,sys.argv[1:5])
a,b=[json.loads(p.read_text()) for p in (old,new)]
h=headless.read_bytes()
s1,s2=[Path(str(p)+".checkpoint").read_bytes() for p in (old,new)]
assert a["build"]==253 and b["build"]==274
assert a["inputs"]==b["inputs"]==53
assert a["target"]["kind"]=="dialogue" and a["target"]["speech"] is None
assert b["target"]["kind"]=="bitmap-dialogue" and b["target"]["speech"]["glyphs"]==30
assert b["target"]["speech"]["borderTiles"]==50
assert b["target"]["nativeUiPixels"]>0 and a["target"]["nativeUiPixels"]==0
assert a["target"]["textSha256"]==b["target"]["textSha256"]
assert a["target"]["eventAndWorldUnchanged"] and b["target"]["eventAndWorldUnchanged"]
assert not any(r["pageErrors"] or r["networkRequests"] for r in (a,b))
assert s1==s2==h+b"\n"
assert json.loads(h)==json.loads(s1)
sha=lambda data:hashlib.sha256(data).hexdigest()
assert sha(s1)==a["checkpointSha256"] and sha(s2)==b["checkpointSha256"]
out.write_text(json.dumps({"scope":"Actual UI A/B artifact comparison, not DOS pixel parity.",
    "browserByteExact":True,"headlessParsedExact":True,"browserTrailingLfOnly":True,
    "headlessSha256":sha(h),"browserSha256":sha(s1),"old":a,"new":b},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("PASS: browser saves exact; headless differs only by one LF")
