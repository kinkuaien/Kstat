#!/bin/bash
# Publish only the verified web build, using an existing local Wrangler login.
set -euo pipefail
cd "$(dirname "$0")/.."
export WRANGLER_SEND_METRICS=false
cli="${WRANGLER:-wrangler}"
work=$(mktemp -d "${TMPDIR:-/tmp}/kstat-pages.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
site="$work/site"
node verification/public.mjs
mkdir "$site"
node - "$site" <<'NODE'
const fs=require("node:fs"),meta=require("./.local/assets.json");
for(const name of [...Object.keys(meta.assets),"_headers","sw.js","robots.txt"]){
  fs.copyFileSync("dist/"+name,process.argv[2]+"/"+name,fs.constants.COPYFILE_EXCL);
}
NODE
gitleaks dir --no-banner --no-color --redact=100 "$site"
"$cli" pages project list --json > "$work/projects.json"
node - "$work/projects.json" <<'NODE'
const p=require(process.argv[2]).find(x=>x["Project Name"]==="kstat");
const domain=new URL(require("./.local/assets.json").webAddress).hostname;
if(!p||!String(p["Project Domains"]).split(/[\s,]+/).includes(domain))throw Error("请核对本机 Cloudflare 登录及 kstat 项目域名");
NODE
"$cli" pages deploy "$site" --project-name kstat --branch main --commit-dirty=true
node verification/public.mjs --live
