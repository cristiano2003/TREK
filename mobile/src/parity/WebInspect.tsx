import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { TREK_ORIGIN } from '../config';

interface Props {
  path: string;
  email: string;
  password: string;
  sink: string;
  name: string;
  delayMs: number;
  beforeScript: string;
}

export function WebInspect({ path, email, password, sink, name, delayMs, beforeScript }: Props) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    fetch(`${TREK_ORIGIN}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, remember: true }),
      credentials: 'include',
    }).then(() => setReady(true));
  }, [email, password]);

  const script = `
(function(){
  function run(){
    try { ${beforeScript} } catch(e) {}
    setTimeout(function(){
      var out=[]; var all=document.querySelectorAll('body *');
      var vw=window.innerWidth, vh=window.innerHeight;
      for (var i=0;i<all.length;i++){
        var el=all[i]; var r=el.getBoundingClientRect();
        if (r.width===0||r.height===0) continue;
        if (r.bottom<0||r.top>vh||r.right<0||r.left>vw) continue;
        var cs=getComputedStyle(el);
        if (cs.visibility==='hidden'||cs.display==='none') continue;
        var text=''; for (var n=el.firstChild;n;n=n.nextSibling){ if(n.nodeType===3) text+=n.textContent; }
        text=text.trim();
        var lines=null;
        if (text){ var rg=document.createRange(); rg.selectNodeContents(el); var rs=rg.getClientRects(); lines=[]; for(var k=0;k<rs.length&&k<12;k++){lines.push([+rs[k].left.toFixed(2),+rs[k].top.toFixed(2),+rs[k].width.toFixed(2),+rs[k].height.toFixed(2)]);} }
        var depth=0; for(var p=el.parentElement;p;p=p.parentElement) depth++;
        out.push({i:i,d:depth,tag:el.tagName.toLowerCase(),cls:(el.getAttribute('class')||'').slice(0,200),aria:el.getAttribute('aria-label'),text:text.slice(0,120),
          r:[+r.left.toFixed(2),+r.top.toFixed(2),+r.width.toFixed(2),+r.height.toFixed(2)],lines:lines,
          s:{ff:cs.fontFamily.slice(0,40),fs:cs.fontSize,fw:cs.fontWeight,lh:cs.lineHeight,ls:cs.letterSpacing,c:cs.color,bg:cs.backgroundColor,bgi:cs.backgroundImage==='none'?undefined:cs.backgroundImage.slice(0,200),
            bw:cs.borderTopWidth+' '+cs.borderRightWidth+' '+cs.borderBottomWidth+' '+cs.borderLeftWidth,bc:cs.borderTopColor,br:cs.borderRadius,sh:cs.boxShadow==='none'?undefined:cs.boxShadow,
            p:cs.padding,o:cs.opacity==='1'?undefined:cs.opacity,stroke:el.tagName==='svg'||el.tagName==='path'?cs.stroke+' '+cs.strokeWidth:undefined,fill:el.tagName==='svg'||el.tagName==='path'?cs.fill:undefined,fv:cs.fontVariantNumeric==='normal'?undefined:cs.fontVariantNumeric}});
      }
      var svgs=[]; var marks=document.querySelectorAll('svg.trek');
      for (var m=0;m<marks.length;m++){
        var src=marks[m]; var copy=src.cloneNode(true); var a=src.querySelectorAll('*'); var b=copy.querySelectorAll('*');
        for (var q=0;q<a.length;q++){ var c=getComputedStyle(a[q]); b[q].setAttribute('data-t',c.transform); b[q].setAttribute('data-o',c.opacity); b[q].setAttribute('data-fill',c.fill); b[q].setAttribute('data-stroke',c.stroke); b[q].setAttribute('data-origin',c.transformOrigin); }
        svgs.push({rect:src.getBoundingClientRect().toJSON(),color:getComputedStyle(src).color,bg:getComputedStyle(src).getPropertyValue('--m-bg'),html:copy.outerHTML});
      }
      var meta={vw:vw,vh:vh,dpr:window.devicePixelRatio,root:getComputedStyle(document.documentElement).fontSize,dark:document.documentElement.className,url:location.href,svgs:svgs};
      window.ReactNativeWebView.postMessage(JSON.stringify({meta:meta,nodes:out}));
    }, ${delayMs});
  }
  if (document.readyState==='complete') run(); else window.addEventListener('load', run);
})(); true;`;

  return (
    <View style={styles.root}>
      {ready && (
        <WebView
          source={{ uri: TREK_ORIGIN + path }}
          sharedCookiesEnabled
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          bounces={false}
          injectedJavaScript={script}
          onMessage={(e) => {
            void fetch(`${sink}?name=${encodeURIComponent(name)}`, { method: 'POST', body: e.nativeEvent.data });
          }}
          style={styles.root}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
