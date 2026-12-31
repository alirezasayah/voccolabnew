#!/bin/bash
# usage: page.sh screen out.png width height [mockfile] [extra-js]
S=$1; O=$2; W=${3:-390}; H=${4:-800}; MK=${5:-mock.js}; EX=${6:-}
cat > $(cd "$(dirname "$0")" && pwd)/p_$S.html <<H
<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="file://$(cd "$(dirname "$0")/../.." && pwd)/src/styles/app.css"><link rel=stylesheet href="file://$(cd "$(dirname "$0")/../.." && pwd)/src/styles/proto.css"><link rel=stylesheet href="file://$(cd "$(dirname "$0")/../.." && pwd)/src/styles/phone.css"><div id=root></div><script src="file://$(cd "$(dirname "$0")" && pwd)/$MK"></script><script>window.__SCREEN='$S';$EX</script><script src="file://$(cd "$(dirname "$0")" && pwd)/out.js"></script>
H
cat > $(cd "$(dirname "$0")" && pwd)/shot_$S.js <<J
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:$W,height:$H},deviceScaleFactor:1});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await p.goto('file://$(cd "$(dirname "$0")" && pwd)/p_$S.html');await p.waitForTimeout(900);await p.screenshot({path:'$O'});console.log('errors:',JSON.stringify(errs.slice(0,5)));await b.close()})()
J
NODE_PATH=$(npm root -g):/opt/npm-tools/node_modules node $(cd "$(dirname "$0")" && pwd)/shot_$S.js
