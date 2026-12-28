"""Fetch public Qintar data; publish only validated market quotes to a separate branch."""
import base64
import datetime as dt
import json
import os
import urllib.error
import urllib.request

SOURCE = "https://qintar.app/api/v1/prices/current"
BRANCH = "gold-prices"
PATH = "gold-prices.json"

def validate(payload, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    if payload.get("success") is not True:
        raise ValueError("Qintar returned an unsuccessful result")
    data = payload["data"]
    stamp = dt.datetime.fromisoformat(data["lastUpdated"].replace("Z", "+00:00"))
    age = (now - stamp).total_seconds()
    if age < -600 or age > 3*3600:
        raise ValueError("Source timestamp is stale or in the future")
    result = {}
    for karat in (18, 21, 24):
        q = data["gold"][f"K{karat}"]
        buy, sell = q["buy"], q["sell"]
        if type(buy) not in (int,float) or type(sell) not in (int,float) or not 0 < buy <= sell < 1000000:
            raise ValueError("Invalid buy/sell price")
        result[str(karat)] = {"buy": buy, "sell": sell}
    if not result["24"]["buy"] > result["21"]["buy"] > result["18"]["buy"]:
        raise ValueError("Invalid karat ordering")
    return {"source":"Qintar (قنطار)","source_url":"https://qintar.app","currency":"EGP","unit":"gram","updated_at":stamp.isoformat(),"prices":result}

def request(url, method="GET", body=None, token=None):
    headers={"Accept":"application/json","User-Agent":"Masroof-Gold-Prices/1.0"}
    if token:
        headers.update({"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"})
    if body is not None:
        headers["Content-Type"]="application/json"
        body=json.dumps(body).encode()
    with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers, method=method), timeout=25) as response:
        return json.load(response)

def main():
    token=os.environ["GH_TOKEN"]
    repo=os.environ["GITHUB_REPOSITORY"]
    base=f"https://api.github.com/repos/{repo}"
    quotes=validate(request(SOURCE))
    payload=json.dumps(quotes,ensure_ascii=False,sort_keys=True,indent=2).encode()+b"\n"
    try:
        request(f"{base}/git/ref/heads/{BRANCH}",token=token)
    except urllib.error.HTTPError as e:
        if e.code!=404: raise
        request(f"{base}/git/refs","POST",{"ref":f"refs/heads/{BRANCH}","sha":os.environ["GITHUB_SHA"]},token)
    put={"message":"Update public Egyptian gold quotes","content":base64.b64encode(payload).decode(),"branch":BRANCH}
    try:
        old=request(f"{base}/contents/{PATH}?ref={BRANCH}",token=token)
        if base64.b64decode(old["content"])==payload:
            print("Source timestamp unchanged; no commit needed.")
            return
        # Do not replace a newer quote with an older upstream snapshot.
        previous=json.loads(base64.b64decode(old["content"]))
        if dt.datetime.fromisoformat(previous["updated_at"]) > dt.datetime.fromisoformat(quotes["updated_at"]):
            print("Older upstream quote rejected.")
            return
        put["sha"]=old["sha"]
    except urllib.error.HTTPError as e:
        if e.code!=404: raise
    request(f"{base}/contents/{PATH}","PUT",put,token)
    print("Published verified public quotes",quotes["updated_at"])
if __name__=="__main__":
    main()
